# Shared by the model scripts here (docs/models.md, "Modelled in Blender"): lofts, carving noise, baked wear, export.
# Everything is built in the game's own axes and metres (+Y up); a part is written as plain vertex data
# (src/models/blend.js reads it), with its shading in the vertex colours: ambient occlusion from Cycles, worn edges
# and dirty hollows from the surface's own curvature, and what the script paints.
import bpy, bmesh, json, math, struct, sys, zlib
import numpy as np
from mathutils import Vector, noise

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; bpy.context.scene.render.engine = 'CYCLES'

def smooth(a, b, x):
    t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def lerp(a, b, t): return a + (b - a) * t

def obj(name, verts, faces):
    m = bpy.data.meshes.new(name); m.from_pydata([tuple(v) for v in verts], [], faces); m.update()
    o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o)
    bm = bmesh.new(); bm.from_mesh(m); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(m); bm.free()
    return o

# rings of the same number of points, one after another, closed round; the ends capped
def loft(name, rings, closed=False, caps=True):
    n, V, F = len(rings[0]), [p for r in rings for p in r], []
    R = len(rings)
    for j in range(R if closed else R - 1):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n; c, d = ((j + 1) % R) * n + (i + 1) % n, ((j + 1) % R) * n + i
            F.append((a, b, c, d))
    if caps and not closed:
        for j in (0, R - 1):
            c = sum((Vector(p) for p in rings[j]), Vector()) / n; V.append(tuple(c)); k = len(V) - 1
            F += [(j * n + i, j * n + (i + 1) % n, k) for i in range(n)]
    return obj(name, V, F)

def densify(poly, per):  # points along a closed polygon's sides, corners kept
    out = []
    for i, p in enumerate(poly):
        q = poly[(i + 1) % len(poly)]
        out += [tuple(lerp(a, b, k / per) for a, b in zip(p, q)) for k in range(per)]
    return out

def modifier(o, kind, **kw):
    m = o.modifiers.new(kind.lower(), kind)
    for k, v in kw.items(): setattr(m, k, v)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier=m.name)

def displace(o, fn):  # moves each vertex along its normal by fn(co, normal) metres
    m = o.data; m.update(); d = [(v.index, v.co + v.normal * fn(v.co, v.normal)) for v in m.vertices]
    for i, c in d: m.vertices[i].co = c
    m.update()

def fbm(p, s, seed=0, oct=3):
    v, a, t = 0, 1, 0
    for k in range(oct): v += a * noise.noise(Vector((p[0] * s[0] + seed, p[1] * s[1] + seed * 1.7, p[2] * s[2])) * (2 ** k)); t += a; a *= 0.5
    return v / t

def join(name, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); objs[0].name = name; return objs[0]

# Paints a part and hands it back as arrays. paint(co, normal, ao 0–1, edge -1 hollow … 1 worn rim) → (r, g, b) linear factors
def finish(o, paint, angle=38, ao=1.0, reach=0.02):
    m = o.data
    m.shade_smooth()
    m.set_sharp_from_angle(angle=math.radians(angle))
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    at = m.color_attributes.get('ao') or m.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); m.color_attributes.active_color = at
    sc = bpy.context.scene; sc.cycles.samples = 48; sc.world.light_settings.distance = reach
    if not o.data.materials: o.data.materials.append(bpy.data.materials.new('bake'))
    for q in bpy.data.objects: q.hide_render = q is not o  # the parts share the origin: none may shade another
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    A = np.empty(len(m.vertices) * 4, np.float32); m.color_attributes['ao'].data.foreach_get('color', A); A = A.reshape(-1, 4)[:, 0]
    nb = [[] for _ in m.vertices]
    for e in m.edges: a, b = e.vertices; nb[a].append(b); nb[b].append(a)
    for _ in range(2): A = np.array([max(A[i], float(np.median(A[nb[i]]))) if nb[i] else A[i] for i in range(len(nb))])  # a sliver's corner bakes black: its neighbours know better
    edge = np.zeros(len(m.vertices))
    for v in m.vertices:
        if nb[v.index]:
            s = 0
            for k in nb[v.index]: d = m.vertices[k].co - v.co; s += -d.normalized().dot(v.normal) if d.length > 1e-9 else 0
            edge[v.index] = s / len(nb[v.index])
    edge = np.clip(edge * 3, -1, 1)
    for _ in range(1): edge = np.array([0.5 * edge[i] + 0.5 * (sum(edge[k] for k in nb[i]) / len(nb[i]) if nb[i] else 0) for i in range(len(nb))])
    col = np.array([paint(v.co, v.normal, 1 - ao * (1 - float(A[v.index])), float(edge[v.index])) for v in m.vertices], np.float32)
    m.calc_loop_triangles()
    N = np.empty(len(m.loops) * 3, np.float32); m.corner_normals.foreach_get('vector', N); N = N.reshape(-1, 3)
    P, NN, C = [], [], []
    for t in m.loop_triangles:
        for l in t.loops: v = m.loops[l].vertex_index; P.append(m.vertices[v].co[:]); NN.append(N[l]); C.append(col[v])
    vc = m.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    vc.data.foreach_set('color', np.concatenate([col, np.ones((len(col), 1), np.float32)], 1).ravel())
    print(f'{o.name}: {len(P) // 3} triangles'); return dict(P=np.array(P, np.float32), N=np.array(NN, np.float32), C=np.array(C, np.float32), o=o)

# { name: part } → one file: u32 header length, JSON header, then per part positions i16×3, normals i8×3, colours u8×3 (÷ 80), an index u16/u32; deflated
def export(path, parts):
    head, body = {}, b''
    for name, p in parts.items():
        lo, hi = p['P'].min(0), p['P'].max(0); s = float((hi - lo).max()) / 65534; c = (lo + hi) / 2
        q = np.concatenate([np.round((p['P'] - c) / s).astype(np.int16).view(np.uint16).astype(np.uint16), np.round(p['N'] * 127).astype(np.int8).astype(np.int32).astype(np.uint16), np.clip(np.round(p['C'] * 80), 0, 255).astype(np.uint16)], 1)
        u, inv = np.unique(q, axis=0, return_inverse=True); inv = inv.ravel()
        order = np.full(len(u), -1, np.int64); nxt = 0; idx = np.empty(len(inv), np.uint32)  # vertices in the order the triangles use them
        for k, v in enumerate(inv):
            if order[v] < 0: order[v] = nxt; nxt += 1
            idx[k] = order[v]
        back = np.empty(len(u), np.int64); back[order] = np.arange(len(u)); u = u[back]
        head[name] = dict(at=len(body), n=len(u), tris=len(idx) // 3, s=s, c=[float(x) for x in c])
        body += u[:, 0:3].astype(np.uint16).tobytes() + u[:, 3:6].astype(np.uint8).tobytes() + u[:, 6:9].astype(np.uint8).tobytes() + b'\0' * (-(len(u) * 12) % 4) + idx.tobytes()
    h = json.dumps(head).encode(); h += b' ' * (-len(h) % 4)
    raw = struct.pack('<I', len(h)) + h + body; z = zlib.compressobj(9, wbits=-15); d = z.compress(raw) + z.flush()
    open(path, 'wb').write(d); print(f'{path}: {len(d) / 1024:.0f} kB')

# a picture of the parts laid out side by side, to judge them by: [(part, location, euler, base colour, metallic, roughness)]
def preview(path, items, span, cam=(0, 0, 1), res=(1400, 800)):
    sc = bpy.context.scene
    for o in list(bpy.data.objects): o.hide_render = True
    for p, loc, rot, base, metal, rough in items:
        o = p['o'].copy(); o.data = o.data.copy(); bpy.context.collection.objects.link(o); o.hide_render = False; o.location = loc; o.rotation_euler = rot
        m = bpy.data.materials.new('p'); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        a = m.node_tree.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; x = m.node_tree.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; x.inputs[6].default_value = (*base, 1)
        m.node_tree.links.new(a.outputs[0], x.inputs[7]); m.node_tree.links.new(x.outputs[2], b.inputs['Base Color']); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
        o.data.materials.clear(); o.data.materials.append(m)
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(c); sc.camera = c; c.data.lens = 85
    d = Vector(cam).normalized(); c.location = d * span * 4.6; c.data.clip_start = 0.001; c.rotation_euler = (0, 0, 0) if d.z > 0.999 else d.to_track_quat('Z', 'Y').to_euler()
    for loc, e, s in (((-.5, .8, .6), 6, .4), ((.8, .2, .5), 2, .6), ((0, -.6, .5), 1, .6)):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = e * span * span * 9; l.size = s * span * 2; q = bpy.data.objects.new('l', l); sc.collection.objects.link(q); q.location = Vector(loc) * span * 2; q.rotation_euler = Vector(loc).to_track_quat('Z', 'Y').to_euler()
    sc.world.use_nodes = True; bg = next(n for n in sc.world.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.5, .52, .55, 1); bg.inputs[1].default_value = .6
    sc.cycles.samples = 32; sc.cycles.use_denoising = True; sc.render.resolution_x, sc.render.resolution_y = res; sc.view_settings.view_transform = 'AgX'
    sc.render.image_settings.file_format = 'JPEG'; sc.render.filepath = path; bpy.ops.render.render(write_still=True)
