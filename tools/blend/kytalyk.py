# The white crane (кыталык, Siberian crane) of src/nature/life/kytalyk.js, 1.4 m tall, in parts that turn about their own
# origins (its joints): beak and flight towards +Z. Run: blender -b --factory-startup -P tools/blend/kytalyk.py -- [preview.jpg]
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from kit import *

OUT = os.path.join(HERE, '../../src/models/blend/kytalyk.bin')
parts = {}
reset()
WHITE, DARK = (0.86, 0.85, 0.82), (0.022, 0.022, 0.026)
RED, PINK = (0.42, 0.045, 0.03), (0.50, 0.17, 0.14)

# a tube along points [(p, rx, ry)], cut across its way; rx sideways (X), ry the other way
def limb(name, pts, n=14):
    rings = []
    for i, (p, rx, ry) in enumerate(pts):
        a, b = Vector(pts[max(0, i - 1)][0]), Vector(pts[min(len(pts) - 1, i + 1)][0]); t = (b - a).normalized()
        s = Vector((1, 0, 0)); u = t.cross(s).normalized()
        rings.append([tuple(Vector(p) + s * math.cos(k / n * math.tau) * rx + u * math.sin(k / n * math.tau) * ry) for k in range(n)])
    return loft(name, rings)
def shade(c, ao, k=1): return [x * ao ** 0.8 * k for x in c]

# body: origin over the hips; breast forward and up, the tail behind
o = limb('body', [((0, .012, -.36), .012, .006), ((0, .015, -.30), .045, .018), ((0, .005, -.22), .075, .045), ((0, -.012, -.12), .100, .082), ((0, -.018, 0), .112, .104), ((0, -.004, .11), .106, .106),
    ((0, .028, .20), .084, .090), ((0, .065, .265), .056, .062), ((0, .098, .305), .036, .040), ((0, .115, .325), .026, .028)], 20)
displace(o, lambda p, n: 0.004 * fbm(p, (40, 30, 12), 3))
parts['body'] = finish(o, lambda p, n, ao, e: shade(WHITE, ao, 1 - .10 * smooth(-.02, -.1, p.y)), reach=.1)

# the wing folded on the side, the long inner feathers drooping over the tail (left, x > 0; `foldR` its mirror)
def mirrored(name, p):
    P = p['P'] * np.array([-1, 1, 1], np.float32); N = p['N'] * np.array([-1, 1, 1], np.float32); i = np.arange(len(P)).reshape(-1, 3)[:, ::-1].ravel()
    parts[name] = dict(P=P[i], N=N[i], C=p['C'][i], o=p['o'])
f = [limb('w', [((.070, .055, .20), .012, .030), ((.098, .050, .13), .024, .070), ((.108, .036, 0), .022, .088), ((.096, .020, -.14), .020, .078), ((.074, .002, -.27), .015, .055), ((.056, -.03, -.36), .010, .034), ((.045, -.07, -.43), .003, .010)], 12)]
for k in range(5):  # the plume
    y = .035 - k * .016
    f.append(limb('p', [((.075 - k * .004, y, -.16), .006, .016), ((.066, y - .004, -.30), .006, .018), ((.052 - k * .003, y - .05 - k * .008, -.42 - k * .010), .004, .013), ((.040, y - .11 - k * .012, -.475 - k * .012), .001, .003)], 6))
parts['foldL'] = finish(join('foldL', f), lambda p, n, ao, e: shade([lerp(a, b, smooth(-.045, -.075, p.y) * smooth(-.36, -.42, p.z)) for a, b in zip(WHITE, DARK)], ao, .97 + .06 * noise.noise(Vector((p.x * 30, p.y * 60, p.z * 14)))), reach=.05)
mirrored('foldR', parts['foldL'])

# neck: two halves and the head, each up along +Y from its joint
o = limb('neck1', [((0, -.03, 0), .030, .034), ((0, .03, 0), .029, .032), ((0, .12, 0), .023, .025), ((0, .21, 0), .019, .021), ((0, .262, 0), .018, .019)])
parts['neck1'] = finish(o, lambda p, n, ao, e: shade(WHITE, ao), reach=.04)
o = limb('neck2', [((0, -.012, 0), .0175, .019), ((0, .08, 0), .017, .018), ((0, .17, 0), .0165, .0175), ((0, .235, 0), .018, .019), ((0, .252, .004), .017, .018)])
parts['neck2'] = finish(o, lambda p, n, ao, e: shade(WHITE, ao), reach=.04)
# head: skull forward along +Z, the bare red face, the long bill
o = limb('head', [((0, .004, -.030), .008, .009), ((0, .008, -.018), .020, .021), ((0, .012, .006), .0245, .0255), ((0, .011, .030), .022, .022), ((0, .006, .052), .0145, .0155), ((0, .003, .068), .0095, .0115), ((0, -.002, .11), .0065, .0085),
    ((0, -.008, .17), .0045, .006), ((0, -.014, .222), .0015, .002)], 16)
eye = [limb('e', [((s * .0185, .015, .024), .001, .001), ((s * .0205, .015, .026), .0045, .0045), ((s * .0225, .015, .028), .001, .001)], 8) for s in (-1, 1)]
def paint(p, n, ao, e):
    if abs(p.x) > .0165 and .009 < p.y < .021 and .019 < p.z < .032: return (.55, .42, .10) if abs(p.x) < .0205 else (.01, .01, .01)
    red = smooth(.004, .018, p.z + .25 * p.y); bill = smooth(.050, .064, p.z)
    return shade([lerp(lerp(a, b, red), c, bill) for a, b, c in zip(WHITE, RED, (.30, .10, .07))], ao)
parts['head'] = finish(join('head', [o] + eye), paint, reach=.02)

# the open wing: an arm and a hand, each out along +X from its joint, the feathers behind (−Z); a cambered sheet with fingers
def wing(name, span, chord, thick, fingers, dark):
    objs = []; n, m = 14, 10
    def sheet(x0, x1, c0, c1, z0, z1, y, bow, seg):
        rings = []
        for i in range(seg + 1):
            t = i / seg; x = lerp(x0, x1, t); c = lerp(c0, c1, t) * (1 if t < .86 else math.sqrt(max(.02, 1 - ((t - .86) / .15) ** 2))); z = lerp(z0, z1, t); yy = y + bow * math.sin(t * math.pi * .5)
            up = [(x, yy + thick(t) * (.35 + .65 * math.sin(min(1, k / m * 2.6) * math.pi / 2)) * (1 - .8 * k / m) - .06 * c * (k / m) ** 2, z + .02 - c * k / m) for k in range(m + 1)]
            dn = [(x, p[1] - max(.0016, thick(t) * (1 - k / m) * 1.1), p[2]) for k, p in enumerate(up)]
            rings.append(up + dn[::-1])
        return loft('s', rings)
    objs.append(sheet(0, span, chord[0], chord[1], 0, chord[2], 0, .012, n))
    for k in range(fingers):  # the slotted primaries
        a = k / max(1, fingers - 1); L = lerp(.44, .30, a); an = lerp(-.10, -1.15, a); x, z = span * lerp(.92, .30, a), lerp(-.015, -.13, a)
        rings = []
        for i in range(9):
            t = i / 8; w = .021 * (1 - .55 * t ** 3) * (1 if t < .9 else .5); X, Z = x + math.cos(an) * L * t, z + math.sin(an) * L * t; px, pz = -math.sin(an), math.cos(an); yy = .004 * k + .05 * t * t * (1 - a * .6)
            rings.append([(X + px * w, yy, Z + pz * w), (X, yy + .003, Z), (X - px * w, yy - .001, Z - pz * w), (X, yy - .002, Z)])
        objs.append(loft('f', rings))
    q = finish(join(name, objs), lambda p, n, ao, e: shade([lerp(a, b, dark(p)) for a, b in zip(WHITE, DARK)], max(ao, .55), .95 + .07 * math.sin(p.x * 120)), reach=.05, angle=60)
    parts[name + 'L'] = q; mirrored(name + 'R', q)
wing('arm', .50, (.27, .27, .01), lambda t: lerp(.030, .018, t), 0, lambda p: 0)
wing('hand', .30, (.27, .17, -.01), lambda t: lerp(.018, .008, t), 9, lambda p: smooth(.06, .16, p.x - .35 * p.z - .02))

# legs: thigh with its feathers down to the ankle joint, then the long bare shin and the toes; down along −Y
parts['thigh'] = finish(limb('thigh', [((0, .03, 0), .034, .040), ((0, -.04, 0), .036, .044), ((0, -.12, 0), .022, .026), ((0, -.17, 0), .0095, .011), ((0, -.24, 0), .0068, .0075), ((0, -.335, 0), .0075, .0085), ((0, -.352, 0), .0095, .0105)], 12),
    lambda p, n, ao, e: shade([lerp(a, b, smooth(-.15, -.185, p.y)) for a, b in zip(WHITE, PINK)], ao), reach=.05)
s = [limb('shin', [((0, .01, 0), .0095, .0105), ((0, -.02, 0), .0070, .0080), ((0, -.16, 0), .0058, .0068), ((0, -.31, 0), .0066, .0078), ((0, -.345, 0), .0075, .0085)], 10)]
for a, L in ((-.5, .085), (0, .10), (.5, .085), (math.pi, .03)):
    d = Vector((math.sin(a), 0, math.cos(a))); s.append(limb('toe', [((0, -.340, 0), .006, .006), (tuple(d * L * .5 + Vector((0, -.352, 0))), .0052, .0052), (tuple(d * L + Vector((0, -.360, 0))), .0018, .0018)], 6))
parts['shin'] = finish(join('shin', s), lambda p, n, ao, e: shade(PINK, ao, .9 + .2 * noise.noise(Vector((p.x * 90, p.y * 60, p.z * 90)))), reach=.03)

export(OUT, parts)
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if args:
    I = ((1, 1, 1), 0, .7); q = parts
    preview(args[0], [(q['body'], (0, .75, 0), (0, 0, 0), *I), (q['foldL'], (0, .75, 0), (0, 0, 0), *I), (q['neck1'], (0, .85, .30), (.5, 0, 0), *I), (q['neck2'], (0, 1.07, .43), (-.35, 0, 0), *I), (q['head'], (0, 1.31, .345), (.1, 0, 0), *I),
        (q['thigh'], (.05, .72, .0), (.12, 0, 0), *I), (q['shin'], (.05, .37, -.04), (-.1, 0, 0), *I), (q['armL'], (0, .3, -1.0), (0, math.pi / 2 + .3, 0), *I), (q['handL'], (0, 1.0, -1.0), (0, math.pi / 2 + .3, 0), *I)], 1.5, cam=(1, .25, .35), res=(1500, 1000))
