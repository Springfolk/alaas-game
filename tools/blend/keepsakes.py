# The riddles' keepsakes, carved of birch wood: every shape is remeshed to one solid, thickened where the thing is
# thin, and cut into flat facets as a knife leaves them; it stands on a turned foot of the same wood. Rendered round once.
#   blender -b --factory-startup -P tools/blend/keepsakes.py -- <dir> [id …] [--still]
# → <dir>/<id>.png, and public/assets/ui/keep/<id>.webp (`cwebp`): FRAMES views in a row, `KEEP` in src/ui/keepsake.js
import bpy, math, os, subprocess, sys
import numpy as np
from mathutils import Vector, Matrix

args = sys.argv[sys.argv.index('--') + 1:]
D, still = args[0], '--still' in args
want = [a for a in args[1:] if not a.startswith('--')]
FRAMES, PX = 36, 220
S = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)

def mesh(name, verts, faces):
    m = bpy.data.meshes.new(name); m.from_pydata(verts, [], faces); m.update()
    o = bpy.data.objects.new(name, m); S.collection.objects.link(o); return o
def do(o, kind, **kw):
    m = o.modifiers.new('m', kind)
    for k, v in kw.items(): setattr(m, k, v)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier=m.name)
def join(*os):
    bpy.ops.object.select_all(action='DESELECT')
    for o in os: o.select_set(True)
    bpy.context.view_layer.objects.active = os[0]; bpy.ops.object.join(); return os[0]
def tube(pts, r, n=12):  # r: a number, or one for each point
    rs = r if isinstance(r, (list, tuple)) else [r] * len(pts); V, F = [], []
    for i, p in enumerate(pts):
        t = (Vector(pts[min(i + 1, len(pts) - 1)]) - Vector(pts[max(i - 1, 0)])).normalized()
        a = t.cross(Vector((0.31, 0.9, 0.2))).normalized(); b = t.cross(a)
        for k in range(n): V.append(Vector(p) + (a * math.cos(k * math.tau / n) + b * math.sin(k * math.tau / n)) * rs[i])
        if i: F += [((i - 1) * n + k, (i - 1) * n + (k + 1) % n, i * n + (k + 1) % n, i * n + k) for k in range(n)]
    F += [tuple(range(n))[::-1], tuple((len(pts) - 1) * n + k for k in range(n))]
    return mesh('t', V, F)
def lathe(prof, n=40, sx=1, sy=1):
    V = [(r * math.cos(k * math.tau / n) * sx, r * math.sin(k * math.tau / n) * sy, z) for r, z in prof for k in range(n)]
    F = [((i - 1) * n + k, (i - 1) * n + (k + 1) % n, i * n + (k + 1) % n, i * n + k) for i in range(1, len(prof)) for k in range(n)]
    F += [tuple(range(n))[::-1], tuple((len(prof) - 1) * n + k for k in range(n))]
    return mesh('l', V, F)
def ball(c, r, sub=3):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1, location=c); o = bpy.context.object
    o.scale = r if isinstance(r, tuple) else (r, r, r); bpy.ops.object.transform_apply(location=True, scale=True); return o
def box(c, s, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=c, rotation=rot); o = bpy.context.object; o.scale = s; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o
def less(o, *cutters):
    for c in cutters: do(o, 'BOOLEAN', operation='DIFFERENCE', object=c, solver='EXACT'); bpy.data.objects.remove(c)
    return o
def flame(c, h, r, lean=0.0, turn=0.0):  # a tongue: round below, drawn out to a point that curls
    pts, rs = [], []
    for i in range(22):
        t = i / 21
        pts.append((c[0] + math.cos(turn) * lean * math.sin(t * 2.6) * t, c[1] + math.sin(turn) * lean * math.sin(t * 2.6) * t, c[2] + h * t))
        rs.append(max(0.004, r * math.sin(math.pi * min(1, (t + 0.12) / 1.12) ** 0.62) ** 0.9))
    return tube(pts, rs, 14)

# a crucian (собо) in the net: its body, the net's cords over it
def thief():
    prof = [(0.02, -1.0), (0.14, -0.9), (0.3, -0.62), (0.4, -0.25), (0.42, 0.05), (0.34, 0.4), (0.18, 0.68), (0.1, 0.8)]
    f = lathe(prof, 36, 0.42, 1); f.rotation_euler = (0, math.pi / 2, 0); bpy.ops.object.select_all(action='DESELECT'); f.select_set(True); bpy.context.view_layer.objects.active = f; bpy.ops.object.transform_apply(rotation=True)
    # (the lathe's axis now lies along x, its flat way across y)
    q = np.array([v.co for v in f.data.vertices]); wide = np.ptp(q[:, 1]) > np.ptp(q[:, 2])
    if wide: f.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
    def fin(pts): return mesh('f', [(x, y, z) for y in (-0.05, 0.05) for x, z in pts], [tuple(range(len(pts)))[::-1], tuple(range(len(pts), 2 * len(pts)))] + [(i, (i + 1) % len(pts), len(pts) + (i + 1) % len(pts), len(pts) + i) for i in range(len(pts))])
    parts = [f, fin([(0.68, 0.0), (1.12, 0.36), (1.0, 0.0), (1.12, -0.36)]), fin([(-0.35, 0.34), (-0.1, 0.62), (0.42, 0.44), (0.42, 0.24)]), fin([(0.1, -0.32), (0.3, -0.56), (0.46, -0.24)]), fin([(-0.35, -0.34), (-0.12, -0.58), (-0.08, -0.34)])]
    for s in (-1, 1): parts.append(ball((-0.74, 0.115 * s, 0.07), 0.055, 2))
    # the net: cords both ways laid on the body's side
    H = lambda x, z: 0.42 * math.sqrt(max(0, np.interp(x, [-1.0, -0.9, -0.62, -0.25, 0.05, 0.4, 0.68, 0.8], [0.02, 0.14, 0.3, 0.4, 0.42, 0.34, 0.18, 0.1]) ** 2 - z * z))
    for s in (-1, 1):
        for d in (-1, 1):
            for k in range(-7, 9):
                run = []
                for i in range(41):
                    z = -0.5 + i / 40; x = k * 0.2 + d * z * 0.9
                    if -0.42 < x < 0.62 and H(x, z) > 0.03: run.append((x, s * (H(x, z) + 0.008), z))
                    elif len(run) > 3: parts.append(tube(run, 0.02, 6)); run = []
                    else: run = []
                if len(run) > 3: parts.append(tube(run, 0.02, 6))
    parts.append(tube([(0, 0, -1.0), (0, 0, -0.3)], [0.09, 0.07], 10))
    return join(*parts)
# the son is short, the daughter tall: the fire and its smoke
def siblings():
    parts = [flame((0, 0, 0), 0.95, 0.3, 0.16, 0.3), flame((0.24, 0.06, 0), 0.62, 0.19, 0.14, 0.1), flame((-0.25, -0.04, 0), 0.68, 0.2, -0.13, 0.2), flame((0.04, -0.25, 0), 0.5, 0.17, 0.1, 4.6), flame((-0.03, 0.25, 0), 0.52, 0.17, 0.1, 1.6)]
    pts, rs = [], []
    for i in range(60):
        t = i / 59; a = t * 9.5; w = 0.05 + 0.17 * t
        pts.append((-0.1 + math.cos(a) * w, math.sin(a) * w, 0.45 + 1.75 * t)); rs.append(0.075 + 0.075 * math.sin(math.pi * min(1, t * 1.15)) if t < 0.86 else 0.13 * max(0.08, (1 - t) / 0.14) ** 0.6)
    parts.append(tube(pts, rs, 12))
    for k in range(4): a = k * math.pi / 2 + 0.4; parts.append(tube([(math.cos(a) * 0.52, math.sin(a) * 0.52, 0.03), (math.cos(a) * 0.08, math.sin(a) * 0.08, 0.22)], 0.075, 8))
    return join(*parts)
# the balaghan's hearth (оһох): poles daubed with clay, its mouth, its flue leaning back
def eater():
    b = lathe([(0.62, 0), (0.62, 0.12), (0.52, 0.16), (0.5, 0.9), (0.4, 1.12), (0.26, 1.3), (0.24, 2.15), (0.28, 2.2), (0.28, 2.3)], 28, 1, 0.85)
    for v in b.data.vertices: v.co.y += max(0, v.co.z - 0.9) * 0.16
    m = tube([(0, -0.9, 0.16), (0, 0.02, 0.16)], 0.31, 24); m2 = box((0, -0.45, 0.3), (0.62, 0.9, 0.3)); arch = tube([(0, -0.9, 0.46), (0, 0.02, 0.46)], 0.31, 24)
    less(b, m2, arch); bpy.data.objects.remove(m); less(b, tube([(0, 0.2, 1.7), (0, 0.24, 2.6)], 0.15, 16))
    parts = [b] + [flame((x, -0.24, 0.14), h, 0.11, 0.05, x * 9) for x, h in ((-0.13, 0.36), (0.02, 0.5), (0.15, 0.34))]
    for x in (-0.12, 0.08): parts.append(tube([(x - 0.1, -0.52, 0.18), (x + 0.12, -0.1, 0.2)], 0.055, 8))
    for z in (0.95, 1.3, 2.12): # withies round it
        k = np.interp(z, [0.9, 1.12, 1.3, 2.15], [0.5, 0.4, 0.26, 0.24]) + 0.01; parts.append(tube([(k * math.cos(a), k * 0.85 * math.sin(a) + max(0, z - 0.9) * 0.16, z) for a in np.linspace(0, math.tau, 33)], 0.035, 8))
    return join(*parts)
# the birch: a white trunk, its crown in cut tiers of drooping sprays
def lord():
    import random; R = random.Random(5)
    pts = [(0.05 * math.sin(z * 1.9), 0.04 * math.cos(z * 1.6), z) for z in np.linspace(0, 2.3, 16)]
    parts = [tube(pts, [0.15 - 0.045 * z for z in np.linspace(0, 2.3, 16)], 12)]
    for k in range(5): a = k * 1.26; parts.append(tube([(math.cos(a) * 0.3, math.sin(a) * 0.3, 0), (0, 0, 0.22)], [0.03, 0.09], 8))
    for i in range(34):
        t = i / 33; z = 0.85 + 1.5 * t; w = 0.68 * math.sin(math.pi * (0.2 + 0.74 * t)) ** 0.8; a = i * 2.4 + R.uniform(-0.2, 0.2)
        base, tip = Vector((0, 0, z)), Vector((math.cos(a) * w, math.sin(a) * w, z + 0.22))
        parts.append(tube([base, tip], [0.04, 0.03], 6))
        l = R.uniform(0.32, 0.46); q = [(tip.x * (0.75 + 0.35 * s), tip.y * (0.75 + 0.35 * s), tip.z + 0.1 - l * s * s) for s in np.linspace(0, 1, 9)]
        parts.append(tube(q, [0.02 + 0.125 * math.sin(math.pi * min(1, 0.12 + s * 0.88)) for s in np.linspace(0, 1, 9)], 8))
    parts.append(ball((0, 0, 2.45), (0.17, 0.17, 0.27), 2))
    return join(*parts)

def slab(pts, y0, y1):  # an outline (x, z) between two depths
    n = len(pts); return mesh('s', [(x, y, z) for y in (y0, y1) for x, z in pts], [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])
# the uraha: its cone in lapping rings of bark, the poles over it, the door
def gull():
    r = lambda z: 1.0 * (1 - z / 2.35) ** 0.82 + 0.03
    prof = [(r(0), 0)]
    for k in range(1, 8): z = k * 0.27; prof += [(r(z) + 0.035, z - 0.012), (r(z), z + 0.012)]
    prof += [(0.13, 2.02), (0.1, 2.06)]
    parts = [lathe(prof, 32)]
    for k in range(16):
        a = (k + 0.5) * math.tau / 16; parts.append(tube([(math.cos(a) * (r(z) + 0.03), math.sin(a) * (r(z) + 0.03), z) for z in np.linspace(0, 1.95, 12)], 0.026, 6))
    for k in range(7): a = k * math.tau / 7; parts.append(tube([(math.cos(a) * 0.09, math.sin(a) * 0.09, 1.95), (math.cos(a + 3) * -0.12 + math.cos(a) * 0.05, math.sin(a) * 0.16, 2.34)], 0.026, 6))
    for k in range(32): a = k * math.tau / 32; z = 0.92; parts.append(ball((math.cos(a) * (r(z) + 0.02), math.sin(a) * (r(z) + 0.02), z), 0.035, 1)) # the band's row of arcs
    d = [box((0, -0.93, 0.35), (0.42, 0.16, 0.7)), box((-0.22, -1.0, 0.36), (0.07, 0.12, 0.74)), box((0.22, -1.0, 0.36), (0.07, 0.12, 0.74)), box((0, -1.0, 0.75), (0.56, 0.14, 0.08))]
    return join(*parts, *d)
# the choron on three horse legs, its bands carved
def child():
    b = lathe([(0.1, 0.5), (0.3, 0.55), (0.45, 0.72), (0.51, 0.95), (0.47, 1.18), (0.38, 1.33), (0.35, 1.45), (0.37, 1.62), (0.43, 1.8), (0.38, 1.8), (0.33, 1.62), (0.31, 1.45), (0.2, 1.3), (0.05, 1.25)], 40)
    parts = [b]
    ring = lambda R, z, w: tube([(R * math.cos(a), R * math.sin(a), z) for a in np.linspace(0, math.tau, 49)], w, 8)
    for R, z in ((0.385, 1.31), (0.505, 1.06), (0.5, 0.86), (0.375, 1.5)): parts.append(ring(R, z, 0.022))
    for k in range(18): a = k * math.tau / 18; parts.append(ball((0.515 * math.cos(a), 0.515 * math.sin(a), 0.96), (0.05, 0.05, 0.07), 1))
    for k in range(24): a = k * math.tau / 24; parts.append(tube([(0.44 * math.cos(a), 0.44 * math.sin(a), 1.24), (0.49 * math.cos(a + 0.13), 0.49 * math.sin(a + 0.13), 1.12)], 0.018, 5))
    for k in range(3):
        a = k * math.tau / 3 + 0.5; c, s = math.cos(a), math.sin(a); at = lambda R, z: (c * R, s * R, z)
        parts.append(tube([at(0.18, 0.62), at(0.33, 0.46), at(0.36, 0.3), at(0.31, 0.16), at(0.35, 0.08), at(0.38, 0)], [0.13, 0.105, 0.07, 0.055, 0.075, 0.095], 10))
    return join(*parts)
# the woman's festive saddle: the high bows before and behind, the seat, its cloth and stirrups
def seat():
    parts = [lathe([(0.36, -0.72), (0.38, -0.66), (0.38, 0.66), (0.36, 0.72)], 20)]
    parts[0].data.transform(Matrix.Translation((0, 0, 0.72)) @ Matrix.Rotation(math.pi / 2, 4, 'Y'))
    bow = [(-0.4, 0.62), (-0.42, 0.9), (-0.33, 1.2), (-0.24, 1.52), (-0.1, 1.66), (0.1, 1.66), (0.24, 1.52), (0.33, 1.2), (0.42, 0.9), (0.4, 0.62), (0.28, 0.9), (0, 1.06), (-0.28, 0.9)]
    for x, k, lean in ((-0.42, 1.0, -0.14), (0.42, 0.74, 0.2)):
        b = slab([(p, 0.62 + (z - 0.62) * k) for p, z in bow], -0.05, 0.05); b.data.transform(Matrix.Translation((x, 0, 0)) @ Matrix.Shear('XY', 4, (0, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'Z'))
        for v in b.data.vertices: v.co.x += (v.co.z - 0.9) * lean
        parts.append(b)
        parts.append(tube([(x + (z - 0.9) * lean + (-0.06 if x < 0 else 0.06), p * 0.72, 0.62 + (z - 0.62) * k) for p, z in bow[1:9]], 0.022, 6))
    parts.append(ball((0, 0, 1.12), (0.36, 0.29, 0.13), 3))
    for s in (-1, 1):
        parts.append(box((0, s * 0.42, 0.72), (0.86, 0.05, 0.62), (s * 0.1, 0, 0))); parts.append(box((0, s * 0.455, 0.72), (0.62, 0.05, 0.42), (s * 0.1, 0, 0)))
        parts.append(tube([(0.02, s * 0.5, 0.95), (0.02, s * 0.53, 0.32)], 0.03, 6))
        parts.append(tube([(0.02 + 0.13 * math.cos(a), s * 0.53, 0.2 + 0.13 * math.sin(a)) for a in np.linspace(-0.3, math.pi + 0.3, 14)], 0.028, 6)); parts.append(box((0.02, s * 0.53, 0.14), (0.28, 0.14, 0.05)))
    for x in (-0.55, 0.55): parts.append(tube([(x, -0.3, 0), (x, 0, 0.6)], 0.06, 8)); parts.append(tube([(x, 0.3, 0), (x, 0, 0.6)], 0.06, 8))
    return join(*parts)
# the Sakha scythe: a short bowed handle, the long blade that curves away from it
def bow():
    h = tube([(-0.36, 0, 0), (-0.34, 0, 0.3), (-0.3, 0, 0.65), (-0.24, 0, 0.98)], [0.07, 0.055, 0.052, 0.062], 12)
    parts = [h, ball((-0.4, 0, 0.03), (0.13, 0.07, 0.07), 2)]
    for z in (0.86, 0.91, 0.96): parts.append(tube([(-0.255 + 0.075 * math.cos(a), 0.075 * math.sin(a), z) for a in np.linspace(0, math.tau, 25)], 0.02, 6))
    t = np.linspace(0, 1, 18); out = [(-0.27 + 0.92 * k + 0.02, 0.92 + 0.8 * math.sin(k * 1.5) + 0.02) for k in t]; inn = [(-0.17 + 0.8 * k, 0.86 + 0.72 * math.sin(k * 1.45)) for k in t]
    parts.append(slab(out + inn[::-1], -0.028, 0.028)); parts.append(tube([(x, 0, z) for x, z in out], [0.05 - 0.026 * k for k in t], 8))
    return join(*parts)
# the hitching post: rings, a cut waist, the choron's shape for its head
def sir():
    parts = [lathe([(0.2, 0), (0.18, 0.5), (0.175, 0.86), (0.12, 0.9), (0.12, 0.98), (0.175, 1.02), (0.17, 1.2), (0.11, 1.25), (0.11, 1.32), (0.17, 1.36), (0.165, 1.5), (0.09, 1.56), (0.08, 1.63), (0.15, 1.7), (0.19, 1.8), (0.17, 1.9), (0.12, 1.96), (0.13, 2.04), (0.16, 2.12), (0.06, 2.12)], 8)]
    for z in (0.62, 0.72): parts.append(tube([(0.185 * math.cos(a), 0.185 * math.sin(a), z) for a in np.linspace(0, math.tau, 33)], 0.022, 6))
    for k in range(8): a = k * math.tau / 8 + math.pi / 8; parts.append(ball((0.17 * math.cos(a), 0.17 * math.sin(a), 1.11), (0.035, 0.035, 0.055), 1))
    parts.append(tube([(0.2 * math.cos(a), 0.2 * math.sin(a), 1.285 + 0.012 * math.sin(a * 3)) for a in np.linspace(0, math.tau, 33)], 0.03, 8)) # the rein's rope and its tail
    parts.append(tube([(0.0, -0.2, 1.28), (0.03, -0.24, 1.15), (0.02, -0.225, 0.95), (0.05, -0.22, 0.82)], [0.03, 0.035, 0.03, 0.012], 8))
    return join(*parts)

# id: (its shape, voxels up its size, facets, the foot's radius)
KEEP = {
    'gull': (gull, 200, 4200, 0.5), 'thief': (thief, 210, 4600, 0.3), 'siblings': (siblings, 170, 2200, 0.36), 'child': (child, 210, 4200, 0.34), 'seat': (seat, 200, 3800, 0.5),
    'eater': (eater, 190, 3200, 0.42), 'lord': (lord, 190, 4000, 0.34), 'bow': (bow, 230, 2000, 0.34), 'sir': (sir, 220, 2600, 0.3), 'foot': (None, 0, 0, 0.36), # (not answered yet: the foot alone)
}

def wood():
    m = bpy.data.materials.new('wood'); m.use_nodes = True; t = m.node_tree; N = t.nodes; L = t.links.new
    bs = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); pos = N.new('ShaderNodeTexCoord').outputs['Object']
    mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (9, 9, 0.9); mp.inputs['Rotation'].default_value = (0.09, 0.07, 0); L(pos, mp.inputs[0])
    wob = N.new('ShaderNodeTexNoise'); wob.inputs['Scale'].default_value = 0.7; L(mp.outputs[0], wob.inputs['Vector'])
    wave = N.new('ShaderNodeTexWave'); wave.wave_type = 'RINGS'; wave.rings_direction = 'Z'; wave.inputs['Scale'].default_value = 0.55; wave.inputs['Distortion'].default_value = 3.2; wave.inputs['Detail'].default_value = 3; L(mp.outputs[0], wave.inputs['Vector'])
    fib = N.new('ShaderNodeTexNoise'); fib.inputs['Scale'].default_value = 1; fib.inputs['Detail'].default_value = 5; f2 = N.new('ShaderNodeMapping'); f2.inputs['Scale'].default_value = (70, 70, 4); L(pos, f2.inputs[0]); L(f2.outputs[0], fib.inputs['Vector'])
    ramp = N.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color = (0.43, 0.215, 0.085, 1); ramp.color_ramp.elements[1].color = (0.68, 0.42, 0.2, 1)
    ad = N.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = 0.6; L(wave.outputs['Fac'], ad.inputs[0]); sc = N.new('ShaderNodeMath'); sc.operation = 'MULTIPLY'; sc.inputs[1].default_value = 0.42; L(fib.outputs[0], sc.inputs[0]); L(sc.outputs[0], ad.inputs[2]); L(ad.outputs[0], ramp.inputs[0])
    ao = N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 0.16; ao.samples = 8  # years of hands and smoke in the cuts
    dark = N.new('ShaderNodeMapRange'); dark.inputs['From Min'].default_value = 0.25; dark.inputs['From Max'].default_value = 0.95; dark.inputs['To Min'].default_value = 0.22; L(ao.outputs['AO'], dark.inputs[0])
    mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (0.11, 0.045, 0.016, 1); L(dark.outputs[0], mx.inputs[0]); L(ramp.outputs[0], mx.inputs[7]); L(mx.outputs[2], bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = 0.44; bs.inputs['Coat Weight'].default_value = 0.18; bs.inputs['Coat Roughness'].default_value = 0.35
    bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.25; bump.inputs['Distance'].default_value = 0.012; L(fib.outputs[0], bump.inputs['Height']); L(bump.outputs[0], bs.inputs['Normal'])
    return m
W = wood()
def turned(foot):
    f = lathe([(foot * 1.12, -0.17), (foot * 1.2, -0.14), (foot * 1.2, -0.08), (foot * 1.02, -0.03), (foot * 0.98, 0.03)], 26)
    f.data.materials.append(W); return f
def carve(id):
    make, vox, faces, foot = KEEP[id]
    if not make: f = turned(foot); return f
    o = make(); q = np.array([v.co for v in o.data.vertices]); lo, hi = q.min(0), q.max(0)
    k = min(1.72 / (hi[2] - lo[2]), 1.5 / max(np.hypot(hi[0] - lo[0], hi[1] - lo[1]) * 0.8, 1e-6))
    o.data.transform(Matrix.Scale(k, 4) @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])))
    if id == 'bow': o.data.transform(Matrix.Translation((0.34, 0, 0))) # (it stands on its handle)
    do(o, 'REMESH', mode='VOXEL', voxel_size=1.8 / vox)
    do(o, 'SMOOTH', factor=0.5, iterations=2)
    do(o, 'DECIMATE', ratio=min(1, faces / max(1, len(o.data.polygons) * 2)))
    f = turned(foot)
    o.data.materials.clear(); o.data.materials.append(W); o.data.polygons.foreach_set('use_smooth', [False] * len(o.data.polygons))
    return join(o, f)

S.render.engine = 'CYCLES'; S.cycles.samples = 48; S.cycles.use_denoising = True; S.render.film_transparent = True
P = bpy.context.preferences.addons['cycles'].preferences
try: P.compute_device_type = 'METAL'; P.get_devices(); [setattr(d, 'use', True) for d in P.devices]; S.cycles.device = 'GPU'
except Exception as e: print('CPU:', e)
S.render.resolution_x = S.render.resolution_y = PX; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'; S.view_settings.view_transform = 'Standard'
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 0.93, 0.82, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.42
def lamp(at, size, power, col):
    l = bpy.data.lights.new('l', 'AREA'); l.size = size; l.energy = power; l.color = col; o = bpy.data.objects.new('l', l); S.collection.objects.link(o); o.location = at; o.rotation_euler = (Vector((0, 0, 0.8)) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
lamp((-2.6, -2.6, 4.2), 1.0, 215, (1, 0.93, 0.8)); lamp((3.4, 1.4, 2.2), 1.6, 70, (1, 0.8, 0.56))
c = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', c); S.collection.objects.link(cam); S.camera = cam; c.lens = 85
cam.location = (0, -6.4, 2.1); cam.rotation_euler = (Vector((0, 0, 0.78)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
for id in KEEP:
    if want and id not in want: continue
    o = carve(id); n = 1 if still or id == 'foot' else FRAMES; sheet = np.zeros((PX, PX * n, 4), np.float32)
    for i in range(n):
        o.rotation_euler.z = -0.5 + i * math.tau / FRAMES
        S.render.filepath = f'{D}_f.png'; bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(S.render.filepath, check_existing=False); a = np.empty(PX * PX * 4, np.float32); im.pixels.foreach_get(a); sheet[:, i * PX:(i + 1) * PX] = a.reshape(PX, PX, 4); bpy.data.images.remove(im)
    im = bpy.data.images.new('s', sheet.shape[1], PX, alpha=True); im.pixels.foreach_set(sheet.ravel()); im.filepath_raw = f'{D}{id}.png'; im.file_format = 'PNG'; im.save(); bpy.data.images.remove(im)
    if not still: subprocess.run(['cwebp', '-quiet', '-q', '80', '-alpha_q', '85', '-m', '6', f'{D}{id}.png', '-o', os.path.join(os.path.dirname(os.path.abspath(__file__)), f'../../public/assets/ui/keep/{id}.webp')], check=True)
    print('carved', id, len(o.data.polygons), flush=True); bpy.data.objects.remove(o)
