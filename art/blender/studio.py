# Small look-check renderer shared by the model scripts. shoot(path, centre, distance, [(yaw, pitch)], size, lens)
def shoot(path, centre, dist, views, size=480, lens=85, bg=(.10, .20, .19)):
    import bpy, math, os
    from mathutils import Vector
    s = bpy.context.scene; k = dist / .62
    def lamp(loc, e, sz, col):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = e * k * k; l.size = sz * k; l.color = col
        o = bpy.data.objects.new('l', l); s.collection.objects.link(o); o.location = Vector(centre) + Vector(loc) * k
        o.rotation_euler = (Vector(centre) - o.location).to_track_quat('-Z', 'Y').to_euler()
    lamp((-.4, -.45, .6), 7, .35, (1, .96, .9)); lamp((.45, .5, .4), 9, .2, (1, .68, .3)); lamp((.5, -.3, .3), 2.5, .4, (.8, .9, 1))
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (*bg, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .8
    c = bpy.data.cameras.new('c'); c.lens = lens; c.clip_start = .001; co = bpy.data.objects.new('c', c); s.collection.objects.link(co); s.camera = co
    s.render.engine = 'BLENDER_EEVEE'; s.eevee.taa_render_samples = 24; s.render.resolution_x = s.render.resolution_y = size
    s.view_settings.view_transform = 'Standard'
    for i, (yaw, pitch) in enumerate(views):
        a, b = math.radians(yaw), math.radians(pitch)
        co.location = Vector(centre) + Vector((math.sin(a) * math.cos(b), -math.cos(a) * math.cos(b), math.sin(b))) * dist
        co.rotation_euler = (Vector(centre) - co.location).to_track_quat('-Z', 'Y').to_euler()
        s.render.filepath = path.replace('.png', '_%d.png' % i); bpy.ops.render.render(write_still=True)
