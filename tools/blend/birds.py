# The birds seen near (src/nature/life/flock.js): the carrion crow (тураах), the black kite (элиэ), the wild duck (кус), the
# great spotted woodpecker (тиит тоҥсоҕойо), each
# in parts about its own joints: beak and flight towards +Z, left +X. Every quill is its own blade.
# Run: blender -b --factory-startup -P tools/blend/birds.py -- [preview.jpg]
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from kit import *

OUT = os.path.join(HERE, '../../src/models/blend/birds.bin')
parts = {}
reset()

# a tube along points [(p, rx, ry)], cut across its way; rx sideways (X), ry the other way
def limb(name, pts, n=12):
    rings = []
    for i, (p, rx, ry) in enumerate(pts):
        a, b = Vector(pts[max(0, i - 1)][0]), Vector(pts[min(len(pts) - 1, i + 1)][0]); t = (b - a).normalized()
        s = Vector((1, 0, 0)); u = t.cross(s).normalized()
        rings.append([tuple(Vector(p) + s * math.cos(k / n * math.tau) * rx + u * math.sin(k / n * math.tau) * ry) for k in range(n)])
    return loft(name, rings)
# one quill: from `at` along `d` (in the X–Z plane), L long, w wide, its ridge raised, the tip rounded or pointed; `lift`: its end bends up
def quill(at, d, L, w, lift=0, seg=5, point=.5, bend=0):
    V, F = [], []
    for i in range(seg + 1):
        t = i / seg; a = math.atan2(d[1], d[0]) + bend * t * t; k = w * (.62 + .38 * smooth(0, .4, t)) * (1 - point * smooth(.55, 1, t)) * (1 if i < seg else .35)
        x, z = at[0] + math.cos(a) * L * t, at[2] + math.sin(a) * L * t; px, pz = -math.sin(a), math.cos(a); y = at[1] + lift * t * t
        V += [(x + px * k, y - .10 * k, z + pz * k), (x, y + .10 * k, z), (x - px * k * .8, y - .16 * k, z - pz * k * .8)]
    for i in range(seg):
        for j in (0, 1): a = i * 3 + j; F.append((a, a + 1, a + 4, a + 3))
    return obj('q', V, F)
def mirrored(name, p):
    P = p['P'] * np.array([-1, 1, 1], np.float32); N = p['N'] * np.array([-1, 1, 1], np.float32); i = np.arange(len(P)).reshape(-1, 3)[:, ::-1].ravel()
    parts[name] = dict(P=P[i], N=N[i], C=p['C'][i], o=p['o'])
def mix3(a, b, t): return [lerp(x, y, t) for x, y in zip(a, b)]
def bar(p, f=1): return noise.noise(Vector((p.x * 60 * f, p.y * 60 * f, p.z * 60 * f)))

def bird(n, S):
    K = S['paint']
    def fin(name, o, reach=.03, angle=50, thin=False):  # thin: a sheet of quills, whose own shade is softened
        return finish(o, lambda p, nn, ao, e: [c * max(ao, .62 if thin else .25) ** .8 for c in K(name, p, nn)], reach=reach, angle=angle)
    o = limb('body', S['body'], 14); modifier(o, 'SUBSURF', levels=1); displace(o, lambda p, nn: S['fluff'] * fbm(p, (70, 55, 22), 3)); parts[n + '.body'] = fin('body', o, .05)
    if 'neck' in S: q = limb('neck', S['neck'], 14); modifier(q, 'SUBSURF', levels=1); parts[n + '.neck'] = fin('neck', q, .04)
    # the head: the skull, the bill, the eyes
    h = [limb('head', S['head'], 14)] + [limb('bill', b, 10) for b in S['bill']]
    ex, ey, ez, er = S['eye']
    for s in (-1, 1): h.append(limb('eye', [((s * (ex - er * .9), ey, ez - er * .2), er * .3, er * .3), ((s * ex, ey, ez), er, er), ((s * (ex + er * .55), ey, ez + er * .1), er * .25, er * .25)], 8))
    parts[n + '.head'] = fin('head', join('head', h), .02)
    # the tail: quills fanned under one another
    L, w, m, fan, fork = S['tail']; q = []
    for i in range(m):
        a = (i / (m - 1)) * 2 - 1; q.append(quill((a * w * 1.1, .002 - abs(a) * .004, 0), (a * fan, -1), L * (1 + fork * a * a), w, -.004 * abs(a), 4, .12))
    parts[n + '.tail'] = fin('tail', join('tail', q), .02, thin=True)
    # the wing folded along the side: the shoulder and its coverts, the quills laid over one another back to the tail
    q = [limb('w', S['fold'], 12)]; x0, y0, z0, FL, fw, fm = S['quills']
    for i in range(fm):
        t = i / (fm - 1); b = quill((0, 0, 0), (0, -1), FL * lerp(1, .58, t), fw, 0, 5, .55)
        for v in b.data.vertices: v.co = Vector((x0 + v.co.y * 1.0 + .0012 * (fm - i) - .010 * (v.co.z / FL) ** 2, y0 + v.co.x * .75 + t * fw * 2.1 - S['droop'] * (v.co.z / FL) ** 2, z0 + v.co.z))
        q.append(b)
    parts[n + '.foldL'] = fin('fold', join('fold', q), .025, thin=True); mirrored(n + '.foldR', parts[n + '.foldL'])
    # the open wing: the arm out along +X with its secondaries, the hand with its primaries spread like fingers
    A, H, ca, ch, np_, slot, tip = S['wing']; th = A * .06
    def cover(x1, c0, c1, y, r):  # the covert feathers: a cambered sheet, thick at the leading edge
        R = []
        for i in range(9):
            t = i / 8; x = x1 * t; c = lerp(c0, c1, t) * (1 if t < .9 else .82); up = [(x, y + r * (1 - .5 * t) * math.sin(min(1, .25 + k / 6) * math.pi * .62) * (1 - .75 * k / 6), .016 * (1 - .4 * t) - c * k / 6) for k in range(7)]
            R.append(up + [(x, q[1] - max(.0012, r * (1 - .4 * t) * (1 - k / 6) * 1.2), q[2]) for k, q in reversed(list(enumerate(up)))])
        return loft('c', R)
    q = [cover(A * 1.03, ca * .58, ca * .5, 0, th)]; m = S['sec']
    for i in range(m): t = i / (m - 1); q.append(quill((A * lerp(.03, .98, t), -.003 + .0008 * i, -ca * .22), (lerp(-.05, .12, t), -1), ca * lerp(.80, .78, t), A / m * .78, -.006, 4, .3))
    parts[n + '.armL'] = fin('arm', join('arm', q), .03, thin=True); mirrored(n + '.armR', parts[n + '.armL'])
    q = [cover(H * .56, ca * .50, ch * .22, 0, th * .7)]
    for k in range(np_):
        a = k / (np_ - 1); d = lerp(tip, math.pi / 2 - .10, a ** .85); r = 1 - .10 * (1 - a) ** 6 - S['taper'] * a ** 1.1  # 0: the leading primary
        q.append(quill((H * lerp(.40, .03, a), .004 - .0009 * k, lerp(.002, -ca * .16, a)), (math.cos(d), -math.sin(d)), H * .66 * r if k < 6 else lerp(H * .66 * r, ca * .82, (k - 5) / (np_ - 6)), H * slot, H * .07 * (1 - a), 6, .5, -.10 * (1 - a)))
    parts[n + '.handL'] = fin('hand', join('hand', q), .02, thin=True); mirrored(n + '.handR', parts[n + '.handL'])
    # the leg: feathered thigh, bare shank, three toes and the hind one
    hl, r = S['leg']; q = [limb('leg', [((0, .012, 0), r * 3.2, r * 3.6), ((0, -.22 * hl, .004), r * 2.7, r * 3), ((0, -.42 * hl, -.004), r * 1.2, r * 1.3), ((0, -.5 * hl, -.006), r, r), ((0, -.94 * hl, .002), r * .85, r * .9)], 8)]
    for a, k in S['toes']: d = Vector((math.sin(a), 0, math.cos(a))) * hl * k; q.append(limb('toe', [((0, -.94 * hl, .002), r * .9, r * .9), (tuple(d * .55 + Vector((0, -.985 * hl, 0))), r * S['web'], r * .7), (tuple(d + Vector((0, -hl, 0))), r * .3, r * .25)], 6))
    parts[n + '.leg'] = fin('leg', join('leg', q), .02)

# ---- the carrion crow: black with a blue-violet gloss, a deep bill
def crow(part, p, n):
    BL, GL = (.0165, .0135, .0105), (.024, .0205, .0175)
    if part == 'head' and p.z > .050: return (.012, .012, .013)
    if part == 'head' and abs(p.x) > .0245 and p.z > .018 and p.y > .009: return (.03, .02, .012)
    if part == 'leg' and p.y < -.062: return (.014, .014, .014)
    return [c * (.88 + .3 * bar(p, .8)) for c in mix3(BL, GL, smooth(.1, .8, n.y) * (.8 if part in ('body', 'head') else 1))]
bird('crow', dict(paint=crow, fluff=.0032,
    body=[((0, .012, -.165), .012, .008), ((0, .008, -.135), .030, .022), ((0, .002, -.09), .045, .040), ((0, -.004, -.035), .056, .056), ((0, -.004, .02), .060, .061), ((0, .004, .07), .054, .056), ((0, .019, .11), .043, .046), ((0, .036, .140), .035, .037), ((0, .046, .158), .028, .029)],
    head=[((0, -.012, -.034), .024, .024), ((0, .002, -.014), .030, .030), ((0, .008, .010), .0305, .0300), ((0, .008, .030), .0265, .0255), ((0, .004, .046), .0185, .0190), ((0, .001, .056), .0115, .0140)],
    bill=[[((0, .004, .048), .0100, .0085), ((0, .006, .066), .0082, .0080), ((0, .003, .086), .0060, .0068), ((0, -.003, .102), .0036, .0045), ((0, -.0105, .1125), .0010, .0012)], [((0, -.006, .046), .0085, .0050), ((0, -.0055, .070), .0062, .0042), ((0, -.0065, .090), .0040, .0030), ((0, -.0085, .103), .0010, .0010)]],
    eye=(.0262, .0125, .0245, .0043), tail=(.185, .0125, 10, .16, -.10),
    fold=[((.034, .034, .118), .008, .016), ((.052, .030, .080), .014, .034), ((.058, .020, .030), .013, .042), ((.054, .012, -.030), .011, .038), ((.040, .006, -.095), .007, .026), ((.028, .004, -.140), .003, .010)], quills=(.050, -.012, .010, .305, .0125, 8), droop=.004,
    wing=(.205, .315, .185, .15, 10, .052, .10), taper=.22, sec=10, leg=(.125, .0036), toes=((-.38, .36), (0, .44), (.38, .36), (math.pi, .28)), web=.9))

# ---- the black kite: rust-brown, a paler head and shoulder, dark fingers with a pale patch behind them, the tail notched
def kite(part, p, n):
    BR, PALE, DK = (.098, .058, .034), (.26, .175, .105), (.030, .021, .016)
    streak = .82 + .5 * bar(p, .7)
    if part == 'head':
        if p.z > .046: return (.03, .028, .026) if p.z > .056 else (.42, .30, .06)
        if abs(p.x) > .0225 and p.y > .008 and p.z > .016: return (.02, .015, .01)
        return [c * streak for c in mix3(BR, PALE, .75)]
    if part == 'leg': return (.45, .32, .06) if p.y < -.055 else [c * streak for c in mix3(BR, PALE, .25)]
    if part == 'tail': return [c * (1 - .28 * (math.sin(-p.z * 170) > .35)) for c in mix3(BR, DK, .2 * smooth(.16, .24, -p.z))]
    if part == 'hand':
        k = smooth(.13, .19, math.hypot(p.x, p.z)); pale = smooth(.02, .07, -p.z) * (1 - smooth(.12, .20, p.x)) * .55
        return [c * (1 - .18 * (math.sin(math.hypot(p.x, p.z) * 130) > .4)) for c in mix3(mix3(BR, PALE, pale), DK, k)]
    if part in ('arm', 'fold'):
        band = smooth(.055, .085, -p.z) * (1 - smooth(.10, .13, -p.z)) if part == 'arm' else .3
        return [c * streak for c in mix3(mix3(BR, PALE, .55 * band), DK, .55 * smooth(.13, .2, -p.z))]
    return [c * streak for c in mix3(BR, PALE, .35 * smooth(.2, -.7, n.y))]
bird('kite', dict(paint=kite, fluff=.004,
    body=[((0, .010, -.20), .012, .008), ((0, .006, -.16), .032, .024), ((0, 0, -.10), .050, .044), ((0, -.006, -.03), .064, .062), ((0, -.006, .035), .068, .066), ((0, .002, .09), .058, .058), ((0, .012, .13), .043, .044), ((0, .020, .16), .033, .034)],
    head=[((0, -.006, -.034), .028, .028), ((0, .001, -.012), .030, .029), ((0, .004, .012), .0285, .0275), ((0, .003, .032), .0230, .0225), ((0, .000, .046), .0140, .0150)],
    bill=[[((0, .002, .042), .0095, .0100), ((0, .003, .056), .0072, .0082), ((0, -.001, .068), .0045, .0060), ((0, -.0125, .0745), .0010, .0016)]],
    eye=(.0242, .0095, .0215, .0045), tail=(.285, .0165, 12, .30, .13),
    fold=[((.036, .032, .13), .008, .016), ((.058, .028, .085), .015, .036), ((.064, .018, .030), .014, .046), ((.058, .010, -.040), .012, .042), ((.042, .004, -.115), .008, .028), ((.030, .002, -.17), .003, .010)], quills=(.054, -.014, .010, .42, .014, 8), droop=.006,
    wing=(.33, .455, .215, .19, 10, .050, .16), taper=.30, sec=13, leg=(.115, .0045), toes=((-.5, .30), (0, .36), (.5, .30), (math.pi, .26)), web=.9))

# ---- the wild duck (a mallard hen, as the drakes are too in midsummer): buff and dark scales, a blue mirror on the wing
def duck(part, p, n):
    BU, DK, PALE = (.27, .175, .095), (.050, .033, .022), (.50, .39, .26)
    sc = smooth(-.15, .25, bar(p, .55))
    if part == 'head':
        if p.z > .055: return (.36, .20, .055) if abs(p.x) > .0055 or p.z > .102 else (.12, .08, .04)
        if abs(p.x) > .0248 and p.y > .008 and .010 < p.z < .026: return (.012, .01, .01)
        line = smooth(.0085, .0035, abs(p.y - .010)) * smooth(-.03, -.005, p.z + .03); crown = smooth(.020, .028, p.y)
        return mix3(mix3(BU, PALE, .35), DK, max(line * .8, crown * .85))
    if part == 'leg': return (.50, .20, .035)
    if part == 'arm' and .075 < -p.z < .118 and .05 < p.x < .19: return (.70, .68, .62) if -p.z < .081 or -p.z > .112 else (.035, .060, .22)
    if part in ('hand', 'arm'): return mix3(BU, DK, .45 + .35 * smooth(.04, .12, -p.z))
    if part in ('fold', 'tail'): return mix3(mix3(BU, PALE, .2), DK, .25 + .6 * sc)
    return mix3(mix3(BU, PALE, .55 * smooth(.1, -.8, n.y)), DK, .75 * sc * smooth(-.9, .2, n.y))
bird('duck', dict(paint=duck, fluff=.0035,
    body=[((0, .040, -.205), .014, .008), ((0, .030, -.17), .040, .024), ((0, .016, -.12), .064, .046), ((0, .004, -.05), .080, .066), ((0, .000, .03), .082, .070), ((0, .008, .095), .066, .060), ((0, .016, .135), .040, .040), ((0, .018, .155), .016, .018)],
    neck=[((0, -.014, -.020), .044, .040), ((0, .010, .012), .042, .044), ((0, .036, .036), .034, .036), ((0, .066, .050), .0275, .029), ((0, .102, .056), .0238, .0255)],
    head=[((0, -0.0360, -0.0048), 0.0276, 0.0300), ((0, -0.0120, -0.0048), 0.0294, 0.0330), ((0, 0.0072, -0.0144), 0.0294, 0.0324), ((0, 0.0156, 0.0120), 0.0294, 0.0282), ((0, 0.0096, 0.0360), 0.0228, 0.0222), ((0, 0.0000, 0.0552), 0.0150, 0.0156)],
    bill=[[((0, 0.0000, 0.0480), 0.0132, 0.0120), ((0, -0.0036, 0.0696), 0.0130, 0.0084), ((0, -0.0110, 0.0980), 0.0165, 0.0055), ((0, -0.0160, 0.1240), 0.0160, 0.0043), ((0, -0.0172, 0.1340), 0.0060, 0.0024)]],
    eye=(.0256, .0140, .0180, .0043), tail=(.085, .0125, 8, .42, -.12),
    fold=[((.050, .034, .115), .008, .016), ((.074, .034, .075), .014, .032), ((.080, .030, .015), .014, .040), ((.072, .032, -.055), .012, .036), ((.050, .036, -.125), .008, .022), ((.032, .040, -.165), .003, .008)], quills=(.062, .018, -.020, .185, .0125, 7), droop=-.012,
    wing=(.185, .27, .130, .10, 10, .046, .14), taper=.42, sec=10, leg=(.075, .0042), toes=((-.45, .62), (0, .70), (.45, .62), (math.pi, .2)), web=2.6))

# ---- the great spotted woodpecker (a cock): black and white, a red nape and vent, stiff pointed tail quills, a chisel bill
def woodpecker(part, p, n):
    BK, WH, RED = (.017, .017, .021), (.66, .62, .53), (.50, .022, .014)
    k = .88 + .3 * bar(p, 1.6)
    if part == 'head':
        if p.z > .0245: return (.045, .045, .05)
        if abs(p.x) > .0133 and p.y > .0028 and .0070 < p.z < .0152: return (.03, .008, .008)
        if p.y > .0095 or p.z < -.013 and p.y > 0: return [c * k for c in (RED if p.z < -.004 else BK)]
        if p.y < -.0035 and p.y > -.0085 and abs(p.x) > .006: return [c * k for c in BK]  # the stripe back from the bill
        return [c * k for c in WH]
    if part == 'leg': return (.12, .12, .115) if p.y < -.018 else [c * k for c in WH]
    if part == 'tail': return [c * k for c in (WH if abs(p.x) > .011 and math.sin(p.z * 420) > 0 else BK)]
    if part == 'fold':
        if p.y > .008 and -.012 < p.z < .034 and p.x > .017: return [c * k for c in WH]  # the white shoulder
        return [c * k for c in (WH if p.z < -.012 and math.sin(p.z * 560) > .35 else BK)]
    if part in ('arm', 'hand'): return [c * k for c in (WH if math.sin(p.z * 420) > .35 and p.z < -.018 else BK)]
    if p.z < -.030 and n.y < .1: return [c * k for c in RED]
    return [c * k for c in mix3(WH, BK, smooth(.05, .45, n.y))]
bird('woodpecker', dict(paint=woodpecker, fluff=.0014,
    body=[((0, .006, -.074), .006, .005), ((0, .003, -.060), .015, .012), ((0, 0, -.040), .022, .021), ((0, -.002, -.014), .027, .027), ((0, -.002, .012), .028, .028), ((0, .002, .036), .025, .026), ((0, .007, .055), .020, .021), ((0, .012, .068), .0165, .017), ((0, .015, .077), .013, .0135)],
    head=[((0, -.006, -.020), .0125, .0125), ((0, .000, -.010), .0155, .0155), ((0, .003, .004), .0158, .0155), ((0, .003, .014), .0135, .0130), ((0, .0015, .021), .0095, .0095), ((0, .000, .0265), .0058, .0062)],
    bill=[[((0, .0012, .022), .0048, .0044), ((0, .0012, .034), .0036, .0034), ((0, .0004, .046), .0022, .0022), ((0, -.0002, .0535), .0006, .0010)], [((0, -.0026, .022), .0042, .0026), ((0, -.0020, .036), .0028, .0020), ((0, -.0010, .049), .0008, .0008)]],
    eye=(.0146, .0060, .0112, .0029), tail=(.092, .0066, 8, .12, -.30),
    fold=[((.016, .017, .056), .004, .008), ((.025, .015, .038), .007, .017), ((.028, .010, .014), .0065, .021), ((.026, .006, -.014), .0055, .019), ((.020, .003, -.044), .0035, .013), ((.014, .002, -.064), .0015, .005)], quills=(.024, -.004, .004, .108, .0064, 8), droop=.002,
    wing=(.092, .135, .088, .072, 10, .058, .20), taper=.26, sec=9, leg=(.046, .0021), toes=((-.35, .42), (.35, .46), (math.pi - .4, .34), (math.pi + .3, .40)), web=.9))

export(OUT, parts)
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if args:
    I = ((1, 1, 1), 0, .6); it = []
    J = dict(crow=((0, .050, .160), (0, .012, -.135), (.040, .040, .085), .205), kite=((0, .022, .165), (0, .008, -.165), (.046, .034, .09), .33), duck=((0, .118, .160), (0, .034, -.175), (.055, .034, .085), .185), woodpecker=((0, .020, .078), (0, .006, -.062), (.020, .017, .044), .092))
    if 'one' in args: J = {args[-1]: J[args[-1]]}
    for k, (n, (hd, tl, sh, A)) in enumerate(J.items()):
        q = lambda s: parts[f'{n}.{s}']; X = (k - 1) * 1.25 if len(J) > 1 else 0
        for z, op in ((.0, 0), (-.0, 1)):
            O = Vector((X, (.32 if op else -.12) * (1 if len(J) > 1 else .45), 0)); put = lambda s, d, r=(0, 0, 0): it.append((q(s), tuple(O + Vector(d)), r, *I))
            put('body', (0, 0, 0)); put('head', hd); put('tail', tl)
            if op: put('armL', sh); put('handL', (sh[0] + A, sh[1], sh[2])); put('armR', (-sh[0], sh[1], sh[2])); put('handR', (-sh[0] - A, sh[1], sh[2]))
            else: put('foldL', (0, 0, 0)); put('foldR', (0, 0, 0)); put('leg', (.03, -.03, 0) if len(J) > 1 else (.012, -.018, 0)); put('leg', (-.03, -.03, 0) if len(J) > 1 else (-.012, -.018, 0))
    preview(args[0], it, 2.2 if len(J) > 1 else .42, cam=(.75, .62, .55), res=(1800, 1100))
