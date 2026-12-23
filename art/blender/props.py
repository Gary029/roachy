# blender -b --factory-startup -P props.py -- OUT_DIR RENDER_PNG
# Sandal, plain spray can, glass cup, table, matchbox house, torch, markers and effect shapes.
# Our own designs, no brands. Units: cm, scaled to metres. The glasses only add light, so colours are bright
# and every solid material glows a little in its own colour.
import bpy, sys, os, math
import numpy as np
from mathutils import Vector
out, png = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
def lin(h): return tuple(((x + .055) / 1.055) ** 2.4 if x > .04045 else x / 12.92 for x in [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
def mat(n, h, r=.5, a=1, emit=.2, metal=0):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*lin(h), 1); b.inputs['Roughness'].default_value = r; b.inputs['Alpha'].default_value = a; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*lin(h), 1); b.inputs['Emission Strength'].default_value = emit
    if a < 1: m.surface_render_method = 'BLENDED'
    return m
def root(n): e = bpy.data.objects.new(n, None); S.collection.objects.link(e); e.scale = (.01,) * 3; return e
def mesh(n, v, f, m, parent, smooth=True):
    me = bpy.data.meshes.new(n); me.from_pydata([tuple(map(float, p)) for p in v], [], f); me.validate(); me.materials.append(m); me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons))
    o = bpy.data.objects.new(n, me); S.collection.objects.link(o); o.parent = parent; return o
def lathe(n, prof, m, parent, k=40, z0=0, smooth=True):
    v = [(r * math.cos(2 * math.pi * j / k), r * math.sin(2 * math.pi * j / k), z + z0) for r, z in prof for j in range(k)]
    f = [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(len(prof) - 1) for j in range(k)]
    o = mesh(n, v, f, m, parent, smooth); return edges(o)
def edges(o, ang=40):
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(ang)); o.select_set(False); return o
def tube(n, pts, r, m, parent, flat=1, k=10, per=8, closed=False):
    P = [Vector(p) for p in pts]; E = ([P[-1]] + P + P[:2]) if closed else [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]; C = []
    for i in range(1, len(E) - 2):
        for q in range(per):
            t = q / per; a, b, c, d = E[i - 1:i + 3]; C.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed: C.append(P[-1])
    N = len(C); v = []; up = Vector((0, 0, 1))
    for i in range(N):
        d = (C[(i + 1) % N if closed else min(i + 1, N - 1)] - C[i - 1 if closed or i else 0]).normalized(); x = d.cross(up).normalized(); y = x.cross(d)
        v += [C[i] + x * math.cos(2 * math.pi * j / k) * r * flat + y * math.sin(2 * math.pi * j / k) * r for j in range(k)]
    f = [(i * k + j, i * k + (j + 1) % k, ((i + 1) % N) * k + (j + 1) % k, ((i + 1) % N) * k + j) for i in range(N if closed else N - 1) for j in range(k)]
    return mesh(n, v, f, m, parent)
def slab(n, outline, z0, z1, m, parent, bevel=.25):
    k = len(outline); O = [Vector((x, y, 0)) for x, y in outline]; nor = []
    for i in range(k): d = O[(i + 1) % k] - O[i - 1]; nor.append(Vector((d.y, -d.x, 0)).normalized())
    ring = [(z0, bevel), (z0 + bevel * .4, bevel * .3), (z0 + bevel, 0), (z1 - bevel, 0), (z1 - bevel * .4, bevel * .3), (z1, bevel)]; v = []
    for z, b in ring: v += [(O[i] - nor[i] * b) + Vector((0, 0, z)) for i in range(k)]
    f = [(r * k + i, r * k + (i + 1) % k, (r + 1) * k + (i + 1) % k, (r + 1) * k + i) for r in range(len(ring) - 1) for i in range(k)] + [tuple(range(k))[::-1], tuple(5 * k + i for i in range(k))]
    return edges(mesh(n, v, f, m, parent), 50)
def save(r, name):
    groups = {}                                                                  # one mesh per material and moving part, so few draw calls
    for o in r.children_recursive:
        if o.type == 'MESH': groups.setdefault((o.parent.name, o.data.materials[0].name), []).append(o)
    for (parent, m), objs in groups.items():
        if len(objs) > 1:
            bpy.ops.object.select_all(action='DESELECT')
            for o in objs: o.select_set(True)
            bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join()
        objs[0].name = objs[0].data.name = parent + '_' + m
    bpy.ops.object.select_all(action='DESELECT'); r.select_set(True)
    for o in r.children_recursive: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, name + '.glb'), export_format='GLB', use_selection=True)
    print('PROP', name, sum(len(p.vertices) - 2 for o in r.children_recursive if o.type == 'MESH' for p in o.data.polygons))

CORAL, CREAM, TEAL, AMBER, DEEP = mat('Coral', '#ff6a3c', .5), mat('Cream', '#fff0d2', .45), mat('Teal', '#35b8a2', .4), mat('Amber', '#ffb63e', .4), mat('DeepTeal', '#23897c', .5)
WHITE = mat('Shine', '#ffffff', .2, 1, .5)
def pivot(n, loc, parent): e = bpy.data.objects.new(n, None); S.collection.objects.link(e); e.parent = parent; e.location = loc; return e
def dome(n, c, r, h, m, parent, k=16, rings=4): return lathe(n, [(r * math.cos(t), h * math.sin(t)) for t in [math.pi / 2 * i / rings for i in range(rings + 1)]], m, parent, k).data.transform(__import__('mathutils').Matrix.Translation(c))
def strip(n, rows, m, parent): return mesh(n, [p for r in rows for p in r], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(rows) - 1)], m, parent)
# sandal: 25 cm, toe to +Y so it points away from you
R1 = root('Sandal'); L = []
for i in range(56):
    a = 2 * math.pi * i / 56; y = 12.5 * math.sin(a); w = 3.55 + 1.15 * math.exp(-((y - 6) / 4.2) ** 2) - .55 * math.exp(-((y + 1.5) / 3) ** 2); x = w * math.copysign(abs(math.cos(a)) ** .8, math.cos(a)); L.append((x + .5 * math.exp(-((y - 7) / 5) ** 2), y))
def across(y):                                                                   # left and right edge of the sole at y
    q = sorted(L, key=lambda p: abs(p[1] - y)); return min(p[0] for p in q[:4]), max(p[0] for p in q[:4])
slab('Sole', L, .3, 1.0, DEEP, R1, .12); slab('Mid', [(x * 1.02, y * 1.006) for x, y in L], .95, 1.6, CREAM, R1, .18)
for i in range(13):                                                              # wavy tread bars under the sole
    y = -10.5 + i * 1.75; l, r = across(y); l += .55; r -= .55; n = 7; X = [l + (r - l) * k / (n - 1) for k in range(n)]; wv = [.35 * (-1) ** k for k in range(n)]
    v = [(X[k], y + wv[k] + s, z) for k in range(n) for s, z in ((-.42, .32), (-.3, 0), (.3, 0), (.42, .32))]
    mesh('Tread%d' % i, v, [(4 * k + q, 4 * k + q + 1, 4 * k + q + 5, 4 * k + q + 4) for k in range(n - 1) for q in range(3)] + [(0, 3, 2, 1), (4 * n - 4, 4 * n - 3, 4 * n - 2, 4 * n - 1)], DEEP, R1, False)
def bed(x, y, s):                                                                # footbed: raised rim, heel cup, arch, toe bar
    return 2.05 + .42 * s ** 5 + .22 * math.exp(-((y + 1) / 3) ** 2) * max(0, -x / 3) - .22 * math.exp(-((y + 8) / 2.6) ** 2) * (1 - s ** 2) - .14 * math.exp(-((y - 5.5) / 2.6) ** 2) * (1 - s ** 2)
k = len(L); rings = [0.02, .25, .45, .62, .77, .88, .95, .985]; v = [(x * s, y * s, bed(x * s, y * s, s)) for s in rings for x, y in L] + [(x, y, 2.3) for x, y in L] + [(x, y, 1.55) for x, y in L]; f = [(r * k + i, (r + 1) * k + i, (r + 1) * k + (i + 1) % k, r * k + (i + 1) % k) for r in range(len(rings) + 1) for i in range(k)]
mesh('Bed', v, f, CORAL, R1)
P = [Vector((x, y, 0)) for x, y in L]                                            # stitches round the cream edge
for i in range(0, 56):
    p, q = P[i] * 1.021, P[(i + 1) % 56] * 1.021; d = q - p; o = Vector((d.y, -d.x, 0)).normalized() * .05; a, b = p + d * .2 + o, p + d * .8 + o; h = Vector((0, 0, .09)); z = Vector((0, 0, 1.28))
    mesh('Stitch%d' % i, [a - h + z, b - h + z, b + h + z, a + h + z], [(0, 1, 2, 3)], CORAL, R1, False)
def spot(x, y, r, m, i, sq=1):                                                   # small raised grip ovals that follow the footbed
    s = 0
    for t in rings:
        l, rr = across(y); s = max(s, min(.97, abs(x - (l + rr) / 2) / ((rr - l) / 2), 1), min(.97, abs(y) / 12.5))
    z = bed(x, y, s); R = [(x + r * math.cos(q * math.pi / 4), y + r * sq * math.sin(q * math.pi / 4), z + .01) for q in range(8)]
    mesh('Spot%d' % i, [(x, y, z + .13)] + R, [(0, 1 + q, 1 + (q + 1) % 8) for q in range(8)], m, R1)
i = 0
for cy, n in ((-8.2, 3), (5.0, 4)):                                              # one patch at the heel, one under the ball of the foot
    for a in range(-n, n + 1):
        for b in range(-n, n + 1):
            x, y = a * .82 + (.41 if b % 2 else 0), b * .82
            if math.hypot(x / (2.1 if n == 3 else 2.7), y / (2.3 if n == 3 else 2.9)) < 1 and not (n == 4 and y > 2.0 and abs(x) < .5): spot(x + (0 if n == 3 else .4), cy + y, .2, CREAM, i); i += 1
def strap(n, pts, w, m, lift=0): tube(n, [(x, y, z + lift) for x, y, z in pts], .3, m, R1, w, 10, 6)
SL = [(.6, 7.9, 3.0), (.1, 7.1, 3.9), (-1.7, 4.4, 4.7), (-3.3, .8, 3.7), (-3.3, -1.6, 1.7)]; SR = [(.6, 7.9, 3.0), (1.1, 7.1, 3.9), (2.7, 4.4, 4.7), (3.7, .8, 3.7), (3.3, -1.6, 1.7)]
strap('StrapL', SL, 2.7, TEAL); strap('StrapR', SR, 2.7, TEAL); strap('PipeL', SL[1:], .5, CREAM, .27); strap('PipeR', SR[1:], .5, CREAM, .27)
tube('Post', [(.6, 8.0, 1.8), (.6, 8.0, 2.8), (.6, 7.75, 3.7)], .36, TEAL, R1, 1, 10, 3); dome('Button', (.6, 7.6, 3.75), .75, .45, AMBER, R1)
save(R1, 'Sandal')
# spray can: 16 cm, plain bands and a leaf, nozzle to +Y
R2 = root('SprayCan'); STEEL = mat('Steel', '#dfeeea', .22, 1, .22, .25)
lathe('Can', [(2.62, -7.3), (2.62, 4.2), (2.56, 4.45)], CREAM, R2, 36)
lathe('Foot', [(0, -7.6), (2.1, -7.7), (2.3, -8), (2.62, -7.95), (2.78, -7.7), (2.78, -7.45), (2.6, -7.25)], STEEL, R2, 36)
lathe('Shoulder', [(2.55, 4.3), (2.76, 4.4), (2.8, 4.62), (2.68, 4.82), (2.5, 4.86), (2.3, 5.25), (1.95, 5.6), (1.6, 5.8), (1.66, 5.95), (1.6, 6.12), (1.2, 6.2), (0, 6.2)], STEEL, R2, 36)
lathe('Band', [(2.62, -4.9), (2.69, -4.85), (2.69, 1.75), (2.62, 1.8)], TEAL, R2, 36)
for q, z in enumerate((-5.75, 2.35)): lathe('Line%d' % q, [(2.62, z), (2.7, z + .06), (2.7, z + .42), (2.62, z + .48)], AMBER, R2, 36)
def on_can(x, z, up): r = 2.69 + up; return (r * math.sin(x / 2.69), r * math.cos(x / 2.69), z)
for side in (0, math.pi):                                                        # raised leaf, front and back
    n, m = 13, 7; v = []
    for i in range(n):
        t = i / (n - 1); w = 1.25 * math.sin(math.pi * t ** .8) ** .8
        for j in range(m): u = j / (m - 1) * 2 - 1; x, y, z = on_can(u * w + .25 * math.sin(3 * t), -3.5 + 3.9 * t, .20 * (1 - u * u) * min(1, 6 * t * (1 - t)) - .09 * math.exp(-(u / .16) ** 2) + .015); v.append((x * math.cos(side) - y * math.sin(side), x * math.sin(side) + y * math.cos(side), z))
    mesh('Leaf%.0f' % side, v, [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(n - 1) for j in range(m - 1)], CREAM, R2)
    V = [on_can(.25 * math.sin(3 * t), -3.9 + 3.6 * t, .16) for t in (0, .12, .4, .7, .92)]
    tube('Rib%.0f' % side, [(x * math.cos(side) - y * math.sin(side), x * math.sin(side) + y * math.cos(side), z) for x, y, z in V], .09, DEEP, R2, 1, 5, 2)
for a, w in ((.62, .16), (.80, .06), (3.76, .16), (3.94, .06)):                  # painted light streaks down the side
    strip('Streak%.2f' % a, [[(2.71 * math.cos(-a + e * w * k), 2.71 * math.sin(-a + e * w * k), z) for e in (-.5, .5)] for z, k in ((-4.4, .2), (-3.9, .9), (0, 1), (1.0, .9), (1.45, .2))], WHITE, R2)
    strip('Gleam%.2f' % a, [[(r * math.cos(-a + e * w * k * 1.4), r * math.sin(-a + e * w * k * 1.4), z) for e in (-.5, .5)] for r, z, k in ((2.5, 4.92, .4), (2.34, 5.27, 1), (1.99, 5.62, .6))], WHITE, R2)
TR = pivot('Trigger', (0, 0, 6.2), R2)                                           # moves down 0.35 when pressed
lathe('Cap', [(1.22, .02), (1.3, .15), (1.3, 1.0), (1.22, 1.3), (1.0, 1.5), (.7, 1.46), (0, 1.36)], CORAL, TR, 24)
for i in range(3): tube('Grip%d' % i, [(-.55 + .1 * (i == 1), -.45 + i * .4, 1.42), (0, -.45 + i * .4, 1.40), (.55, -.45 + i * .4, 1.42)], .07, CREAM, TR, 1, 5, 2)
tube('Spout', [(0, 1.0, .8), (0, 1.5, .8), (0, 1.78, .8)], .36, CREAM, TR, 1, 12, 2); mesh('Hole', [(0, 1.785, .8)] + [(.35 * math.cos(q * math.pi / 6), 1.78, .8 + .35 * math.sin(q * math.pi / 6)) for q in range(12)], [(0, 1 + (q + 1) % 12, 1 + q) for q in range(12)], CREAM, TR, False); mesh('Dot', [(.15 * math.cos(q * math.pi / 4), 1.80, .8 + .15 * math.sin(q * math.pi / 4)) for q in range(8)], [tuple(range(8))[::-1]], DEEP, TR, False)
pivot('Nozzle', (0, 1.8, 7.0), R2); save(R2, 'SprayCan')
# cup upside down: mouth on the table at z = 0
R3 = root('Cup'); GL = mat('Glass', '#bff0ff', .05, .20, .25); IN = mat('GlassInner', '#9fe0f2', .1, .14, .25); ED = mat('GlassEdge', '#e9fcff', .12, .88, .4); ST = mat('GlassStreak', '#ffffff', .1, .55, .6); BASE = mat('GlassBase', '#c9f3ff', .08, .45, .35)
def wall(z): return 4.4 - (z / 9.7) * .95                                       # outer radius
lathe('Outer', [(wall(.3), .3), (wall(4.8), 4.8), (wall(9.0), 9.0), (3.32, 9.5), (3.1, 9.7)], GL, R3, 40); lathe('Inner', [(wall(.3) - .34, .3), (wall(4.5) - .34, 4.5), (wall(8.3) - .36, 8.3), (2.8, 8.65), (0, 8.7)][::-1], IN, R3, 40)
lathe('BaseGlass', [(3.1, 9.7), (2.7, 9.7), (2.45, 9.5), (0, 9.42)], BASE, R3, 40)
def ring(n, r, z, t, m, parent, flat=1, k=8, per=4): tube(n, [(r * math.cos(a), r * math.sin(a), z) for a in [math.pi * i / 6 for i in range(12)]], t, m, parent, flat, k, per, True)
ring('Rim', 4.24, .27, .27, ED, R3, 1.1); ring('BaseRing', 2.98, 9.62, .16, ED, R3, 1.5, 6)
for a, w, lo, hi in ((-.55, .30, 1.0, 8.4), (-.24, .07, 1.6, 7.4), (2.5, .22, 1.0, 8.2), (2.76, .06, 2.4, 8.0), (-2.0, .10, 1.4, 6.0), (1.15, .10, 3.0, 8.2)):
    strip('Streak%.2f' % a, [[((wall(z) + .02) * math.cos(a + e * w * q), (wall(z) + .02) * math.sin(a + e * w * q), z) for e in (-.5, .5)] for z, q in ((lo, .1), (lo + .35, .75), (lo + .9, 1), (hi - .9, 1), (hi - .35, .75), (hi, .1))], ST, R3)
save(R3, 'Cup')
# table: top at z = 0, 75 cm tall, 110 x 80
R4 = root('Table'); TOP = mat('TableTop', '#1d5a51', .95, 1, 0); TRIM = mat('TableTrim', '#c99a5b', .8, 1, 0); LEG = mat('TableLeg', '#c99a5b', .6, 1, 0)
def rr(w, h, r, k=8): return [(sx * (w - r) + r * math.cos(a), sy * (h - r) + r * math.sin(a)) for sx, sy, q in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)) for a in [math.pi / 2 * (q + i / k) for i in range(k + 1)]]
slab('Edge', rr(55, 40, 9), -3.2, -.25, TRIM, R4, .5); slab('Top', rr(53.6, 38.6, 8), -1, 0, TOP, R4, .1)
LINE = mat('TableLine', '#35796d', .95, 1, 0); v, f = [], []                      # quiet dotted pattern so the top has scale
for i in range(-9, 10):
    for j in range(-6, 7):
        x, y = i * 5.6 + (2.8 if j % 2 else 0), j * 5.6
        if abs(x) > 50.5 or abs(y) > 35.5: continue
        k = len(v); v += [(x + .34 * math.cos(q * math.pi / 4), y + .34 * math.sin(q * math.pi / 4), .03) for q in range(8)]; f.append(tuple(range(k, k + 8)))
mesh('Pattern', v, f, LINE, R4)
for sx in (-1, 1):
    for sy in (-1, 1): tube('Leg%d%d' % (sx, sy), [(sx * 44, sy * 30, -3), (sx * 46, sy * 32, -38), (sx * 48.5, sy * 34, -75)], 1.7, LEG, R4, 1, 12, 2)
# Table.glb stays as it is: add save(R4, 'Table') to export it again.
# effect shapes
import mathutils
def ico(n, r, sub, m, parent, c=(0, 0, 0), sc=(1, 1, 1), warp=None):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1); t = bpy.context.object; me = t.data
    v = [(p.co * (warp(p.co) if warp else 1)) for p in me.vertices]; f = [tuple(p.vertices) for p in me.polygons]; bpy.data.objects.remove(t)
    return mesh(n, [(p.x * r * sc[0] + c[0], p.y * r * sc[1] + c[1], p.z * r * sc[2] + c[2]) for p in v], f, m, parent)
def soft(n, h, alpha, radius, parent, emit, z=.02):                              # flat card with a round soft-edged picture
    N = 256; y, x = np.mgrid[0:N, 0:N].astype(np.float32); d = np.hypot(x - N / 2 + .5, y - N / 2 + .5) / (N / 2 - 1)
    a = np.ones((N, N, 4), np.float32); a[..., :3] = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; a[..., 3] = np.clip(alpha(d), 0, 1) * (d < 1)
    im = bpy.data.images.new(n, N, N, alpha=True); im.alpha_mode = 'CHANNEL_PACKED'; im.pixels.foreach_set(a.ravel()); im.update(); im.pack()
    m = mat(n, h, 1, 1, emit); nt = m.node_tree; b = next(q for q in nt.nodes if q.type == 'BSDF_PRINCIPLED'); t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; nt.links.new(t.outputs[0], b.inputs['Base Color']); nt.links.new(t.outputs[1], b.inputs['Alpha']); m.surface_render_method = 'BLENDED'
    o = mesh(n + 'Mesh', [(-radius, -radius, z), (radius, -radius, z), (radius, radius, z), (-radius, radius, z)], [(0, 1, 2, 3)], m, parent, False); u = o.data.uv_layers.new(name='UVMap')
    for q, c in zip(u.data, ((0, 0), (1, 0), (1, 1), (0, 1))): q.uv = c
    return o
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def star(n, R, r, t, m, parent, c=(0, 0, 0)):
    v = [(c[0], -t + c[1], c[2]), (c[0], t + c[1], c[2])] + [((R if i % 2 == 0 else r) * math.sin(math.pi * i / 5) + c[0], c[1], (R if i % 2 == 0 else r) * math.cos(math.pi * i / 5) + c[2]) for i in range(10)]
    return mesh(n, v, [(0, 2 + (i + 1) % 10, 2 + i) for i in range(10)] + [(1, 2 + i, 2 + (i + 1) % 10) for i in range(10)], m, parent, False)
GOLD = mat('StarGold', '#ffd24a', .35, 1, .55)
R5 = root('Star'); star('StarMesh', 2, .95, .7, GOLD, R5); save(R5, 'Star')
R6 = root('Puff'); ico('PuffCore', .6, 2, mat('PuffCore', '#f4feff', 1, .26, .4), R6); ico('PuffHaze', 1, 3, mat('PuffHaze', '#dff8fb', 1, .13, .35), R6); save(R6, 'Puff')
R7 = root('Arrow'); A = [(0, 3), (2.4, 0), (1.0, 0), (1.0, -3), (-1.0, -3), (-1.0, 0), (-2.4, 0)]; mesh('ArrowMesh', [(x, s, z) for s in (-.35, .35) for x, z in A], [tuple(range(7))[::-1], tuple(range(7, 14))] + [(i, (i + 1) % 7, 7 + (i + 1) % 7, 7 + i) for i in range(7)], mat('ArrowAmber', '#ffb84a', .4, 1, .5), R7, False); save(R7, 'Arrow')
R8 = root('Ring'); ring('RingMesh', 4, 0, .14, mat('RingGold', '#ffe08a', .5, .8, .6), R8, 1.6, 6); save(R8, 'Ring')
# matchbox house: 13 wide, sleeve 9 deep, 5 high, drawer pulled out to the front (-Y)
R9 = root('Matchbox'); CARD = mat('Card', '#ffe2ad', .7); INSIDE = mat('CardInside', '#f0bf80', .8); BLANKET = mat('Blanket', '#ff7f5c', .8); LEAF = mat('LeafGreen', '#8fd36a', .6); WOOD = mat('Wood', '#f3cf95', .7)
def box(n, a, b, m, bev=.12):
    (x0, y0, z0), (x1, y1, z1) = a, b; o = slab(n, [(x1, y0), (x1, y1), (x0, y1), (x0, y0)], z0, z1, m, R9, bev); return o
def rrx(w, z0, z1, r, k=4): return [(sx * (w - r) + r * math.cos(a), (z1 - r if sz > 0 else z0 + r) + r * math.sin(a)) for sx, sz, q in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)) for a in [math.pi / 2 * (q + i / k) for i in range(k + 1)]]
OUT, INN = rrx(6.5, 0, 5, .55), rrx(6.22, .28, 4.72, .32); k = len(OUT)
loops = [[(x, -4.5, z) for x, z in INN], [(x, -4.5, z) for x, z in OUT], [(x, 4.5, z) for x, z in OUT], [(x, 4.5, z) for x, z in INN], [(x, -4.5, z) for x, z in INN]]
v = [p for l in loops for p in l]; edges(mesh('Sleeve', v, [(r * k + i, r * k + (i + 1) % k, (r + 1) * k + (i + 1) % k, (r + 1) * k + i) for r in (0, 1, 2) for i in range(k)], TEAL, R9)); edges(mesh('SleeveIn', v, [(3 * k + i, 3 * k + (i + 1) % k, 4 * k + (i + 1) % k, 4 * k + i) for i in range(k)], INSIDE, R9))
box('Back', (-6.1, 3.6, .3), (6.1, 3.9, 4.6), INSIDE); box('Floor', (-6.05, -8.2, .3), (6.05, 3.6, .5), INSIDE, .05)
for s in (-1, 1): box('Side%d' % s, (min(s * 5.8, s * 6.08), -8.3, .3), (max(s * 5.8, s * 6.08), 3.6, 4.3), CARD, .08)
def arch(n, w, h, W, H, y0, y1, m):                                             # panel with an open arched door
    I = [(-w, 0)] + [(-w * math.cos(t), h - w + w * math.sin(t)) for t in [math.pi * i / 16 for i in range(17)]] + [(w, 0)]; O = []
    for i, (x, z) in enumerate(I):
        if i in (0, len(I) - 1): O.append((math.copysign(W, x), 0)); continue
        t = math.atan2(z - (h - w), x); c = min(W / max(abs(math.cos(t)), 1e-6), (H - h + w) / max(math.sin(t), 1e-6)); O.append((c * math.cos(t), h - w + c * math.sin(t)))
    if W > w + 1:                                                                # keep the panel's corners square
        for q in (min(range(len(O)), key=lambda i: math.hypot(O[i][0] + W, O[i][1] - H)), min(range(len(O)), key=lambda i: math.hypot(O[i][0] - W, O[i][1] - H))): O[q] = (math.copysign(W, O[q][0]), H)
    else: O = [(-W, 0)] + [(-W * math.cos(t), h - w + W * math.sin(t)) for t in [math.pi * i / 16 for i in range(17)]] + [(W, 0)]
    n0 = len(I); v = [(x, y, z + .3) for y in (y0, y1) for x, z in I + O]; f = []
    for i in range(n0 - 1): f += [(i, i + 1, n0 + i + 1, n0 + i), (2 * n0 + i, 3 * n0 + i, 3 * n0 + i + 1, 2 * n0 + i + 1), (i, 2 * n0 + i, 2 * n0 + i + 1, i + 1), (n0 + i, n0 + i + 1, 3 * n0 + i + 1, 3 * n0 + i)]
    return edges(mesh(n, v, f, m, R9))
arch('Front', 2.5, 3.5, 6.08, 4.0, -8.5, -8.2, CARD); arch('Frame', 2.5, 3.5, 2.9, 0, -8.68, -8.45, CORAL)
box('Step', (-2.7, -9.3, 0), (2.7, -8.4, .3), CORAL, .1)
for s in (-1, 1):                                                               # small round windows
    lathe('Window%d' % s, [(.0, .0), (.62, 0), (.62, .1), (.88, .1), (.88, 0)], AMBER, R9, 18).data.transform(mathutils.Matrix.Translation((s * 4.4, -8.54, 2.5)) @ mathutils.Matrix.Rotation(math.pi / 2, 4, 'X'))
i = 0                                                                           # dots on the lid, star in the middle
for a in range(-4, 5):
    for b in range(-3, 4):
        x, y = a * 1.35 + (.67 if b % 2 else 0), b * 1.2
        if abs(x) < 5.9 and math.hypot(x, y) > 2.6: mesh('LidDot%d' % i, [(x + .24 * math.cos(q * math.pi / 5), y + .24 * math.sin(q * math.pi / 5), 5.02) for q in range(10)], [tuple(range(10))], CREAM, R9, False); i += 1
star('LidStar', 1.7, .85, .3, AMBER, R9).data.transform(mathutils.Matrix.Translation((0, 0, 5.0)) @ mathutils.Matrix.Rotation(-math.pi / 2, 4, 'X'))
for s in (-1, 1): box('Strike%d' % s, (min(s * 6.45, s * 6.58), -4.0, 1.2), (max(s * 6.45, s * 6.58), 4.0, 3.8), AMBER, .05)
n, m = 12, 9; v = [(-5.2 + 10.4 * j / (m - 1), -5.7 + 9 * i / (n - 1), .62 + .55 * math.sin(math.pi * min(1, (i + .2) / (n - 1) * 1.05)) + .1 * math.sin(j * 1.9 + i * .8) * math.sin(math.pi * i / (n - 1))) for i in range(n) for j in range(m)]
mesh('Blanket', v, [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(n - 1) for j in range(m - 1)], BLANKET, R9); ico('Pillow', 1, 2, CREAM, R9, (2.8, 2.6, 1.5), (1.9, .9, .6))
tube('Stick', [(5.2, -2.6, 4.9), (5.2, -2.6, 6.5), (5.25, -2.6, 8.2)], .17, WOOD, R9, 1, 6, 2); ico('Match', 1, 2, CORAL, R9, (5.25, -2.6, 8.35), (.34, .34, .48))
v = []                                                                          # leaf flag on a matchstick
for i in range(9):
    t = i / 8; w = .75 * math.sin(math.pi * t ** .85) ** .9
    for j in range(5): u = j / 2 - 1; v.append((5.1 - 2.6 * t, -2.6 + .18 * math.sin(4 * t) + .12 * u * u, 7.2 + u * w + .25 * t))
mesh('Flag', v, [(i * 5 + j, i * 5 + j + 1, i * 5 + j + 6, i * 5 + j + 5) for i in range(8) for j in range(4)], LEAF, R9)
save(R9, 'Matchbox')
# torch: 14 cm, lens to +Y, its axis 2.3 above the table
R10 = root('Torch'); lie = mathutils.Matrix.Translation((0, 0, 2.3)) @ mathutils.Matrix.Rotation(-math.pi / 2, 4, 'X')
def turned(n, prof, m, k=28): lathe(n, prof, m, R10, k).data.transform(lie)
turned('Body', [(0, -7), (1.05, -7), (1.35, -6.7), (1.35, -6.0)], CORAL); turned('Tube', [(1.35, -6.0), (1.45, -5.9), (1.45, 2.2), (1.5, 2.6)], TEAL)
for i in range(6): turned('Rib%d' % i, [(1.45, -5.0 + i * .75), (1.6, -4.9 + i * .75), (1.6, -4.6 + i * .75), (1.45, -4.5 + i * .75)], DEEP, 24)
turned('Head', [(1.5, 2.5), (1.62, 2.7), (2.15, 4.6), (2.15, 5.9)], CREAM); turned('Bezel', [(2.1, 5.7), (2.3, 5.85), (2.3, 6.7), (2.15, 7.0), (1.92, 7.0), (1.86, 6.6)], AMBER)
box2 = tube('Switch', [(0, .2, 3.72), (0, 1.0, 3.78), (0, 1.8, 3.72)], .2, CORAL, R10, 2.2, 10, 3); strip('TorchGleam', [[(math.sin(a) * r, y, 2.3 + math.cos(a) * r) for a in (.55, .55 + w)] for y, r, w in ((2.9, 1.72, .05), (3.4, 1.86, .2), (4.5, 2.16, .22), (5.4, 2.19, .2), (5.6, 2.19, .05))], WHITE, R10)
LN = pivot('Lens', (0, 6.75, 2.3), R10); lathe('LensGlass', [(1.9, 0), (1.5, .16), (.9, .26), (0, .32)], mat('LensGlow', '#fff0b8', .2, 1, 1), LN, 24).data.transform(mathutils.Matrix.Rotation(-math.pi / 2, 4, 'X')); save(R10, 'Torch')
# flat light and markers, all facing up
R11 = root('LightPool'); soft('LightPool', '#ffe2a0', lambda d: .85 * (1 - ss(.35, 1, d)) ** 1.3, 10, R11, .9); save(R11, 'LightPool')
R12 = root('Glow'); soft('Glow', '#c6fff0', lambda d: .75 * np.exp(-((d - .74) / .13) ** 2) + .22 * (1 - ss(.3, .95, d)), 5, R12, .7); save(R12, 'Glow')
R13 = root('Crumb'); rg = np.random.default_rng(3); hits = [(Vector(rg.normal(size=3)).normalized(), .72 + .18 * rg.random()) for _ in range(14)]
def chip(p):                                                                    # cut flat faces off a ball
    q = p.normalized(); return min([1.0] + [h / max(q.dot(d), 1e-3) for d, h in hits if q.dot(d) > .3])
o = ico('CrumbMesh', .92, 3, mat('Bread', '#ffcf7a', .85), R13, (0, 0, .62), (1, .9, .72), chip); C2 = mat('Crust', '#d98a3a', .8); ico('CrustMesh', .93, 2, C2, R13, (.12, .06, .64), (.96, .84, .70), lambda p: chip(p) * (1.02 if p.z > .35 else .8)); save(R13, 'Crumb')
R14 = root('Dot'); ico('DotMesh', .7, 3, mat('Pebble', '#fff3d6', .15, 1, .4), R14, (0, 0, .24), (1, 1, .36)); save(R14, 'Dot')
R15 = root('Cursor'); CU = mat('CursorMint', '#c8fff0', .4, 1, .6); ring('CursorRing', 8.8, .15, .15, CU, R15, 1.35, 6, 5); lathe('CursorDot', [(0, .3), (.45, .28), (.6, .1), (.6, 0)][::-1], CU, R15, 16)
for i in range(4): a = math.pi / 2 * i; c, s = math.cos(a), math.sin(a); tube('Tick%d' % i, [(6.4 * c, 6.4 * s, .15), (7.4 * c, 7.4 * s, .15), (8.5 * c, 8.5 * s, .15)], .15, CU, R15, 1.35, 6, 1)
save(R15, 'Cursor')
R16 = root('Dash'); slab('DashMesh', rr(2, .3, .29, 4), 0, .14, mat('DashCream', '#fff0c8', .4, 1, .5), R16, .05); save(R16, 'Dash')
# badge: a star medal that stands up and faces the front (-Y)
R17 = root('Badge'); up = mathutils.Matrix.Translation((0, 0, 1.5)) @ mathutils.Matrix.Rotation(math.pi / 2, 4, 'X')
def coin(n, prof, m): lathe(n, prof, m, R17, 32).data.transform(up)
coin('Coin', [(0, -.35), (1.35, -.35), (1.5, -.2), (1.5, .2), (1.35, .35), (1.2, .35), (1.14, .22)], AMBER); coin('Face', [(1.16, .22), (0, .22)], TEAL); star('MedalStar', 1.02, .5, .3, GOLD, R17, (0, -.3, 1.48)); save(R17, 'Badge')
# look check: two rows on a dark ground
show = ((R1, (-.31, 0, 0), .5), (R2, (-.20, 0, .08), 2.6), (R3, (-.09, 0, 0), 0), (R9, (.04, .02, 0), .25), (R10, (.17, .02, 0), .9), (R17, (.28, -.02, 0), 0), (R5, (.32, 0, .02), 0), (R7, (.37, 0, .03), 0),
        (R11, (-.26, -.20, 0), 0), (R12, (-.14, -.20, 0), 0), (R13, (-.07, -.2, 0), 0), (R14, (-.04, -.2, 0), 0), (R16, (0, -.2, 0), 0), (R15, (.12, -.20, 0), 0), (R6, (.24, -.18, .012), 0), (R8, (.30, -.18, .003), 0), (R4, (0, 3, -2), 0))
for r, p, rot in show:
    if p: r.location = p; r.rotation_euler.z = rot
for o in R4.children_recursive: o.hide_render = True
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'studio.py')).read())
shoot(png, (.02, -.08, .02), 1.12, [(0, 38)], 1500, 52, (.05, .10, .10))
