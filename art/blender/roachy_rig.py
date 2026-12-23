# blender -b -P roachy_rig.py -- MASCOT_SCRIPT OUT_GLB RENDER_PNG
# Rigged copy of the mascot for the Lens: one skinned mesh, one armature, one palette material.
# Every bone stands upright with no roll, so in the Lens each joint has x = right, y = up, z = front.
# The original script and files are only read, never written.
import bpy, sys, re, math, os
from mathutils import Vector, Matrix
src, out_glb, png = sys.argv[sys.argv.index('--') + 1:][:3]
code = open(src, encoding='utf-8').read().split('ROOT.location.z = .005')[0]
code = re.sub(r'seg=(\d+)\)', lambda m: 'seg=%d)' % {192: 64, 128: 56, 48: 20, 32: 16, 24: 12, 16: 8}.get(int(m[1]), int(m[1])), code)
code = code.replace('hoodshape, 160)', 'hoodshape, 100)').replace('range(48)', 'range(24)').replace('/ 48 for i', '/ 24 for i')
code = code.replace('n=10, seg=14)', 'n=6, seg=10)').replace('LIMB, a, 12)', 'LIMB, a, 7, 8)')
# Clear steps between nearly touching shells, so their edges stay clean.
code = code.replace("(0, .2, hz + .115), .775", "(0, .215, hz + .125), .785").replace("ball('Belly', (0, -.13, .9)", "ball('Belly', (0, -.15, .9)").replace('return -.13 - k', 'return -.15 - k')
SCRIPT = os.path.abspath(__file__) if '__file__' in globals() else ''
sys.argv = ['x', '--', os.path.dirname(out_glb), 'none', '1', '64']
exec(compile(code, src, 'exec'))
bpy.context.view_layer.update()

# ---- brighter palette: the display only adds light, so dark browns would look see-through ----
BRIGHT = {'Shell': '#e0813a', 'Hood': '#c9602a', 'HoodRim': '#ffd07a', 'Wing': '#d8702f', 'WingVein': '#a84e20', 'Face': '#ffbe78', 'Belly': '#ffe2ae', 'Crease': '#efb673',
          'Limb': '#c2622c', 'Eye': '#4a2a20', 'Iris': '#c9783a', 'EyeShine': '#ffffff', 'Cheek': '#ff8f78', 'Mouth': '#9c2f3a', 'Tongue': '#ff9c9c'}
mats = [m for m in bpy.data.materials if m.node_tree]
N = 8; px = 8 * N
base = bpy.data.images.new('RoachyPalette', px, px); A = [0.0] * (px * px * 4)
for i, m in enumerate(mats):
    h = BRIGHT[m.name]; c = [int(h[k:k + 2], 16) / 255 for k in (1, 3, 5)]
    for y in range(8):
        for x in range(8):
            k = ((i // N * 8 + y) * px + i % N * 8 + x) * 4; A[k:k + 4] = c + [1]
base.pixels = A; base.pack()
P = bpy.data.materials.new('Roachy'); P.use_nodes = True
nt = P.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
t = nt.nodes.new('ShaderNodeTexImage'); t.image = base; t.interpolation = 'Closest'
nt.links.new(t.outputs[0], b.inputs['Base Color']); nt.links.new(t.outputs[0], b.inputs['Emission Color'])
b.inputs['Emission Strength'].default_value = .22; b.inputs['Roughness'].default_value = .42

# ---- bones: name -> (parent, joint position) ----
W = lambda o, p=(0, 0, 0): o.matrix_world @ Vector(p)
E = bpy.data.objects; bones = {}; chains = {}
def bone(name, parent, at): bones[name] = (parent, Vector(at))
bone('Root', None, (0, 0, 0)); bone('Hips', 'Root', (0, 0, .5)); bone('Chest', 'Hips', (0, 0, .95)); bone('Head', 'Chest', (0, 0, 1.5))
hz_w = 1.5 + hz
bone('Eyes', 'Head', (0, -.6, hz_w + .03)); bone('Gaze', 'Eyes', (0, -.64, hz_w + .03)); bone('Smile', 'Head', (0, -.62, hz_w - .17))
def chain(name, parent, pivot_name, pts, joints):
    o = E[pivot_name]; w = [W(o, p) for p in pts]; chains[name] = w
    for i in range(joints): bone(name + str(i + 1), parent if i == 0 else name + str(i), w[i])
for s, L in ((-1, 'L'), (1, 'R')):
    f = [(0, 0, 0), (-.1, -.1, .34), (-.42, -.16, .74), (-.86, -.1, .86), (-1.16, 0, .6), (-1.12, .02, .36)] if s < 0 else [(0, 0, 0), (.08, -.1, .4), (.3, -.16, .88), (.7, -.12, 1.16), (1.08, 0, 1.06), (1.18, .02, .8)]
    chain('Feeler_' + L, 'Head', 'Antenna_%s_pivot' % L, f, 5)
    p = [(0, 0, 0), (.3, -.1, -.05), (.52, -.16, .22), (.56, -.18, .42)] if s > 0 else [(0, 0, 0), (-.24, -.1, -.12), (-.42, -.2, .02)]
    chain('ArmTop_' + L, 'Chest', 'ArmTop_%s_pivot' % L, p, 3 if s > 0 else 2)
    chain('ArmLow_' + L, 'Chest', 'ArmLow_%s_pivot' % L, [(0, 0, 0), (.2 * s, -.12, -.1), (.17 * s, -.3, -.02)], 2)
    chain('Leg_' + L, 'Hips', 'Leg_%s_pivot' % L, [(0, 0, 0), (.03 * s, -.02, -.2), (.03 * s, -.1, -.3)], 2)
    chain('Cercus_' + L, 'Hips', 'Cercus_%s_pivot' % L, [(0, 0, 0), (.05 * s, .2, -.16), (.13 * s, .44, -.2)], 2)
    bone('Wing_' + L, 'Chest', W(E['Wing_%s_pivot' % L]))
sm = lambda v: (lambda k: k * k * (3 - 2 * k))(max(0, min(1, v)))
def along(pts, p):
    best = (1e9, 0)
    for i in range(len(pts) - 1):
        a, d = pts[i], pts[i + 1] - pts[i]; k = max(0, min(1, (p - a).dot(d) / d.length_squared)); q = (p - a - d * k).length
        if q < best[0]: best = (q, i + k)
    return best[1]
def weights(o, p):
    """Bone weights for one vertex, from the part it belongs to."""
    n, par = o.name, o.parent.name
    if n.split('_')[0] == 'Eye': return {'Eyes': 1}
    if n.split('_')[0] in ('Iris', 'Shine', 'ShineSmall'): return {'Gaze': 1}
    if n in ('Mouth', 'Tongue'): return {'Smile': 1}
    if par == 'Head_pivot': return {'Head': 1}
    if par.startswith('Wing'): return {par.replace('_pivot', ''): 1}
    key = par.replace('_pivot', '').replace('Antenna', 'Feeler')
    if key in chains:
        t = along(chains[key], p); joints = [b for b in bones if b.startswith(key) and b[len(key):].isdigit()]; k = len(joints); w = {}
        for i in range(k):                                   # blend a little on both sides of every joint
            up = 1 if i == 0 else sm((t - i + .3) / .6); down = 1 if i == k - 1 else sm((t - i - 1 + .3) / .6)
            v = up * (1 - down) if i < k - 1 else up
            if v > .001: w[joints[i]] = v
        return w
    k = sm((p.z - .55) / .75); return {'Hips': 1 - k, 'Chest': k}

SCALE = .056          # 20 cm with feelers, in metres
objs = [o for o in S.objects if o.type == 'MESH']
for o in objs:
    i = mats.index(o.data.materials[0]); u, v = ((i % N) * 8 + 4) / px, ((i // N) * 8 + 4) / px
    uv = o.data.uv_layers.active or o.data.uv_layers.new(name='UVMap'); uv.name = 'UVMap'
    for l in uv.data: l.uv = (u, v)
    o.data.materials.clear(); o.data.materials.append(P)
    mw = o.matrix_world.copy(); gs = {}
    for vert in o.data.vertices:
        for name, w in weights(o, mw @ vert.co).items():
            if name not in gs: gs[name] = o.vertex_groups.new(name=name)
            gs[name].add([vert.index], w, 'REPLACE')
    o['mw'] = [x for r in mw for x in r]
for o in objs:
    m = Matrix([list(o['mw'])[k:k + 4] for k in (0, 4, 8, 12)]); o.parent = None; o.data.transform(Matrix.Scale(SCALE, 4) @ m); o.matrix_world = Matrix.Identity(4)
    if m.determinant() < 0: o.data.flip_normals()
bpy.ops.object.select_all(action='DESELECT')
for o in objs: o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join()
body = bpy.context.view_layer.objects.active; body.name = body.data.name = 'RoachyBody'
for o in [o for o in S.objects if o.type == 'EMPTY']: bpy.data.objects.remove(o)
arm = bpy.data.armatures.new('Rig'); rig = bpy.data.objects.new('RoachyRig', arm); S.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
for name, (parent, at) in bones.items():
    e = arm.edit_bones.new(name); e.head = at * SCALE; e.tail = e.head + Vector((0, 0, .004)); e.roll = 0
    if parent: e.parent = arm.edit_bones[parent]
bpy.ops.object.mode_set(mode='OBJECT')
body.parent = rig; body.modifiers.new('Rig', 'ARMATURE').object = rig
tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
bpy.ops.export_scene.gltf(filepath=out_glb, export_format='GLB', export_image_format='AUTO', export_animations=False, export_influence_nb=4)
print('ROACHY tris', tris, 'bones', len(bones), 'loose', sum(1 for v in body.data.vertices if not v.groups))

# ---- look check: rest pose and a stretched pose that shows bad weights ----
exec(open(os.path.join(os.path.dirname(SCRIPT), 'studio.py')).read())
shoot(png, (0, 0, .085), .62, [(25, 12), (200, 12)], 480, 85)
def turn(n, x, y, z):
    q = rig.pose.bones[n]; q.rotation_mode = 'XYZ'; q.rotation_euler = [math.radians(v) for v in (x, y, z)]
for L, s in (('L', -1), ('R', 1)):
    for i in range(1, 6): turn('Feeler_%s%d' % (L, i), 14, 0, 10 * s)
    turn('ArmTop_%s1' % L, 0, 0, 60 * s); turn('ArmTop_%s2' % L, 0, 0, 40 * s); turn('ArmLow_%s1' % L, 0, 0, 30 * s); turn('Leg_%s1' % L, 30 * s, 0, 0); turn('Leg_%s2' % L, -20 * s, 0, 0); turn('Wing_' + L, 0, 0, 25 * s)
turn('Chest', 12, 0, 8); turn('Head', -10, 15, -8); rig.pose.bones['Gaze'].location = (.0016, 0, 0)
for l in [o for o in S.objects if o.type in ('LIGHT', 'CAMERA')]: bpy.data.objects.remove(l)
shoot(png.replace('.png', '_pose.png'), (0, 0, .085), .62, [(25, 12)], 480, 85)
