# blender -b --factory-startup -P props.py -- OUT_DIR RENDER_PNG
# Sandal, plain spray can, glass cup, table and effect shapes. Our own designs, no brands. Units: cm, scaled to metres.
import bpy, sys, os, math
import numpy as np
from mathutils import Vector
out, png = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
def lin(h): return tuple(((x + .055) / 1.055) ** 2.4 if x > .04045 else x / 12.92 for x in [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
def mat(n, h, r=.5, a=1, emit=0, metal=0):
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
    bpy.ops.object.select_all(action='DESELECT'); r.select_set(True)
    for o in r.children_recursive: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, name + '.glb'), export_format='GLB', use_selection=True)
    print('PROP', name, sum(len(p.vertices) - 2 for o in r.children_recursive if o.type == 'MESH' for p in o.data.polygons))

CORAL, CREAM, TEAL, AMBER, DEEP = mat('Coral', '#ff7a55', .6), mat('Cream', '#fff0d2', .55), mat('Teal', '#3fa796', .5), mat('Amber', '#ffb84a', .45), mat('DeepTeal', '#1f6f66', .5)
# sandal: 25 cm, toe to +Y so it points away from you
R1 = root('Sandal'); L = []
for i in range(56):
    a = 2 * math.pi * i / 56; y = 12.5 * math.sin(a); w = 3.55 + 1.15 * math.exp(-((y - 6) / 4.2) ** 2) - .55 * math.exp(-((y + 1.5) / 3) ** 2); x = w * math.copysign(abs(math.cos(a)) ** .8, math.cos(a)); L.append((x + .5 * math.exp(-((y - 7) / 5) ** 2), y))
slab('Sole', L, 0, .9, CORAL, R1); slab('Mid', [(x * .985, y * .99) for x, y in L], .9, 1.5, CREAM, R1, .15); slab('Bed', [(x * .97, y * .985) for x, y in L], 1.5, 2.2, CORAL, R1)
v, f = [], []                                                                # grip dots on the footbed
for i in range(-4, 5):
    for j in range(-11, 12, 2):
        x, y = i * .95 + (.47 if (j // 2) % 2 else 0) + .2, j * 1.0
        if any(abs(y - q[1]) < 1.2 and abs(x) > abs(q[0]) - .9 for q in L): continue
        k = len(v); v += [(x + .2 * math.cos(q * math.pi / 3), y + .2 * math.sin(q * math.pi / 3), 2.24) for q in range(6)]; f.append(tuple(range(k, k + 6)))
mesh('Dots', v, f, CREAM, R1)
tube('StrapL', [(.6, 7.6, 2.0), (.3, 7.0, 3.6), (-1.6, 4.2, 4.6), (-3.2, .6, 3.6), (-3.5, -1.4, 1.8)], .42, TEAL, R1, 1.9)
tube('StrapR', [(.6, 7.6, 2.0), (.9, 7.0, 3.6), (2.5, 4.2, 4.6), (3.6, .6, 3.6), (3.6, -1.4, 1.8)], .42, TEAL, R1, 1.9)
save(R1, 'Sandal')
# spray can: 16 cm, plain bands and a drop, nozzle to +Y
R2 = root('SprayCan')
lathe('Can', [(0, -8), (2.3, -8), (2.6, -7.7), (2.6, 4.3), (2.45, 4.8), (1.9, 5.4), (1.5, 5.6)], CREAM, R2); lathe('Band', [(2.61, -4.6), (2.64, -4.5), (2.64, 1.6), (2.61, 1.7)], TEAL, R2)
lathe('Line1', [(2.61, 2.3), (2.65, 2.35), (2.65, 2.8), (2.61, 2.85)], AMBER, R2); lathe('Line2', [(2.61, -5.8), (2.65, -5.75), (2.65, -5.3), (2.61, -5.25)], AMBER, R2)
lathe('Neck', [(1.5, 5.5), (1.6, 5.7), (1.6, 6.1), (1.1, 6.2)], AMBER, R2); lathe('Cap', [(1.15, 6.1), (1.2, 6.2), (1.2, 7.4), (1.0, 7.8), (0, 7.9)], CORAL, R2)
tube('Spout', [(0, .9, 7.0), (0, 1.5, 7.0), (0, 1.75, 7.0)], .32, CREAM, R2, 1, 10, 3)
drop = [(1.05 * math.sin(t) * math.sin(t / 2) ** 1.4, 1.35 * math.cos(t)) for t in [2 * math.pi * i / 36 for i in range(36)]]
for side in (-1, 1): mesh('Drop%d' % side, [(x, side * (math.sqrt(max(0, 2.67 ** 2 - x * x)) + .01), -1.6 + z) for x, z in drop], [tuple(range(36)) if side < 0 else tuple(range(36))[::-1]], CREAM, R2)
e = bpy.data.objects.new('Nozzle', None); S.collection.objects.link(e); e.parent = R2; e.location = (0, 1.8, 7.0); save(R2, 'SprayCan')
# cup upside down: mouth on the table at z = 0
R3 = root('Cup'); GL = mat('Glass', '#bfeeff', .08, .20); ED = mat('GlassEdge', '#e6fbff', .15, .9, .35)
lathe('Walls', [(4.4, .25), (4.3, 1), (3.55, 9.2), (3.3, 9.6), (0, 9.7)], GL, R3, 48)
tube('Rim', [(4.4 * math.cos(a), 4.4 * math.sin(a), .25) for a in [math.pi * i / 6 for i in range(12)]], .2, ED, R3, 1, 8, 4, True)
tube('Base', [(3.42 * math.cos(a), 3.42 * math.sin(a), 9.45) for a in [math.pi * i / 6 for i in range(12)]], .2, ED, R3, 1, 8, 4, True)
for i in range(8):
    a = 2 * math.pi * i / 8; c, s = math.cos(a), math.sin(a); tube('Facet%d' % i, [(4.32 * c, 4.32 * s, 1.0), (3.98 * c, 3.98 * s, 4.9), (3.62 * c, 3.62 * s, 8.6)], .055, ED, R3, 1, 5, 2)
save(R3, 'Cup')
# table: top at z = 0, 75 cm tall, 110 x 80
R4 = root('Table'); TOP = mat('TableTop', '#1d5a51', .95); TRIM = mat('TableTrim', '#c99a5b', .8); LEG = mat('TableLeg', '#c99a5b', .6)
def rr(w, h, r, k=8): return [(sx * (w - r) + r * math.cos(a), sy * (h - r) + r * math.sin(a)) for sx, sy, q in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)) for a in [math.pi / 2 * (q + i / k) for i in range(k + 1)]]
slab('Edge', rr(55, 40, 9), -3.2, -.25, TRIM, R4, .5); slab('Top', rr(53.6, 38.6, 8), -1, 0, TOP, R4, .1)
LINE = mat('TableLine', '#35796d', .95); v, f = [], []                      # quiet dotted pattern so the top has scale
for i in range(-9, 10):
    for j in range(-6, 7):
        x, y = i * 5.6 + (2.8 if j % 2 else 0), j * 5.6
        if abs(x) > 50.5 or abs(y) > 35.5: continue
        k = len(v); v += [(x + .34 * math.cos(q * math.pi / 4), y + .34 * math.sin(q * math.pi / 4), .03) for q in range(8)]; f.append(tuple(range(k, k + 8)))
mesh('Pattern', v, f, LINE, R4)
for sx in (-1, 1):
    for sy in (-1, 1): tube('Leg%d%d' % (sx, sy), [(sx * 44, sy * 30, -3), (sx * 46, sy * 32, -38), (sx * 48.5, sy * 34, -75)], 1.7, LEG, R4, 1, 12, 2)
save(R4, 'Table')
# effect shapes
R5 = root('Star'); v = [(0, -.7, 0), (0, .7, 0)] + [((2 if i % 2 == 0 else .95) * math.sin(math.pi * i / 5), 0, (2 if i % 2 == 0 else .95) * math.cos(math.pi * i / 5)) for i in range(10)]
mesh('StarMesh', v, [(0, 2 + (i + 1) % 10, 2 + i) for i in range(10)] + [(1, 2 + i, 2 + (i + 1) % 10) for i in range(10)], mat('StarGold', '#ffd24a', .35, 1, .55), R5, False); save(R5, 'Star')
R6 = root('Puff'); lathe('PuffMesh', [(math.sin(t), math.cos(t)) for t in [math.pi * i / 9 for i in range(10)]], mat('PuffWhite', '#eafcff', .9, .45, .4), R6, 14); save(R6, 'Puff')
R7 = root('Arrow'); A = [(0, 3), (2.4, 0), (1.0, 0), (1.0, -3), (-1.0, -3), (-1.0, 0), (-2.4, 0)]; mesh('ArrowMesh', [(x, s, z) for s in (-.35, .35) for x, z in A], [tuple(range(7))[::-1], tuple(range(7, 14))] + [(i, (i + 1) % 7, 7 + (i + 1) % 7, 7 + i) for i in range(7)], mat('ArrowAmber', '#ffb84a', .4, 1, .5), R7, False); save(R7, 'Arrow')
R8 = root('Ring'); tube('RingMesh', [(4 * math.cos(a), 4 * math.sin(a), 0) for a in [math.pi * i / 6 for i in range(12)]], .14, mat('RingGold', '#ffe08a', .5, .8, .6), R8, 1.6, 6, 4, True); save(R8, 'Ring')
# look check: line them up
for r, p, rot in ((R1, (-.17, 0, 0), 0), (R2, (-.04, 0, .08), 3.14), (R3, (.06, 0, 0), 0), (R5, (.14, 0, .03), 0), (R7, (.2, 0, .035), 0), (R6, (.14, 0, .09), 0), (R8, (.2, 0, .1), 0), (R4, (0, .1, -.002), 0)): r.location = p; r.rotation_euler.z = rot
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'studio.py')).read())
shoot(png, (0, 0, .04), .85, [(15, 32)], 760, 60)
