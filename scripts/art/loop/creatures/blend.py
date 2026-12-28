import bpy,math
bpy.ops.wm.read_factory_settings(use_empty=True)
for f,n,x in(('/tmp/mon/page/ghost.glb','Стоящий',-.8),('/tmp/mon/page/monster.glb','Тощий',.8)):
    a=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=f);new=[o for o in bpy.data.objects if o not in a];c=bpy.data.collections.new(n);bpy.context.scene.collection.children.link(c)
    for o in new:
        for k in list(o.users_collection):k.objects.unlink(o)
        c.objects.link(o)
        if o.parent is None:o.location.x+=x
        if 'far' in o.name:o.hide_viewport=o.hide_render=True
    print(n,[(o.type,o.name,len(o.data.vertices) if o.type=='MESH' else '') for o in new])
print('actions',[ (a.name,tuple(round(v) for v in a.frame_range)) for a in bpy.data.actions]);bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath='/tmp/mon/monsters.blend',compress=True)
