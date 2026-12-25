# The interface's bark, leather and wood (docs/ui.md), rendered in Blender Cycles from geometry and procedural
# materials. Each piece is a PNG with its shadow in the alpha. A surface of any size (index.html) is a frame and a tile:
# the frame's corners stay as they are, its edges repeat a chunk of a whole number of stitches, and its inside fades out
# over the tile, bare bark or leather that repeats both ways. `loop` makes a chunk's end run into its beginning.
#   blender -b --factory-startup -P tools/bark-ui.py -- <outDir> [piece…] [--draft]      then: node tools/bark-ui.mjs
# 1 unit = 150 px of the picture; the light comes from the upper left.
import bpy, math, random, sys
import numpy as np

args = sys.argv[sys.argv.index('--') + 1:]
out, draft = args[0], '--draft' in args
want = [a for a in args[1:] if not a.startswith('--')]

def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1,)

class Nodes:
    def __init__(self, name):
        self.mat = bpy.data.materials.new(name); self.mat.use_nodes = True
        self.t = self.mat.node_tree; self.bsdf = next(n for n in self.t.nodes if n.type == 'BSDF_PRINCIPLED')
        self.pos = self.t.nodes.new('ShaderNodeTexCoord').outputs['Object']
    def node(self, kind, **kw):
        n = self.t.nodes.new(kind)
        for k, v in kw.items(): setattr(n, k, v)
        return n
    def link(self, a, b): self.t.links.new(a, b)
    def scaled(self, s, off=(0, 0, 0)):
        m = self.node('ShaderNodeMapping'); m.inputs['Scale'].default_value = s; m.inputs['Location'].default_value = off
        self.link(self.pos, m.inputs['Vector']); return m.outputs[0]
    def noise(self, s, off=(0, 0, 0), detail=4, rough=0.55):
        n = self.node('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough
        self.link(self.scaled(s, off), n.inputs['Vector']); return n.outputs[0]
    def ramp(self, x, a, b, lo=0.0, hi=1.0):
        n = self.node('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        for k, v in zip(('From Min', 'From Max', 'To Min', 'To Max'), (a, b, lo, hi)): n.inputs[k].default_value = v
        self.link(x, n.inputs['Value']); return n.outputs[0]
    def math(self, op, a, b):
        n = self.node('ShaderNodeMath', operation=op)
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: self.link(v, n.inputs[i])
        return n.outputs[0]
    def mix(self, f, a, b, kind='MIX'):
        n = self.node('ShaderNodeMix', data_type='RGBA', blend_type=kind)
        for i, v in ((0, f), (6, a), (7, b)):
            if isinstance(v, (int, float)) or isinstance(v, tuple): n.inputs[i].default_value = v
            else: self.link(v, n.inputs[i])
        return n.outputs[2]
    # lenticels: dashes lying along the sheet, one in some cells of a stretched grid
    def dashes(self, s, keep, size, off=(0, 0, 0)):
        v = self.node('ShaderNodeTexVoronoi', feature='F1'); v.inputs['Scale'].default_value = 1; v.inputs['Randomness'].default_value = 1
        self.link(self.scaled(s, off), v.inputs['Vector'])
        sep = self.node('ShaderNodeSeparateColor'); self.link(v.outputs['Color'], sep.inputs[0])
        r = self.math('MULTIPLY', self.ramp(sep.outputs[0], keep, 1.0, 0.35, 1.0), size)
        d = self.math('DIVIDE', v.outputs['Distance'], r)
        edge = self.math('ADD', d, self.math('MULTIPLY', self.math('SUBTRACT', self.noise((3, 60, 1)), 0.5), 0.9))
        return self.math('MULTIPLY', self.ramp(edge, 0.75, 1.0, 1.0, 0.0), self.math('GREATER_THAN', sep.outputs[0], keep))
    def done(self, color, height, dist, rough=0.6, spec=0.3):
        b = self.node('ShaderNodeBump'); b.inputs['Strength'].default_value = 1; b.inputs['Distance'].default_value = dist
        self.link(height, b.inputs['Height']); self.link(b.outputs[0], self.bsdf.inputs['Normal'])
        self.link(color, self.bsdf.inputs['Base Color'])
        if isinstance(rough, float): self.bsdf.inputs['Roughness'].default_value = rough
        else: self.link(rough, self.bsdf.inputs['Roughness'])
        self.bsdf.inputs['Specular IOR Level'].default_value = spec
        return self.mat

def bark_inner(seed, calm=1.0):  # the side that was against the wood: buff, smooth, fine lines: what is written on
    n = Nodes('inner'); o = (seed, seed * 1.7, 0)
    c = n.mix(n.ramp(n.noise((0.16, 0.42, 1), o, 3), 0.3, 0.7), lin('#d7ae7a'), lin('#ecd0a2'))
    c = n.mix(n.math('MULTIPLY', n.ramp(n.noise((0.35, 0.9, 1), (seed + 4, 9, 0), 4), 0.56, 0.78), 0.5), c, lin('#cf9468'))
    fib = n.noise((0.55, 34, 1), o, 5, 0.6)
    c = n.mix(n.ramp(fib, 0.36, 0.68, 0.17, 0.0), c, lin('#9a6a3c'))
    d = n.dashes((0.95, 11, 1), 0.72, 0.4, o)
    d2 = n.dashes((2.6, 26, 1), 0.8, 0.42, (seed + 7, 3, 0))
    c = n.mix(n.math('MULTIPLY', d, 0.34 * calm), c, lin('#7d5231')); c = n.mix(n.math('MULTIPLY', d2, 0.26 * calm), c, lin('#87592f'))
    h = n.math('ADD', n.math('MULTIPLY', fib, 0.55), n.math('MULTIPLY', d, 0.55)); h = n.math('ADD', h, n.math('MULTIPLY', n.noise((9, 14, 1), o, 5), 0.3))
    return n.done(c, h, 0.016, 0.62, 0.22)

def bark_outer(seed, dark=0.0, marks=1.0):  # the white side, with black lenticels (`marks`: how dark, fainter to write on)
    n = Nodes('outer'); o = (seed, seed * 2.3, 0)
    c = n.mix(n.ramp(n.noise((0.22, 0.6, 1), o, 4), 0.32, 0.7), lin('#d9ccb4'), lin('#f4ecdd'))
    c = n.mix(n.math('MULTIPLY', n.ramp(n.noise((0.4, 1.1, 1), (3, seed, 0), 4), 0.55, 0.75), 0.5), c, lin('#e0a983'))
    fib = n.noise((0.4, 30, 1), o, 5, 0.62)
    c = n.mix(n.ramp(fib, 0.34, 0.6, 0.3, 0.0), c, lin('#a08a70'))
    d = n.dashes((0.8, 9, 1), 0.72, 0.42, o); d2 = n.dashes((2.2, 22, 1), 0.74, 0.44, (seed, 5, 0))
    c = n.mix(n.math('MULTIPLY', d, 0.8 * marks), c, lin('#3c2c22')); c = n.mix(n.math('MULTIPLY', d2, 0.7 * marks), c, lin('#4d3a2c'))
    if dark: c = n.mix(dark, c, lin('#5c3d25'))
    h = n.math('ADD', n.math('MULTIPLY', fib, 0.7), n.math('ADD', n.math('MULTIPLY', d, 0.8), n.math('MULTIPLY', d2, 0.5)))
    return n.done(c, h, 0.02, 0.55, 0.3)

def leather(calm=1.0):  # (`calm`: fainter blotches, for what repeats)
    n = Nodes('leather'); c = n.mix(n.math('ADD', 0.5 * (1 - calm), n.math('MULTIPLY', calm, n.ramp(n.noise((0.7, 0.7, 1), (2, 5, 0), 5), 0.3, 0.72))), lin('#38200f'), lin('#6b4123'))
    v = n.node('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); v.inputs['Scale'].default_value = 1; n.link(n.scaled((17, 17, 17)), v.inputs['Vector'])
    grain = n.ramp(v.outputs[0], 0.0, 0.12); wear = n.ramp(n.noise((2.2, 2.2, 1), (8, 1, 0), 6), 0.56, 0.8)
    c = n.mix(n.math('MULTIPLY', wear, 0.4 * calm), c, lin('#a3703f'))
    h = n.math('ADD', n.math('MULTIPLY', grain, 0.5), n.math('MULTIPLY', n.noise((4, 4, 1), (1, 1, 0), 6), 0.9))
    return n.done(c, h, 0.022, 0.48, 0.45)

def larch(a='#6d4322', b='#a56c39'):
    n = Nodes('larch'); w = n.noise((0.5, 1.6, 1), (4, 2, 0), 3)
    line = n.node('ShaderNodeTexNoise'); line.inputs['Scale'].default_value = 1; line.inputs['Detail'].default_value = 6
    n.link(n.scaled((0.35, 13, 1), (0, 1, 0)), line.inputs['Vector']); line.inputs['Distortion'].default_value = 0.5
    c = n.mix(n.ramp(line.outputs[0], 0.34, 0.66), lin(a), lin(b)); c = n.mix(n.ramp(w, 0.35, 0.7, 0.0, 0.35), c, lin('#c08a52'))
    return n.done(c, n.math('ADD', line.outputs[0], n.math('MULTIPLY', n.noise((2, 60, 1), (3, 3, 0), 4), 0.5)), 0.03, 0.42, 0.45)

def plain(name, hexc, rough=0.7):
    n = Nodes(name); return n.done(n.mix(n.ramp(n.noise((9, 9, 9)), 0.3, 0.7), lin(hexc), tuple(min(1, x * 1.6) for x in lin(hexc)[:3]) + (1,)), n.noise((60, 60, 60)), 0.006, rough, 0.3)

def mesh(name, verts, faces, mat, smooth=True):
    m = bpy.data.meshes.new(name); m.from_pydata(verts, [], faces); m.update()
    o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o); o.data.materials.append(mat)
    if smooth: m.shade_smooth()
    return o

def wander(rng, amp, n=7):  # a smooth random line over -1…1
    k = [(rng.uniform(0.6, 9), rng.uniform(0, 6.28), rng.uniform(0.3, 1)) for _ in range(n)]
    return lambda t: amp * sum(a * math.sin(f * t * 3.1 + p) / (1 + f * 0.35) for f, p, a in k) / 2

# a sheet of bark, w × h at (cx, cy, z): edges cut by hand, lifting a little; `gutter` (-1 | 1): that side dips into the spine
def sheet(rng, mat, w, h, cx=0, cy=0, z=0.05, lift=0.1, cut=0.035, gutter=0, thick=0.035, tear=0.0):
    nx, ny = int(max(24, w * 14)), int(max(16, h * 14)); e = [wander(rng, cut) for _ in range(4)]; wave = wander(rng, 1), wander(rng, 1)
    fine = [wander(rng, tear, 24) for _ in range(4)]
    corner = [rng.uniform(0.3, 1) for _ in range(4)]
    V = []
    for j in range(ny + 1):
        for i in range(nx + 1):
            u, v = i / nx * 2 - 1, j / ny * 2 - 1
            x = u * w / 2 + (e[0](v) + fine[0](v * 6)) * max(0, u) ** 6 + (e[1](v) + fine[1](v * 6)) * max(0, -u) ** 6
            y = v * h / 2 + (e[2](u) + fine[2](u * 6)) * max(0, v) ** 6 + (e[3](u) + fine[3](u * 6)) * max(0, -v) ** 6
            dx, dy = w / 2 * (1 - abs(u)), h / 2 * (1 - abs(v))
            k = corner[(0 if u > 0 else 1) + (0 if v > 0 else 2)]
            zz = z + lift * (0.55 * math.exp(-dy / 0.3) + 0.35 * math.exp(-dx / 0.3) + 1.3 * k * math.exp(-(dx + dy) / 0.45)) + 0.012 * (wave[0](v * 1.3) + wave[1](u))
            if gutter:
                d = w / 2 * (1 - u * gutter); zz += 0.26 * math.exp(-((d - 0.85) / 0.8) ** 2) - 0.36 * math.exp(-d / 0.17)
            V.append((cx + x, cy + y, zz))
    F = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]
    o = mesh('sheet', V, F, mat); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = thick; s.offset = -1
    return o

def top(o, x, y):  # the height of a thing under a point
    dg = bpy.context.evaluated_depsgraph_get(); ok, p, *_ = o.evaluated_get(dg).ray_cast((x, y, 9), (0, 0, -1))
    return p.z if ok else 0

def cord(pts, r, mat):
    c = bpy.data.curves.new('cord', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 3
    s = c.splines.new('NURBS'); s.points.add(len(pts) - 1); s.use_endpoint_u = True; s.order_u = 3
    for p, q in zip(s.points, pts): p.co = (*q, 1)
    o = bpy.data.objects.new('cord', c); bpy.context.collection.objects.link(o); c.materials.append(mat); return o

# a whipped edge: two-ply hair cord over the rim, a hole at each stitch
def stitch(rng, o, w, h, inset, mats, step=0.3, r=0.022, sides='tblr', cx=0, cy=0, lean=0.12, under=0, every=0):
    hole = plain('hole', '#1c100a')
    runs = {'t': ((-1, 0), (0, 1), w, h), 'b': ((1, 0), (0, -1), w, h), 'l': ((0, -1), (-1, 0), h, w), 'r': ((0, 1), (1, 0), h, w)}
    for s in sides:  # (`every`: the hand's unevenness comes again after so many stitches)
        (ax, ay), (nx, ny), L, D = runs[s]; n = int((L - 2 * inset - 0.2) / step + 1e-6)
        for k in range(n + 1):
            if every: rng = random.Random(ord(s) * 100 + k % every)
            t = ((k - n / 2) * step if every else -L / 2 + inset + 0.1 + (L - 2 * inset - 0.2) * k / n) + rng.uniform(-0.012, 0.012)
            def at(t, d): return cx + ax * t + nx * (D / 2 - d), cy + ay * t + ny * (D / 2 - d)
            i = inset * rng.uniform(0.92, 1.08); x0, y0 = at(t, i); x1, y1 = at(t + lean, -0.045)
            z = top(o, x0, y0); xm, ym = at(t + lean * 0.5, i * 0.45); zm = top(o, xm, ym)
            for q, m in enumerate(mats):
                a = q * math.pi / len(mats) * 2; off = r * 0.75
                cord([(x0 + off * math.cos(a), y0 + off * math.sin(a), z - 0.05), (x0 + (x1 - x0) * 0.12, y0 + (y1 - y0) * 0.12, z + r * 1.5), (xm + off * math.cos(a + 2), ym + off * math.sin(a + 2), max(zm, z) + r * 1.7), (x1 + off * math.cos(a + 3.5), y1 + off * math.sin(a + 3.5), zm + 0.0), (x1 - nx * 0.02, y1 - ny * 0.02, under - 0.02)], r * (0.8 if len(mats) > 1 else 1), m)
            bpy.ops.mesh.primitive_cylinder_add(radius=r * 1.7, depth=0.004, location=(x0, y0, z + 0.004)); bpy.context.object.data.materials.append(hole)

def slab(w, h, z0, z1, rad, mat, bevel=0.06, cx=0, cy=0):
    P = []
    for sx, sy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for k in range(9):
            a = math.radians(a0 + k / 8 * 90); P.append((cx + sx * (w / 2 - rad) + rad * math.cos(a), cy + sy * (h / 2 - rad) + rad * math.sin(a)))
    n = len(P); V = [(x, y, z0) for x, y in P] + [(x, y, z1) for x, y in P]
    o = mesh('slab', V, [tuple(range(n, 2 * n)), tuple(reversed(range(n)))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], mat, False)
    b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 5; b.limit_method = 'ANGLE'
    return o

# The frames: corners `c`, a chunk `p` × `q` between them; `keep` … `gone`: where the inside fades out over its tile, from
# the picture's edge; `o`: the seam. Units, as everything here.
FRAMES = {
    'cover': dict(c=0.9, p=8 * 0.21, q=8 * 0.21, keep=0.76, gone=0.9, o=0.26),
    'leaf': dict(c=0.75, p=8 * 0.27, q=8 * 0.27, keep=0.56, gone=0.74, o=0.2),
    'tag': dict(c=0.42, p=4 * 0.17, q=4 * 0.17, keep=0.33, gone=0.41, o=0.09),
    'slip': dict(c=0.6, p=3.0, q=1.0, keep=0.36, gone=0.58, o=0.3),
}
TILES = {'paper': (12, 8), 'white': (6, 4), 'hide': (4, 3)}
SEAM = 2.4  # a tile's

def cover(rng, W, H):  # the open book's leather, a page's rim lying on it
    w, h = W - 0.76, H - 0.76
    o = slab(w, h, 0, 0.16, 0.22, leather(0.3), 0.07); stitch(rng, o, w, h, 0.14, [plain('hair', '#e8dcc2')], 0.21, 0.014, lean=0.05, every=8)
    for k in range(4): sheet(rng, bark_inner(20 + k * 3, calm=0.2), w - 0.6 + 0.02 * (3 - k), h - 0.6 + 0.02 * (3 - k), 0, 0, 0.2 + 0.045 * k, 0.03, 0.01, thick=0.03)
    sheet(rng, bark_inner(4, calm=0.2), w - 0.63, h - 0.63, 0, 0, 0.42, 0.05, 0.01)

def spine(rng, W, H):  # where the pages meet: one knot of the thread they are sewn with, to be repeated down the fold
    slab(9, 12, 0, 0.16, 0.22, leather(0.3), 0.07)
    for g in (-1, 1):
        for k in range(4): sheet(rng, bark_inner(20 + k * 3 + g, calm=0.3), 4, 11, -g * (2.01 - 0.012 * (3 - k)), 0, 0.2 + 0.045 * k, 0.03, 0.01, g, 0.03)
        sheet(rng, bark_inner(3 + g, calm=0.3), 3.95, 11, -g * 1.98, 0, 0.42, 0.07, 0.012, g)
    for k in (-1, 0, 1): y = k * SPINE; cord([(0, y - 0.24, 0.3), (0.012, y - 0.2, 0.5), (-0.01, y, 0.53), (0.012, y + 0.2, 0.5), (0, y + 0.24, 0.3)], 0.022, plain('hair', '#e8dcc2'))
SPINE = 1.9

def tile(rng, W, H, mat): mesh('tile', [(-20, -20, 0.1), (20, -20, 0.1), (20, 20, 0.1), (-20, 20, 0.1)], [(0, 1, 2, 3)], mat, False)

# the journal's face: few big stitches, a wide strip of white bark for its name, a thong round a bone peg; the same at any size
def face(rng, lid, w, h, cx, cy, z):
    f = w / 2.98; hair = plain('hair', '#efe4cb')
    stitch(rng, lid, w, h, 0.14 * f, [hair], 0.27 * f, 0.026 * f, lean=0.06 * f, cx=cx, cy=cy, under=z - 0.1)
    sheet(rng, bark_outer(5, 0, 0.16), 2.62 * f, 0.86 * f, cx, cy + 0.56 * f, z + 0.03, 0.015, 0.02 * f, thick=0.03, tear=0.01)
    r = cx + w / 2; P = lambda x, y, up: (r + x * f, cy + y * f, z + up * f)
    cord([(r + 0.02 * f, cy - 0.68 * f, z - 0.2), P(0, -0.68, 0.04), P(-0.4, -0.64, 0.06), P(-0.59, -0.52, 0.09), P(-0.72, -0.68, 0.08), P(-0.59, -0.84, 0.09), P(-0.4, -0.72, 0.06), P(0, -0.68, 0.04)], 0.034 * f, plain('thong', '#d0a068'))
    cord([P(-0.59, -0.4, 0.08), P(-0.59, -0.68, 0.16), P(-0.59, -0.96, 0.08)], 0.055 * f, plain('bone', '#f0e6d0', 0.4))

# the journal opening, as stills (src/ui/leaf.js `flip`): shut, its cover lifting, its cover going over. The spine is
# the picture's middle, so the last one lies where the open book does
def cover_turned(rng, W, H, deg):
    cw, ch = W - 0.76, H - 0.76; w = cw / 2
    slab(w, ch, 0, 0.16, 0.22, leather(), 0.07, w / 2)
    for k in range(6): sheet(rng, bark_inner(20 + k, calm=0.45), w - 0.34 + rng.uniform(-0.02, 0.04), ch - 0.6 + rng.uniform(-0.03, 0.05), w / 2 - 0.04, rng.uniform(-0.02, 0.02), 0.2 + 0.05 * k, 0.03, 0.02, thick=0.03)
    before = set(bpy.data.objects)
    lid = slab(w, ch, 0.5, 0.64, 0.22, leather(), 0.06, w / 2)
    if deg < 90: face(rng, lid, w, ch, w / 2, 0, 0.64)  # as the small one's (`mini`): one book
    else:
        for g in range(3): sheet(rng, bark_inner(40 + g, calm=0.45), w - 0.4, ch - 0.6, w / 2 - 0.04, 0, 0.46 - 0.05 * g, 0.03, 0.02, thick=0.03)
    if deg:
        import mathutils
        turn = mathutils.Matrix.Translation((0, 0, 0.45)) @ mathutils.Matrix.Rotation(-math.radians(deg), 4, 'Y') @ mathutils.Matrix.Translation((0, 0, -0.45))
        bpy.context.view_layer.update()
        for o in set(bpy.data.objects) - before: o.matrix_world = turn @ o.matrix_world

def leaf(rng, W, H):  # one leaf, stitched round (a phone's book)
    w, h = W - 0.6, H - 0.6
    sheet(rng, bark_outer(9, 0.25), w + 0.02, h + 0.02, 0.02, -0.03, 0.03, 0.03, 0.012)
    o = sheet(rng, bark_inner(11, calm=0.2), w, h, 0, 0, 0.11, 0.05, 0.012)
    stitch(rng, o, w, h, 0.17, [plain('hair', '#e8dcc2'), plain('hair2', '#231711')], 0.27, 0.02, every=8)

def slip(rng, W, H):  # a strip of the white side, bare edges
    sheet(rng, bark_outer(5, 0, 0.1), W - 0.5, H - 0.5, 0, 0, 0.05, 0.075, 0.015, thick=0.03, tear=0.012)

def strip(rng, W, H):  # the loading scroll: a long strip of the white side, its lenticels showing
    sheet(rng, bark_outer(14, 0, 0.62), W - 0.5, H - 0.42, 0, 0, 0.05, 0.06, 0.03, thick=0.035, tear=0.014)

def plate(rng, W, H, tone=('#4a2c17', '#7d5130')):  # a planed larch plate, its rim cut down
    m = larch(*tone); slab(W - 0.4, H - 0.4, 0, 0.13, 0.17, m, 0.055); slab(W - 0.6, H - 0.6, 0.05, 0.17, 0.12, m, 0.035)

def tag(rng, W, H):  # a tab of leather
    o = slab(W - 0.4, H - 0.4, 0, 0.08, 0.12, leather(0.3), 0.05); stitch(rng, o, W - 0.4, H - 0.4, 0.1, [plain('hair', '#e8dcc2')], 0.17, 0.011, lean=0.04, every=4)

def mini(rng, W, H):  # the journal shut, for the play view's corner: few big stitches and a wide label, to be read at 130 px
    w, h = W - 0.3, H - 0.3
    slab(w, h, 0, 0.1, 0.16, leather(), 0.04)
    for k in range(4): sheet(rng, bark_inner(20 + k, calm=0.45), w - 0.13, h - 0.13, 0.03, -0.03, 0.13 + 0.05 * k, 0.02, 0.012, thick=0.03)
    lid = slab(w - 0.12, h - 0.12, 0.34, 0.46, 0.16, leather(), 0.05, -0.06, 0.06)
    face(rng, lid, w - 0.12, h - 0.12, -0.06, 0.06, 0.46)

PIECES = {'mini': (mini, 3.4, 3.9), **{f'open{k}': (lambda rng, W, H, d=d: cover_turned(rng, W, H, d), 17.6, 10.8) for k, d in enumerate((0, 52, 128))}, 'strip': (strip, 13.4, 1.4), 'plate': (plate, 4.0, 1.2)}

for k, f in FRAMES.items(): PIECES[k] = (globals()[k], 2 * f['c'] + f['p'], 2 * f['c'] + f['q'])
PIECES['spine'] = (spine, 2.6, SPINE + 0.6)
for k, m in (('paper', lambda: bark_inner(11, calm=0.5)), ('white', lambda: bark_outer(5, 0, 0.24)), ('hide', lambda: leather(0.6))):
    PIECES[k] = (lambda rng, W, H, m=m: tile(rng, W, H, m()), TILES[k][0] + SEAM, TILES[k][1] + SEAM)

# along `axis`, from `a` on, the picture comes again every `p` px: over `o` px before and after the chunk's end it turns
# into what lies one chunk earlier
def loop(px, axis, a, p, o):
    v = np.moveaxis(px, axis, 0); src = v.copy(); smooth = lambda t: t * t * (3 - 2 * t)
    for x in range(a + p - o, min(a + p + o, len(v))):
        d = x - a - p; w = smooth(1 - abs(d + 0.5) / o); v[x] = src[x] * (1 - w) + src[x - p] * w

def blur(v, r):  # wraps round
    for ax, n in enumerate(v.shape[:2]):
        f = np.fft.fftfreq(n); g = np.exp(-2 * (math.pi * r * f) ** 2); v = np.real(np.fft.ifft(np.fft.fft(v, axis=ax) * g.reshape([-1 if k == ax else 1 for k in range(v.ndim)]), axis=ax))
    return v

def finish(name, W, H):
    if name not in FRAMES and name not in TILES and name != 'spine': return
    im = bpy.data.images.load(f'{out}/{name}.png'); im.alpha_mode = 'CHANNEL_PACKED'; w, h = im.size; k = w / W
    px = np.array(im.pixels[:], dtype=np.float64).reshape(h, w, 4); px[..., :3] *= px[..., 3:]
    q = lambda u: round(u * k); near = lambda n: np.minimum(np.arange(n), n - 1 - np.arange(n)) / k
    if name in FRAMES:
        f = FRAMES[name]; loop(px, 1, q(f['c']), q(f['p']), q(f['o'])); loop(px, 0, q(f['c']), q(f['q']), q(f['o']))
        d = np.minimum.outer(near(h), near(w)); t = np.clip((f['gone'] - d) / (f['gone'] - f['keep']), 0, 1); px *= (t * t * (3 - 2 * t))[..., None]
    elif name == 'spine':
        o = q(0.3); loop(px, 0, o, q(SPINE), o); px = px[o:o + q(SPINE)]
        t = np.clip(near(w) / 0.55, 0, 1); px *= (t * t * (3 - 2 * t))[None, :, None]
    else:  # a tile: seamless both ways, its big light and dark patches evened out
        o = q(SEAM / 2); tw, th = (q(x) for x in TILES[name]); loop(px, 1, o, tw, o); loop(px, 0, o, th, o); px = px[o:o + th, o:o + tw]
        low = blur(px[..., :3], 0.55 * k); px[..., :3] *= (low.mean((0, 1)) / low) ** 0.75; px[..., 3] = 1
    px[..., :3] /= np.maximum(px[..., 3:], 1e-4); h, w = px.shape[:2]
    to = bpy.data.images.new('out', w, h, alpha=True); to.alpha_mode = 'CHANNEL_PACKED'; to.pixels = np.clip(px, 0, 1).astype(np.float32).ravel()
    to.filepath_raw = f'{out}/{name}.png'; to.file_format = 'PNG'; to.save()

def render(name):
    fn, W, H = PIECES[name]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; rng = random.Random(sum(map(ord, name)))
    fn(rng, W, H)
    if name != 'mini': bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, -0.02)); bpy.context.object.is_shadow_catcher = True  # (mini: its shadow is the page's)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = (0, 0, 20)
    if name.startswith('open'):  # a cover that stands up needs its depth (the frame is the open book's at the table's height)
        cam.location = (0, 0, 80); cam.data.clip_end = 200; cam.data.lens = 36 * 80 / W; cam.data.sensor_width = 36
    else: cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(W, H)
    def area(loc, size, watts, col):
        l = bpy.data.lights.new('a', 'AREA'); l.size = size; l.energy = watts; l.color = col; o = bpy.data.objects.new('a', l); sc.collection.objects.link(o); o.location = loc
        o.rotation_euler = (-__import__('mathutils').Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    area((-24, 27, 30), 9, 27000, (1, 0.94, 0.85)); area((13, -9, 15), 14, 1700, (0.88, 0.93, 1))
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (0.95, 0.97, 1, 1); bg.inputs[1].default_value = 0.42
    sc.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences
    try: p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', True) for d in p.devices]; sc.cycles.device = 'GPU'
    except Exception as e: print('cpu', e)
    sc.cycles.samples = 48 if draft else 140; sc.cycles.use_denoising = True
    sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'
    k = 50 if draft else 75 if name.startswith('open') else 150
    sc.render.resolution_x, sc.render.resolution_y = round(W * k), round(H * k)
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = f'{out}/{name}.png'
    bpy.ops.render.render(write_still=True); finish(name, W, H)

for name in want or PIECES: render(name)
