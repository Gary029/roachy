# blender -b -P cockroach.py -- OUT_GLB RENDER_PNG
# A true-to-life American cockroach: 4 cm body, long feelers, six jointed legs. Built from
# measured proportions in centimetres, in light amber browns because dark colours vanish on the glasses; colour, bumps and shine are painted per part with numpy.
import bpy, sys, os, math, time
import numpy as np
from mathutils import Vector
T0 = time.time()
out_glb, png = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; rng = np.random.default_rng(7)
RES = 2048
base = np.zeros((RES, RES, 3), np.float32); rough = np.full((RES, RES), .35, np.float32); height = np.zeros((RES, RES), np.float32)
hexc = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)
mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[..., None]
sstep = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise(h, w, fy, fx):
    g = rng.random((fy + 2, fx + 2)).astype(np.float32); y = np.linspace(0, fy, h); x = np.linspace(0, fx, w)
    yi = y.astype(int); xi = x.astype(int); ty = sstep(0, 1, y - yi)[:, None]; tx = sstep(0, 1, x - xi)[None]
    a, b, c, d = g[yi][:, xi], g[yi][:, xi + 1], g[yi + 1][:, xi], g[yi + 1][:, xi + 1]
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty
# atlas areas: x, y, w, h
AREA = dict(wing0=(0, 0, 640, 1400), wing1=(640, 0, 640, 1400), abdomen=(1280, 0, 768, 1024), pronotum=(1280, 1024, 768, 640), leg=(0, 1400, 1280, 260), head=(0, 1660, 640, 388), feeler=(640, 1660, 640, 200), eye=(640, 1860, 200, 188), pale=(840, 1860, 200, 188))
def area(n):
    x, y, w, h = AREA[n]; v, u = np.mgrid[0:h, 0:w].astype(np.float32); return u / (w - 1), v / (h - 1), h, w
def put(n, col, r, ht):
    x, y, w, h = AREA[n]; base[y:y + h, x:x + w] = np.clip(col, 0, 1); rough[y:y + h, x:x + w] = r; height[y:y + h, x:x + w] = ht
def uvof(n, u, v):
    x, y, w, h = AREA[n]; return ((x + 3 + u * (w - 6)) / RES, (y + 3 + v * (h - 6)) / RES)

DARK, MID, WARM, AMBER, TAN = map(hexc, ('#5c240e', '#893d18', '#a85423', '#d08d42', '#f0c88c'))
# forewings: u = 0 inner edge .. 1 outer edge, v = 0 root .. 1 tip
for n in ('wing0', 'wing1'):
    u, v, h, w = area(n)
    c = mix(np.broadcast_to(MID, (h, w, 3)), WARM, .35 + .45 * sstep(.05, .7, v) + .12 * noise(h, w, 6, 4))
    c = mix(c, DARK, .45 * (1 - sstep(0, .16, v)))
    c = mix(c, AMBER, .9 * sstep(.74, .95, u) * (1 - .4 * v))                # paler leading edge
    c = mix(c, AMBER, .30 * sstep(.6, 1, v))
    ht = np.zeros((h, w), np.float32)
    for k in np.linspace(.02, .95, 8):                                      # a few soft veins fan out from the root
        line = .52 + (k - .52) * np.clip(.18 + 1.35 * v ** .62, 0, 1.25)
        wv = np.exp(-((u - line) / .011) ** 2) * sstep(.06, .3, v) * (1 - .6 * sstep(.6, 1, v)); ht += wv * .55; c = mix(c, DARK, wv * .20)
    fold = np.abs(u - (.04 + .60 * np.sqrt(np.clip(v / .5, 0, 1)))); g = np.exp(-(fold / .012) ** 2) * (v < .5); ht -= g * 1.4; c = mix(c, DARK, g * .55)
    rim = 1 - sstep(0, .035, u)                                              # light lip on the inner edge, so the overlap reads
    if n == 'wing0': c = mix(c, AMBER, rim * .8)
    else: c = mix(c, DARK, .55 * (1 - sstep(.10, .42, u)))                   # the wing underneath sits in shade
    put(n, c, .16 + .05 * noise(h, w, 30, 12), ht)
# abdomen and chest: u around (0.25 = belly side, 0.75 = back), v head .. tail
u, v, h, w = area('abdomen'); belly = .5 + .5 * np.sin(u * 2 * np.pi)
seg = (v - .24) / .76 * 8.5; f = np.where(v > .24, seg % 1, .5)
c = mix(np.broadcast_to(MID, (h, w, 3)), WARM, .75 * belly * noise(h, w, 9, 9) + .25)
edge = np.exp(-((f - .94) / .07) ** 2) * (v > .24); c = mix(c, DARK, edge * .8); c = mix(c, AMBER, np.exp(-((f - .80) / .06) ** 2) * (v > .24) * .55)
c = mix(c, TAN, .30 * belly * np.exp(-(np.abs(u - .25) / .10) ** 2)); c = mix(c, DARK, .5 * sstep(.86, 1, v))
put('abdomen', c, .26 + .1 * noise(h, w, 40, 40), sstep(0, .85, f) * 1.3 - edge * 1.6 + .15 * noise(h, w, 160, 160))
# shield behind the head: pale margin with two dark merged blotches
u, v, h, w = area('pronotum'); x = (u - .5) * 2; y = (v - .5) * 2; r = np.sqrt(x * x + y * y)
wob = .07 * (noise(h, w, 9, 9) - .5)
blob = np.minimum(np.hypot((np.abs(x) - .30) / .43, (y - .06) / .60), np.hypot(x / .20, (y + .02) / .50)) + wob * 2
c = mix(np.broadcast_to(TAN, (h, w, 3)), AMBER, .7 * noise(h, w, 7, 7)); c = mix(c, MID, 1 - sstep(.88, 1.12, blob)); c = mix(c, DARK, (1 - sstep(.62, 1.0, blob)) * .85)
c = mix(c, WARM, .75 * sstep(.93, 1.0, r)); mid = np.exp(-(x / .012) ** 2) * (r < .8); c = mix(c, DARK, mid * .4)
put('pronotum', c, .2 + .08 * noise(h, w, 30, 30), .15 * noise(h, w, 90, 90) - mid * .8 + .5 * noise(h, w, 12, 12))
# legs: v along limb root .. claw
u, v, h, w = area('leg'); c = mix(np.broadcast_to(WARM, (h, w, 3)), AMBER, .55 * noise(h, w, 4, 40)); c = mix(c, DARK, .55 * np.exp(-((u % .5 - .02) / .02) ** 2) + .25 * noise(h, w, 20, 160))
put('leg', c, .3, .3 * noise(h, w, 30, 260))
u, v, h, w = area('head'); c = mix(np.broadcast_to(MID, (h, w, 3)), DARK, .8 * noise(h, w, 6, 6)); c = mix(c, WARM, sstep(.6, .9, v)); put('head', c, .24, .3 * noise(h, w, 50, 80))
u, v, h, w = area('feeler'); ring = np.exp(-(((u * 90) % 1 - .5) / .16) ** 2); c = mix(np.broadcast_to(WARM, (h, w, 3)), AMBER, u * .8); c = mix(c, DARK, ring * .55 * (1 - .5 * u)); put('feeler', c, .5, -ring * .8)
put('eye', np.broadcast_to(hexc('#54301f'), (188, 200, 3)), .12, .4 * (np.sin(np.mgrid[0:188, 0:200][0] * 1.2) * np.sin(np.mgrid[0:188, 0:200][1] * 1.2)))
put('pale', np.broadcast_to(TAN, (188, 200, 3)), .4, 0 * noise(188, 200, 3, 3))

def image(name, rgb, data):
    im = bpy.data.images.new(name, RES, RES); a = np.ones((RES, RES, 4), np.float32); a[..., :3] = rgb
    if data: im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(a.ravel()); im.update(); im.pack(); return im
gy, gx = np.gradient(height); k = 1.5; nz = 1 / np.sqrt(1 + (gx * k) ** 2 + (gy * k) ** 2)
I0 = image('CockroachColour', base, False); I1 = image('CockroachNormal', np.stack([-gx * k * nz, -gy * k * nz, nz], -1) * .5 + .5, True)
I2 = image('CockroachRough', np.stack([np.ones_like(rough), rough, np.zeros_like(rough)], -1), True)
M = bpy.data.materials.new('Cockroach'); M.use_nodes = True; nt = M.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
def tex(im): t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; return t.outputs[0]
ct = tex(I0); nt.links.new(ct, b.inputs['Base Color']); nt.links.new(ct, b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = .18; nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tex(I1), nm.inputs['Color']); nt.links.new(nm.outputs[0], b.inputs['Normal'])
H = bpy.data.materials.new('Hindwing'); H.use_nodes = True; hb = next(n for n in H.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); H.surface_render_method = 'BLENDED'
hb.inputs['Base Color'].default_value = (.95, .66, .33, 1); hb.inputs['Alpha'].default_value = .42; hb.inputs['Roughness'].default_value = .15; hb.inputs['Emission Color'].default_value = (.95, .66, .33, 1); hb.inputs['Emission Strength'].default_value = .25
sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(tex(I2), sp.inputs[0]); nt.links.new(sp.outputs[1], b.inputs['Roughness'])

ROOT = bpy.data.objects.new('Cockroach', None); S.collection.objects.link(ROOT)
def pivot(name, loc, parent=ROOT):
    e = bpy.data.objects.new(name, None); S.collection.objects.link(e); e.parent = parent; e.location = loc; return e
class Part:                                                                 # collects geometry for one moving piece
    def __init__(s, name, parent, origin=(0, 0, 0)): s.name, s.parent, s.o, s.v, s.f, s.uv = name, parent, np.array(origin, float), [], [], []
    def grid(s, P, a, flip=False, U=None, V=None):
        n, m = P.shape[:2]; k = len(s.v); s.v += [tuple(p - s.o) for p in P.reshape(-1, 3)]
        uu = np.linspace(0, 1, m) if U is None else U; vv = np.linspace(0, 1, n) if V is None else V
        for i in range(n - 1):
            for j in range(m - 1):
                q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
                if flip: q.reverse()
                s.f.append([k + x * m + y for x, y in q]); s.uv.append([uvof(a, *((uu[x, y], vv[x, y]) if U is not None else (uu[y], vv[x]))) for x, y in q])
    def tube(s, pts, rad, a, sides=8, flat=1.0, per=3, along='u'):
        P = [Vector(p) for p in pts]; E = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]; C, R = [], []
        for i in range(1, len(E) - 2):
            for q in range(per):
                t = q / per; A, B, c, d = E[i - 1:i + 3]
                C.append(.5 * (2 * B + (c - A) * t + (2 * A - 5 * B + 4 * c - d) * t * t + (3 * B - A - 3 * c + d) * t ** 3)); R.append(rad[i - 1] + (rad[i] - rad[i - 1]) * t)
        C.append(P[-1]); R.append(rad[-1]); n = len(C); G = np.zeros((n + 1, sides + 1, 3)); up = Vector((0, 0, 1))
        for i in range(n):
            d = (C[min(i + 1, n - 1)] - C[max(i - 1, 0)]).normalized(); x = d.cross(up); x = x.normalized() if x.length > 1e-4 else Vector((1, 0, 0)); y = x.cross(d)
            for j in range(sides + 1):
                q = 2 * math.pi * j / sides; G[i, j] = C[i] + (x * math.cos(q) * flat + y * math.sin(q)) * R[i]
        G[n] = np.array(C[-1]); s.grid(G, a, True, *( (np.repeat(np.linspace(0, 1, n + 1)[:, None], sides + 1, 1), np.repeat(np.linspace(0, 1, sides + 1)[None], n + 1, 0)) if along == 'u' else (None, None)))
    def blob(s, c, r, a, rings=10, sides=14, tilt=0):
        t = np.linspace(0, np.pi, rings)[:, None]; q = np.linspace(0, 2 * np.pi, sides + 1)[None]
        X = np.sin(t) * np.cos(q) * r[0]; Y = np.sin(t) * np.sin(q) * r[1]; Z = np.cos(t) * r[2] * np.ones_like(q); ct, st = math.cos(tilt), math.sin(tilt)
        s.grid(np.stack([X + c[0], Y * ct - Z * st + c[1], Y * st + Z * ct + c[2]], -1), a)
    def done(s, M=M):
        me = bpy.data.meshes.new(s.name); me.from_pydata(s.v, [], s.f); uv = me.uv_layers.new(name='UVMap'); uv.data.foreach_set('uv', np.array([c for f in s.uv for c in f], np.float32).ravel())
        me.materials.append(M); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.validate(); o = bpy.data.objects.new(s.name, me); S.collection.objects.link(o); o.parent = s.parent; return o

body = Part('Body_mesh', ROOT)
# chest and abdomen, flat and wide, nine rings
n, m = 58, 29; v = np.linspace(0, 1, n)[:, None]; q = np.linspace(0, 1, m)[None]; ang = -q * 2 * np.pi
Y = -1.35 + 3.05 * v; half = .56 * np.clip(1 - ((v - .47) / .56) ** 4, .0, 1) ** .5; half = np.maximum(half, .02)
seg = np.where(v > .24, ((v - .24) / .76 * 8.5) % 1, .5); half = half * (1 + .035 * sstep(0, .8, seg) - .03 * (seg > .92)); th = np.where(np.sin(ang) < 0, .17, .06) * np.clip(half / .5, 0, 1)
body.grid(np.stack([np.cos(ang) * half, Y * np.ones_like(q), .27 - .04 * v + np.sin(ang) * th], -1), 'abdomen', False, np.repeat(q, n, 0), np.repeat(v, m, 1))
# two forewings on hinges, the left one lying over the right one, with a small V between the tips
for side, name, L, lift in ((1, 'wing1', 'R', 0), (-1, 'wing0', 'L', .045)):
    n, m = 40, 15; v = 1 - (1 - np.linspace(0, 1, n)[:, None]) ** 1.7; u = np.linspace(0, 1, m)[None]
    outer = .54 + .20 * sstep(0, .35, v) - .08 * sstep(.5, 1, v); tip = np.clip(1 - ((v - .55) / .45).clip(0) ** 2.2, 0, 1) ** .5
    inner = -.10 - .12 * sstep(.05, .5, v); X = (inner + (outer - inner) * u) * tip + .10 * sstep(.45, 1, v); y = -1.02 + 3.12 * v + .10 * (u - .5) ** 2 * (1 - v)
    z = (.515 - .12 * v) - .20 * np.clip(np.abs(X) / .76, 0, 2) ** 2.4 - .04 * (1 - tip) + lift * (1 - .6 * u) - .02 * (X < 0) * (side > 0) + .02 * np.exp(-((u - .1) / .12) ** 2)
    G = np.stack([side * X, y * np.ones_like(X), z * np.ones_like(X)], -1); hinge = (side * .30, -1.0, .48)
    p = Part('Wing_%s_mesh' % L, pivot('Wing_' + L, hinge), hinge); U, V = np.repeat(u, n, 0), np.repeat(v, m, 1); p.grid(G, name, side > 0, U, V)
    E = G[[*range(n)], -1]; p.grid(np.stack([E, E + [0, 0, -.035], E + [-side * .05, 0, -.045]], 1), name, side > 0, np.full((n, 3), .97), np.repeat(v, 3, 1)); p.done()
    # thin hindwing folded flat underneath: turn it out and stretch it sideways to open the fan
    n, m = 14, 7; v = np.linspace(0, 1, n)[:, None]; u = np.linspace(0, 1, m)[None]; w = .46 * np.sin(np.pi * np.clip(.12 + .86 * v, 0, 1)) ** .6
    X = .04 + w * u; y = -.85 + 2.55 * v * (1 - .10 * u); z = .405 - .085 * v - .05 * u ** 2 + .008 * np.cos(u * 6 * np.pi); hinge = (side * .16, -.85, .405)
    p = Part('Hind_%s_mesh' % L, pivot('Hind_' + L, hinge), hinge); p.grid(np.stack([side * X, y, z * np.ones_like(X)], -1), 'pale', side > 0); p.done(H)
# shield
n, m = 12, 41; r = np.linspace(0, 1, n)[:, None]; q = np.linspace(0, 2 * np.pi, m)[None]; sx, sy = np.cos(q) * r, np.sin(q) * r
wide = .66 * (1 + .05 * sy); X = sx * wide; y = -1.36 + sy * .47 - .04 * (sx ** 2) * (sy > 0); z = .43 + .16 * (1 - r ** 2.6) - .07 * r ** 6
body.grid(np.stack([X, y, z * np.ones_like(X)], -1), 'pronotum', False, .5 + sx * .5, .5 + sy * .5)
rr = np.array([1, 1.012, 1.0, .9])[:, None]; zz = np.array([.36, .345, .325, .35])[:, None]; sx, sy = np.cos(q), np.sin(q)
body.grid(np.stack([sx * .66 * (1 + .05 * sy) * rr, -1.36 + sy * .47 * rr - .04 * sx ** 2 * (sy > 0), zz * np.ones_like(sx)], -1), 'pronotum', False, .5 + sx * .485 * np.ones_like(rr), .5 + sy * .485 * np.ones_like(rr))
# head tucked under the shield, with big eyes, pale spots, palps
body.blob((0, -1.72, .27), (.25, .15, .27), 'head', tilt=.45)
for s in (-1, 1):
    body.blob((s * .185, -1.75, .31), (.075, .09, .14), 'eye', tilt=.45); body.blob((s * .115, -1.875, .37), (.028, .028, .028), 'pale', 6, 8)
    body.tube([(s * .09, -1.74, .08), (s * .17, -1.90, .02), (s * .15, -1.99, .08), (s * .13, -2.03, .02)], [.03, .024, .024, .028], 'leg', 6)
    body.tube([(s * .04, -1.75, .05), (s * .07, -1.85, .0), (s * .06, -1.88, .05)], [.022, .02, .022], 'leg', 6)
    # tail feelers
    body.tube([(s * .16, 1.50, .19), (s * .36, 1.86, .20), (s * .52, 2.22, .24)], [.05, .055, .012], 'feeler', 8, 1.3, 5)
body.done()
# long feelers in two hinged parts, about 4.6 cm
for s, L in ((-1, 'L'), (1, 'R')):
    o = Vector((s * .10, -1.88, .33)); a = pivot('Feeler_%s' % L, o); p = Part('Feeler_%s_mesh' % L, a)
    p.tube([(0, 0, 0), (s * .10, -.12, .10), (s * .42, -.62, .34), (s * .85, -1.20, .46)], [.040, .030, .022, .019], 'feeler', 6, 1, 6); p.blob((0, 0, 0), (.055, .055, .055), 'leg', 6, 8); p.done()
    t = pivot('Feeler_%s_tip' % L, (s * .85, -1.20, .46), a); p = Part('Feeler_%s_tip_mesh' % L, t)
    p.tube([(0, 0, 0), (s * .48, -.55, .02), (s * 1.05, -.98, -.14), (s * 1.70, -1.20, -.20)], [.019, .016, .012, .007], 'feeler', 6, 1, 6); p.done()
# legs: hip, knee, foot in body space
LEGS = dict(Front=((.27, -1.12, .14), (.78, -1.62, .34), (1.02, -2.10, .10), (1.16, -2.40, .02)), Mid=((.34, -.52, .13), (1.02, -.42, .36), (1.52, .02, .12), (1.80, .22, .02)), Back=((.34, .08, .12), (1.08, .62, .38), (1.55, 1.50, .14), (1.76, 1.98, .02)))
for nme, (hip, knee, ank, toe) in LEGS.items():
    big = dict(Front=.85, Mid=1, Back=1.15)[nme]
    for s, L in ((-1, 'L'), (1, 'R')):
        H, K, A, Tt = [Vector((s * p[0], p[1], p[2])) for p in (hip, knee, ank, toe)]
        g = pivot('Leg_%s_%s' % (nme, L), H); p = Part('Leg_%s_%s_mesh' % (nme, L), g); d = K - H
        p.tube([(-s * .16, .06, -.03), (0, 0, 0), d * .12, d * .45, d * .85, d], [.10 * big, .115 * big, .08 * big, .098 * big, .062 * big, .046 * big], 'leg', 9, .75)
        for t in (.45, .62, .78): c = d * t; p.tube([c, c + Vector((s * .03, 0, -.13))], [.012, .002], 'leg', 4, 1, 1)
        p.done()
        g2 = pivot('Leg_%s_%s_knee' % (nme, L), d, g); p = Part('Leg_%s_%s_knee_mesh' % (nme, L), g2); d2 = A - K; e = Tt - A; ax = d2.normalized(); side = ax.cross(Vector((0, 0, 1))).normalized(); upv = side.cross(ax)
        p.tube([(0, 0, 0), d2 * .2, d2 * .6, d2], [.048 * big, .046 * big, .042 * big, .036 * big], 'leg', 7)
        for i in range(12):
            t = .16 + .8 * i / 11; q = i * 2.2; c = d2 * t; dirn = (side * math.cos(q) + upv * math.sin(q)) * .8 + ax * .75
            p.tube([c, c + dirn.normalized() * .15 * big], [.013, .002], 'leg', 4, 1, 1)
        p.tube([d2, d2 + e * .3, d2 + e * .33, d2 + e * .55, d2 + e * .58, d2 + e * .8, d2 + e * .83, d2 + e], [.026, .022, .015, .02, .014, .019, .013, .018], 'leg', 6, 1, 1)
        for c in (-1, 1): p.tube([d2 + e, d2 + e + e.normalized() * .06 + side * c * .035, d2 + e + e.normalized() * .09 + side * c * .03 - Vector((0, 0, .025))], [.011, .008, .002], 'leg', 4, 1, 1)
        p.done()
ROOT.scale = (.01,) * 3                                                    # centimetres to metres
tris = sum(len(p.vertices) - 2 for o in S.objects if o.type == 'MESH' for p in o.data.polygons)
bpy.ops.export_scene.gltf(filepath=out_glb, export_format='GLB', export_tangents=True, export_image_format='AUTO')
print('COCKROACH tris', tris, 'meshes', len([o for o in S.objects if o.type == 'MESH']), 'secs %.0f' % (time.time() - T0))
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'studio.py')).read())
shoot(png, (0, -.004, .002), .17, [(35, 38), (0, 85), (60, 12)], 760, 85, (.05, .10, .10))
for s_, L in ((-1, 'L'), (1, 'R')):                                         # look check with the wings open
    w = bpy.data.objects['Wing_' + L]; w.rotation_mode = 'XYZ'; w.rotation_euler = (math.radians(24), 0, math.radians(-s_ * 72)); w = bpy.data.objects['Hind_' + L]; w.rotation_euler = (math.radians(8), 0, math.radians(-s_ * 48)); w.scale = (2.4, 1, 1)
shoot(png.replace('.png', '_open.png'), (0, -.004, .002), .19, [(35, 38)], 760, 85, (.05, .10, .10))
print('ALL secs %.0f' % (time.time() - T0))
