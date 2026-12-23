# blender -b -P roachy_light.py -- MASCOT_SCRIPT OUT_GLB RENDER_PNG
# Lighter copy of the mascot: same shapes and pivots, fewer triangles, one palette material.
# The original script and files are only read, never written.
import bpy, sys, re, math, os
from mathutils import Vector, Matrix
src, out_glb, png = sys.argv[sys.argv.index('--') + 1:][:3]
code = open(src, encoding='utf-8').read().split('ROOT.location.z = .005')[0]
code = re.sub(r'seg=(\d+)\)', lambda m: 'seg=%d)' % {192: 88, 128: 64, 48: 20, 32: 16, 24: 10, 16: 6}.get(int(m[1]), int(m[1])), code)
code = code.replace('hoodshape, 160)', 'hoodshape, 112)').replace('range(48)', 'range(24)').replace('/ 48 for i', '/ 24 for i')
code = code.replace('n=10, seg=14)', 'n=5, seg=8)').replace('LIMB, a, 12)', 'LIMB, a, 6, 7)')
sys.argv = ['x', '--', os.path.dirname(out_glb), 'none', '1', '64']
exec(compile(code, src, 'exec'))

mats = [m for m in bpy.data.materials if m.node_tree]
def val(m, k): return next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs[k].default_value
N = 8; px = 8 * N
base = bpy.data.images.new('RoachyPalette', px, px); orm = bpy.data.images.new('RoachyRough', px, px); orm.colorspace_settings.name = 'Non-Color'
def srgb(x): return 1.055 * x ** (1 / 2.4) - .055 if x > .0031308 else 12.92 * x
A = [0.0] * (px * px * 4); B = [1.0] * (px * px * 4)
for i, m in enumerate(mats):
    c = [srgb(v) for v in list(val(m, 'Base Color'))[:3]]
    if m.name == 'Eye': c = [.16, .09, .07]          # pure black would be see-through on the display
    r = max(.3, val(m, 'Roughness'))
    cx, cy = i % N, i // N
    for y in range(8):
        for x in range(8):
            k = ((cy * 8 + y) * px + cx * 8 + x) * 4
            A[k:k + 4] = c + [1]; B[k:k + 4] = [1, r, 0, 1]
base.pixels = A; orm.pixels = B; base.pack(); orm.pack()
P = bpy.data.materials.new('Roachy'); P.use_nodes = True
nt = P.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
t = nt.nodes.new('ShaderNodeTexImage'); t.image = base; t.interpolation = 'Closest'; nt.links.new(t.outputs[0], b.inputs['Base Color'])
t2 = nt.nodes.new('ShaderNodeTexImage'); t2.image = orm; t2.interpolation = 'Closest'; sep = nt.nodes.new('ShaderNodeSeparateColor')
nt.links.new(t2.outputs[0], sep.inputs[0]); nt.links.new(sep.outputs[1], b.inputs['Roughness'])

def group_of(o):
    n = o.name
    if n.split('_')[0] in ('Eye', 'Iris', 'Shine', 'ShineSmall'): return ('Eyes', o.parent, Vector((0, -.6, hz + .03)))
    if n in ('Mouth', 'Tongue'): return ('Smile', o.parent, Vector((0, -.62, hz - .17)))
    return (o.parent.name.replace('_pivot', '') + '_mesh', o.parent, Vector((0, 0, 0)))
bpy.context.view_layer.update()
groups = {}
for o in [o for o in S.objects if o.type == 'MESH']:
    i = mats.index(o.data.materials[0]); u = ((i % N) * 8 + 4) / px; v = ((i // N) * 8 + 4) / px
    uv = o.data.uv_layers.active or o.data.uv_layers.new(name='UVMap')
    for l in uv.data: l.uv = (u, v)
    uv.name = 'UVMap'; o.data.materials.clear(); o.data.materials.append(P)
    g = group_of(o); groups.setdefault(g[0], (g[1], g[2], []))[2].append(o)
for name, (parent, origin, objs) in groups.items():
    inv = (parent.matrix_world @ Matrix.Translation(origin)).inverted()
    for o in objs:
        mw = o.matrix_world.copy(); o.parent = None; o.data.transform(inv @ mw); o.matrix_world = Matrix.Identity(4)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    j = bpy.context.view_layer.objects.active; j.name = name; j.data.name = name; j.parent = parent; j.matrix_parent_inverse = Matrix.Identity(4); j.location = origin; j.rotation_mode = 'XYZ'; j.rotation_euler = (0, 0, 0)
ROOT.scale = (.056,) * 3          # 20 cm with feelers, authored in metres
tris = sum(len(p.vertices) - 2 for o in S.objects if o.type == 'MESH' for p in o.data.polygons)
bpy.ops.export_scene.gltf(filepath=out_glb, export_format='GLB', export_image_format='AUTO')
print('ROACHY tris', tris, 'meshes', len(groups))

exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'studio.py')).read())
shoot(png, (0, 0, .085), .62, [(25, 12), (200, 12)], 480, 85)
