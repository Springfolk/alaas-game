# The small things of the balagan (src/models/balagan/interior.js): the khomus and its case, the knife and its sheath,
# the master post's horse head.
#   blender -b --factory-startup -P tools/blend/balagan.py -- [preview.jpg]      → src/models/blend/balagan.bin
# Khomus: the Khomus Museum's smiths' instruments (body 9.5–10.6 cm, ring 3.6–4.5 cm, the tongue's hook about 2 cm; a flat
# ring, the tongue let into it, bevelled cheeks, tempered blue) and Sieroszewski's engraving (cuts across the ring, a spur).
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import random
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'models', 'blend', 'balagan.bin')
reset(); parts = {}

# ---------- khomus: ring up (+y), the cheeks down, the tongue's hook towards +z ----------
YC, RX, RY = 0.0335, 0.0156, 0.0152
def khomus():
    line = []  # x, y, half width, half depth, 0 ring … 1 cheek, notch 0–1
    def cheek(s, k):  # k 0 at the root … 1 at the tip
        return (s * lerp(0.0049, 0.0032, k), lerp(0.0185, -0.047, k), lerp(0.0030, 0.0019, k), lerp(0.0026, 0.0021, k), 1, 0)
    for j in range(20): line.append(cheek(-1, 1 - j / 19))
    a0 = 0.40
    for j in range(1, 150):
        a = lerp(math.pi + a0, 3 * math.pi - a0, j / 150)  # from the bottom left over the top
        f = a - 2 * math.pi  # 0 at the top
        cut = 0
        for c in (-2.05, -1.42, -0.8, 0.8, 1.42, 2.05): cut = max(cut, 1 - smooth(0.085, 0.115, abs(f - c)))
        near = smooth(2.45, 2.72, abs(f))
        line.append((RX * math.sin(f), YC + RY * math.cos(f), lerp(0.0043, 0.0033, near), 0.0021, near * 0.35, cut))
    for j in range(20): line.append(cheek(1, j / 19))
    T = []
    for i in range(len(line)):
        a, b = line[max(0, i - 2)], line[min(len(line) - 1, i + 2)]; d = Vector((b[0] - a[0], b[1] - a[1])).normalized(); T.append(d)
    rings = []
    for (x, y, h, t, ch, cut), d in zip(line, T):
        n = (-d.y, d.x); c = 0.0007; h2, t = h - 0.0004 * cut, t - 0.0006 * cut
        A = [(h2 - c, t), (h2, t - c), (h2, -t + c), (h2 - c, -t), (-h + c, -t), (-h, -t + c), (-h, t - c), (-h + c, t)]
        B = [(h - c, t), (h, t - c), (h, -t + c), (h - c, -t), (h * 0.1, -t), (-h, -0.00025), (-h, 0.00025), (h * 0.1, t)]
        S = densify([(lerp(p[0], q[0], ch), lerp(p[1], q[1], ch)) for p, q in zip(A, B)], 2)
        rings.append([(x + n[0] * u, y + n[1] * u, z) for u, z in S])
    f = loft('khomus', rings)
    spur = loft('spur', [[(s * math.cos(a), YC + RY + 0.0036 + y, s * 0.8 * math.sin(a)) for a in [k / 10 * 2 * math.pi for k in range(10)]] for y, s in ((0, .0028), (.0011, .0024), (.0024, .0013), (.0036, .0004))])
    f = join('khomus', [f, spur])
    displace(f, lambda p, n: 0.00011 * fbm(p, (420, 420, 420), 3) + 0.00005 * fbm(p, (1500, 1500, 1500), 8))
    def paint(p, n, ao, e):
        t = fbm(p, (160, 160, 160), 5) * 0.5 + 0.5; b = 0.36 + 0.2 * t
        steel = [1.0 * b, 1.1 * b, 1.32 * b]  # tempered blue-black
        warm = smooth(0.5, 0.8, fbm(p, (70, 70, 70), 12) * 0.5 + 0.5); steel = [lerp(steel[0], 1.25 * b, warm), lerp(steel[1], 0.95 * b, warm), lerp(steel[2], 0.72 * b, warm)]
        w = smooth(0.06, 0.4, e) * 0.9; w = max(w, 0.75 * smooth(0.0016, 0.0002, abs(abs(p.x) - (0.0018))) * (p.y < 0.016) * (abs(p.z) < 0.0011))  # the cheeks' edges, bright from play
        k = ao ** 1.4
        return [lerp(steel[i], (1.25, 1.25, 1.2)[i], w) * k for i in range(3)]
    parts['khomus'] = finish(f, paint, reach=0.006)

    def width(y): return lerp(0.00095, 0.0025, smooth(-0.05, 0.05, y)) + 0.0004 * smooth(0.040, 0.052, y)
    path = [(0.0525 - 0.1 * k / 40, lerp(0.0, 0.0019, smooth(0.024, 0.043, 0.0525 - 0.1 * k / 40)), 0) for k in range(41)]  # y, z, bend
    y0 = path[-1][0]; r = 0.0022
    path += [(y0 - r * math.sin(a), r * (1 - math.cos(a)), a) for a in [math.pi / 2 * k / 6 for k in range(1, 7)]]
    path += [(y0 - r + 0.0011 * math.sin(k / 8 * 2.4), r + 0.0165 * k / 8, math.pi / 2) for k in range(1, 9)]
    rings = []
    for y, z, a in path:
        w, t = width(y) if a == 0 else lerp(0.00095, 0.00075, min(1, z / 0.018)), lerp(0.0005, 0.00062, min(1, a))
        S = densify([(-w, -t), (w, -t), (w, t), (-w, t)], 2); rings.append([(u, y + v * math.sin(a), z + v * math.cos(a)) for u, v in S])
    g = loft('tongue', rings); y1, z1, _ = path[-1]
    bpy.ops.mesh.primitive_torus_add(major_radius=0.00125, minor_radius=0.00055, major_segments=16, minor_segments=7, location=(0, y1, z1 + 0.0014), rotation=(0, math.pi / 2, 0))
    g = join('tongue', [g, bpy.context.object])
    displace(g, lambda p, n: 0.00005 * fbm(p, (600, 200, 600), 4))
    def paint(p, n, ao, e):
        k = smooth(0.05, -0.05, p.y); hue = [(1.55, 1.2, 0.72), (1.0, 0.8, 1.05), (0.75, 1.0, 1.6), (1.5, 1.6, 1.7)]  # the temper's colours run from straw to blue, the tip bright
        i = min(2.999, k * 3); a, b = hue[int(i)], hue[int(i) + 1]; c = [lerp(x, y, i % 1) for x, y in zip(a, b)]
        w = smooth(0.05, 0.4, e) * 0.7 + 0.5 * smooth(0.004, 0.012, p.z); s = (0.85 + 0.2 * fbm(p, (300, 120, 300), 2)) * ao ** 1.3
        return [lerp(x * 0.55, 1.3, min(1, w)) * s for x in c]
    parts['tongue'] = finish(g, paint, reach=0.006)

# ---------- its case: two halves of birch hollowed to its shape, bound together; the stopper at the ring's end ----------
def case():
    def half(y):  # y −0.062 … 0.066
        k = (y + 0.062) / 0.128; w = lerp(0.0125, 0.0215, smooth(0.42, 0.72, k))
        return w * min(1, (1 - (1 - min(1, k / 0.07)) ** 2) ** 0.5) * min(1, (1 - (1 - min(1, (1 - k) / 0.1)) ** 2) ** 0.5) + 0.0004
    grooves = (-0.046, -0.0435, -0.004, -0.0015, 0.044)
    n, R, rings = 56, 110, []
    for j in range(R + 1):
        y = -0.062 + 0.128 * j / R; w = half(y); d = 0.0105 * min(1, w / 0.0125)
        fine = []
        for i in range(720):
            a = i / 720 * 2 * math.pi; c, s = math.cos(a), math.sin(a); e = 0.72
            fine.append((w * math.copysign(abs(c) ** e, c), y, d * math.copysign(abs(s) ** e, s)))
        L = [0]  # points evenly round, so the cuts are as fine in the middle as at the sides
        for i in range(720): L.append(L[-1] + math.dist(fine[i], fine[(i + 1) % 720]))
        rings.append([fine[int(np.searchsorted(L, L[-1] * i / n)) % 720] for i in range(n)])
    o = loft('case', rings)
    def carve(p):
        v = 0
        for g in grooves: v = max(v, 1 - smooth(0.0003, 0.0011, abs(p.y - g)))
        if -0.0415 < p.y < -0.006 and abs(p.x) < 0.0098:  # a row of cut lozenges between the bands
            u, q = ((p.y + 0.0415) % 0.0089) / 0.0089 - 0.5, p.x / 0.0075; l = abs(u) * 2 + abs(q); v = max(v, 0.8 * (1 - smooth(0.03, 0.17, abs(l - 0.86))), 0.7 * (1 - smooth(0.1, 0.3, l)))
        r = math.hypot(p.x, p.y - 0.022)  # and a turned rosette over the ring
        if p.y > 0 and r < 0.0145:  # six petals, as a pair of compasses draws them
            v = max(v, 0.9 * (1 - smooth(0.0002, 0.0009, abs(r - 0.0135))))
            if r < 0.0125: v = max(v, max(0.85 * (1 - smooth(0.0002, 0.0009, abs(math.hypot(p.x - 0.0125 * math.sin(k * math.pi / 3), p.y - 0.022 - 0.0125 * math.cos(k * math.pi / 3)) - 0.0125))) for k in range(6)))
        if 0.005 < abs(p.x) and abs(p.z) < 0.0011: v = max(v, 0.6 * (1 - smooth(0.0001, 0.0006, abs(p.z))))  # the halves' seam
        return v
    modifier(o, 'SUBSURF', levels=1, subdivision_type='SIMPLE')
    displace(o, lambda p, n: -0.0009 * carve(p) * (1 if abs(n.z) > 0.5 else 0.7) + 0.00022 * fbm(p, (120, 40, 120), 6))
    def paint(p, n, ao, e):
        v = carve(p); w = smooth(0.05, 0.35, e); hand = 0.5 + 0.5 * fbm(p, (45, 30, 45), 9); g = lerp(0.95, 0.7, hand) * ao ** 1.2
        return [lerp(lerp(c, d, v * 0.75), h, w * 0.5) * g for c, d, h in zip((0.92, 0.72, 0.52), (0.2, 0.13, 0.09), (1.2, 1.02, 0.8))]
    modifier(o, 'DECIMATE', ratio=0.36)
    parts['case'] = finish(o, paint, reach=0.01)
    ties = []
    for y in (-0.0525, 0.0525):  # sinew binding, four turns
        w = half(y) + 0.0002; d = 0.0105 * min(1, w / 0.0125) + 0.0002
        for k in range(4):
            r = []
            for i in range(28):
                a = i / 28 * 2 * math.pi; c, s = math.cos(a), math.sin(a); e = 0.72; q = Vector((w * math.copysign(abs(c) ** e, c), y + (k - 1.5) * 0.0011 + 0.0003 * math.sin(a), d * math.copysign(abs(s) ** e, s))); u = Vector((c, 0, s))
                r.append([tuple(q + u * 0.0006 * math.cos(b) + Vector((0, 1, 0)) * 0.0006 * math.sin(b)) for b in [t / 5 * 2 * math.pi for t in range(5)]])
            ties.append(loft('t', r, closed=True))
    parts['ties'] = finish(join('ties', ties), lambda p, n, ao, e: [c * ao ** 1.3 for c in (0.62, 0.45, 0.3)], reach=0.004)

# ---------- knife, lying on its side: handle −x, blade +x, the edge −z; the flat side with its groove up ----------
def knife():
    L = 0.132; rings = []
    for j in range(61):
        x = L * j / 60; k = x / L; w = 0.0225 * (1 - 0.05 * k)
        top = 0.0112 - 0.011 * smooth(0.55, 1.0, k) ** 1.5; bot = top - w * (1 - smooth(0.7, 1.0, k) ** 2.2 * 0.97)  # the back drops to the point, the edge sweeps up
        t = 0.0036 * (1 - 0.45 * k) * (1 - 0.7 * smooth(0.9, 1, k)); up, dn = [], []
        for i in range(13):
            v = i / 12; z = lerp(top, bot, v)
            g = 0.00095 * (1 - smooth(0.05, 0.13, abs(v - 0.3))) * smooth(0.04, 0.1, k) * (1 - smooth(0.62, 0.74, k))  # йоос: the groove
            up.append((x, t * 0.42 * (1 - smooth(0.72, 1.0, v)) - g, z)); dn.append((x, -t * 0.58 * (1 - v ** 2.2), z))
        rings.append(up + dn[::-1][1:-1])
    b = loft('blade', rings); displace(b, lambda p, n: 0.00006 * fbm(p, (160, 300, 420), 7))
    def paint(p, n, ao, e):
        s = 0.5 + 0.5 * fbm(p, (90, 90, 500), 3); h = smooth(0.5, 0.85, 0.5 + 0.5 * fbm(p, (60, 60, 60), 15)); edge = smooth(-0.0065, -0.0095, p.z) if p.x < 0.1 else smooth(0.35, 0.7, e)
        c = [lerp(1.0, 0.72, h) * (0.85 + 0.3 * s)] * 3; c = [c[0] * 1.0, c[1] * 1.02, c[2] * 1.08]
        return [lerp(x, 2.9, max(0.85 * edge, 0.5 * smooth(0.1, 0.4, e))) * ao ** 1.3 for x in c]
    parts['blade'] = finish(b, paint, reach=0.008)
    rings = []
    for j in range(49):
        k = j / 48; x = -0.122 * k + 0.002
        a, c = lerp(0.0112, 0.0142, smooth(0.0, 0.55, k)) - 0.0018 * smooth(0.55, 0.85, k) + 0.0012 * smooth(0.85, 1, k), lerp(0.0076, 0.0098, smooth(0, 0.5, k)) - 0.0006 * smooth(0.6, 0.9, k)
        cap = (1 - (1 - min(1, (1 - k) / 0.09)) ** 2) ** 0.5 * (0.86 + 0.14 * min(1, k / 0.03)); a, c = a * cap + 0.0001, c * cap + 0.0001
        rings.append([(x, c * math.sin(t), -0.0008 + a * math.cos(t) * (1 + 0.12 * math.cos(t))) for t in [i / 28 * 2 * math.pi for i in range(28)]])  # egg-shaped across, the narrow side to the edge
    h = loft('handle', rings); displace(h, lambda p, n: 0.0002 * fbm(p, (110, 160, 160), 2))
    def paint(p, n, ao, e):
        burl = 0.5 + 0.5 * fbm((p.x + 0.01 * noise.noise(p * 130), p.y, p.z), (190, 260, 260), 4, 4); eye = smooth(0.68, 0.8, 0.5 + 0.5 * fbm(p, (330, 330, 330), 21, 2)); joint = smooth(-0.004, 0.001, p.x)
        c = [lerp(a, b, smooth(0.25, 0.75, burl)) for a, b in zip((0.5, 0.33, 0.22), (1.15, 0.86, 0.58))]; c = [lerp(x, y, 0.65 * eye) for x, y in zip(c, (0.4, 0.24, 0.15))]
        return [lerp(x, 0.12, joint) * ao ** 1.2 * (0.92 + 0.2 * smooth(0.05, 0.4, e)) for x in c]
    parts['handle'] = finish(h, paint, reach=0.01)

# ---------- its sheath: bull-tail hide shrunk over a wooden lining, sewn along the back; the mouth at −x ----------
def sheath():
    rings = []; LL = 0.205
    for j in range(57):
        k = j / 56; x = LL * k; a = lerp(0.0195, 0.0085, smooth(0.0, 1.0, k)) - 0.002 * (smooth(0.22, 0.34, k) - smooth(0.34, 0.6, k) * 0.4); c = lerp(0.0125, 0.0062, k); end = (1 - (1 - min(1, (1 - k) / 0.05)) ** 2) ** 0.5; a, c = a * end + 0.0001, c * end + 0.0001
        lip = 0.0012 * (1 - smooth(0.0, 0.03, k))
        rings.append([(x, (c + lip) * math.sin(t), (a + lip) * math.cos(t) + (0.0022 * max(0, math.cos(t)) ** 14)) for t in [i / 30 * 2 * math.pi for i in range(30)]])
    inner = []
    for j in range(3): inner.append([(0.0 + 0.02 * j, y * (0.8 - 0.1 * j), z * (0.84 - 0.1 * j)) for _, y, z in rings[0]])
    o = loft('sheath', inner[::-1] + rings)
    displace(o, lambda p, n: 0.00055 * fbm(p, (45, 120, 120), 5) + 0.00012 * fbm(p, (500, 500, 500), 2))
    def paint(p, n, ao, e):
        inside = p.x < 0.045 and math.hypot(p.y / 0.0125, p.z / 0.0195) < 0.9; g = 0.5 + 0.5 * fbm(p, (60, 110, 110), 8); w = smooth(0.02, 0.3, e) * 0.6 + 0.35 * smooth(0.55, 0.8, g)
        c = [lerp(a, b, w) for a, b in zip((0.42, 0.29, 0.2), (1.25, 0.9, 0.62))]
        return [x * ao ** 1.3 * (0.25 if inside else 1) for x in c]
    s = [o]
    for k in range(24):  # the stitches
        x = 0.008 + k * 0.0078; f = x / LL; z = lerp(0.0195, 0.0085, smooth(0, 1, f)) - 0.002 * (smooth(0.22, 0.34, f) - smooth(0.34, 0.6, f) * 0.4) + 0.0004
        s.append(loft('s', [[(x + 0.0022 * (t - 0.5) + 0.0005 * math.cos(b), 0.0048 * math.cos(math.pi * t), z - 0.0012 + 0.0033 * math.sin(math.pi * t) + 0.0005 * math.sin(b)) for b in [i / 5 * 2 * math.pi for i in range(5)]] for t in [i / 6 for i in range(7)]]))
    parts['sheath'] = finish(join('sheath', s), paint, reach=0.012)

# ---------- the horse head: x forward, y up, cut off flat at the neck's foot ----------
def horse():
    balls = []
    def limb(a, b, ra, rb, flat=0.62, n=14):
        for k in range(n + 1):
            t = k / n; balls.append((lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(ra, rb, t), flat))
    limb((-0.075, -0.13, 0), (-0.045, 0.0, 0), 0.047, 0.036, 0.66); limb((-0.045, 0.0, 0), (-0.012, 0.026, 0), 0.036, 0.029, 0.72)  # neck, poll
    limb((-0.012, 0.024, 0), (0.05, 0.0, 0), 0.0285, 0.0225, 0.78); limb((0.05, 0.0, 0), (0.106, -0.029, 0), 0.0225, 0.0175, 0.84); limb((0.106, -0.029, 0), (0.116, -0.036, 0), 0.0185, 0.017, 0.92)  # forehead, nose, muzzle
    limb((0.0, -0.006, 0), (0.035, -0.021, 0), 0.029, 0.021, 0.74); limb((0.05, -0.024, 0), (0.108, -0.045, 0), 0.0145, 0.0105, 0.9)  # cheek, lower jaw
    objs = []
    for x, y, z, r, f in balls:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=r, location=(x, y, z)); o = bpy.context.object; o.scale = (1, 1, f); bpy.ops.object.transform_apply(location=True, scale=True, rotation=False); objs.append(o)
    for s in (-1, 1):  # ears, pricked
        rings = []
        for k in range(9):
            t = k / 8; w = 0.0088 * math.sin(math.pi * (0.22 + 0.78 * t)) ** 0.8 + 0.0008; c = Vector((-0.018 + 0.007 * t, 0.040 + 0.046 * t, s * (0.013 + 0.004 * t)))
            rings.append([tuple(c + Vector((w * 0.62 * math.cos(a) - (0.0035 * max(0, math.cos(a)) if 1 else 0), 0, w * math.sin(a)))) for a in [i / 12 * 2 * math.pi for i in range(12)]])
        objs.append(loft('ear', rings))
    o = join('horse', objs)
    modifier(o, 'REMESH', mode='VOXEL', voxel_size=0.0019); modifier(o, 'SMOOTH', factor=0.6, iterations=7)
    crest = [(-0.012, 0.052), (-0.04, 0.043), (-0.066, 0.022), (-0.084, -0.012), (-0.1, -0.055), (-0.115, -0.11)]
    def along(x, y):  # distance from the crest line, and how far down it
        best = (9, 0); L = 0
        for a, b in zip(crest, crest[1:]):
            d = (b[0] - a[0], b[1] - a[1]); l = math.hypot(*d); t = max(0, min(1, ((x - a[0]) * d[0] + (y - a[1]) * d[1]) / l / l)); q = math.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t); best = min(best, (q, L + l * t)); L += l
        return best
    def cut(p):  # carved with a knife: eye, nostril, mouth, the mane's locks, a bridle
        v = 0; m = 0
        ex, ey = p.x - 0.022, p.y - 0.013; r = math.hypot(ex * 0.8 + ey * 0.35, (ey - ex * -0.3) * 1.5)
        v = max(v, 1 - smooth(0.0008, 0.0022, abs(r - 0.0062))); m -= 0.8 * (1 - smooth(0.001, 0.0046, r))
        r = math.hypot(p.x - 0.112, (p.y + 0.031) * 1.5); v = max(v, 1.2 * (1 - smooth(0.0015, 0.004, r)))
        yl = -0.0445 + 0.32 * (0.118 - p.x) ** 1 * 0.62
        if 0.078 < p.x: v = max(v, 1.1 * (1 - smooth(0.0004, 0.0018, abs(p.y - yl))) * smooth(0.078, 0.086, p.x))
        d, l = along(p.x, p.y)
        if d < 0.026 and p.x < -0.008: v = max(v, (1 - smooth(0.0006, 0.0021, abs(((l + d * 0.9) % 0.0125) - 0.006))) * smooth(0.027, 0.02, d)); m -= 0.5 * (1 - smooth(0.0, 0.026, d)); v = max(v, 0.9 * (1 - smooth(0.0003, 0.0014, abs(d - 0.0245))))
        for c, dx in (((0.066, -0.01), (0.93, -0.36)), ((0.074, -0.0135), (0.93, -0.36))):
            v = max(v, 0.75 * (1 - smooth(0.0003, 0.0013, abs((p.x - c[0]) * dx[0] + (p.y - c[1]) * dx[1]))))
        return v, m
    displace(o, lambda p, n: (-0.0021 * cut(p)[0] - 0.0016 * min(0, cut(p)[1])) * smooth(0.12, 0.45, abs(n.z)) + 0.0007 * fbm(p, (60, 60, 60), 3, 2))
    bm = bmesh.new(); bm.from_mesh(o.data); r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, -0.128, 0), plane_no=(0, 1, 0), clear_inner=True); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary]); bm.to_mesh(o.data); bm.free()
    modifier(o, 'DECIMATE', ratio=0.28)
    def paint(p, n, ao, e):
        v = cut(p)[0] * smooth(0.12, 0.45, abs(n.z)); g = 0.5 + 0.5 * fbm(p, (26, 60, 60), 6); w = smooth(0.03, 0.3, e)
        c = [lerp(a, b, 0.3 + 0.5 * g) for a, b in zip((0.26, 0.19, 0.14), (0.52, 0.4, 0.3))]
        return [lerp(lerp(x, k, 0.75 * min(1, v)), h, 0.45 * w) * ao ** 1.4 for x, k, h in zip(c, (0.08, 0.055, 0.04), (0.8, 0.64, 0.48))]
    parts['horse'] = finish(o, paint, reach=0.03, angle=50)

khomus(); case(); knife(); sheath(); horse()
export(OUT, parts)
if argv:
    I, W, Lh = ((.3, .3, .31), .85, .42), ((.52, .33, .15), 0, .5), ((.4, .25, .15), 0, .6)
    a = math.radians
    preview(argv[0], [(parts['khomus'], (-.13, .06, 0), (0, 0, 0), *I), (parts['tongue'], (-.13, .06, 0), (0, 0, 0), *I), (parts['khomus'], (-.075, .06, 0), (0, a(60), 0), *I), (parts['tongue'], (-.075, .06, 0), (0, a(60), 0), *I),
        (parts['case'], (-.02, .05, 0), (0, 0, 0), *W), (parts['ties'], (-.02, .05, 0), (0, 0, 0), *Lh), (parts['horse'], (.14, .05, 0), (0, 0, 0), *W),
        (parts['blade'], (-.06, -.055, 0), (a(90), 0, 0), *I), (parts['handle'], (-.06, -.055, 0), (a(90), 0, 0), *W), (parts['sheath'], (-.1, -.1, 0), (a(90), 0, 0), *Lh)], .3)
