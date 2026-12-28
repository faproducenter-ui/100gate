# The hero as others see him: one figure standing, one asleep at the wheel; one small picture for both.
import bpy,sys,os,math
from mathutils import Matrix,Quaternion,Vector
S=os.path.dirname(os.path.abspath(__file__));SIZE=1024
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=S+'/alexei-raw.glb')
arm=next(o for o in bpy.data.objects if o.type=='ARMATURE');sc=bpy.context.scene
for o in list(bpy.data.objects):
    if o.name=='Icosphere':bpy.data.objects.remove(o)
parts=[o for o in bpy.data.objects if o.type=='MESH']
arm.animation_data_create();arm.animation_data.action=None
def turn(b,axis,deg):
    # about a world axis through the bone's head
    p=arm.pose.bones[b];bpy.context.view_layer.update();h=(arm.matrix_world@p.matrix).translation
    M=Matrix.Translation(h)@Matrix.Rotation(math.radians(deg),4,axis)@Matrix.Translation(-h)
    p.matrix=arm.matrix_world.inverted()@(M@(arm.matrix_world@p.matrix));bpy.context.view_layer.update()
def reset():
    for p in arm.pose.bones:p.matrix_basis=Matrix()
    bpy.context.view_layer.update()
def snap(name):
    dg=bpy.context.evaluated_depsgraph_get();out=[]
    for o in parts:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg),depsgraph=dg);me.transform(o.matrix_world);n=bpy.data.objects.new(name+'_'+o.name,me);sc.collection.objects.link(n)
        k=len(me.polygons);want={70768:5200,6272:1500,4120:700,4164:1700}.get(k)
        bpy.context.view_layer.objects.active=n;n.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=.00005);bpy.ops.object.mode_set(mode='OBJECT')
        if k==70768:
            import bmesh
            H=P('head');hands=[P('hand_l'),P('hand_r')];bm=bmesh.new();bm.from_mesh(me)
            tip=[P('middle_03_l'),P('middle_03_r')]
            bmesh.ops.delete(bm,geom=[v for v in bm.verts if not(v.co.z>H.z-.17 and abs(v.co.x)<.14) and min((v.co-(a+b)/2).length for a,b in zip(hands,tip))>.125],context='VERTS');bm.to_mesh(me);bm.free()
            m=n.modifiers.new('d','DECIMATE');m.ratio=min(1,8200/len(me.polygons));bpy.ops.object.modifier_apply(modifier='d');print('HEAD',len(me.polygons))
        elif want:
            m=n.modifiers.new('d','DECIMATE');m.ratio=want/k;bpy.ops.object.modifier_apply(modifier='d')
        n.select_set(False);out.append(n)
    for o in bpy.data.objects:o.select_set(o in out)
    bpy.context.view_layer.objects.active=out[0];bpy.ops.object.join();r=out[0];r.name=r.data.name=name;bpy.ops.object.shade_smooth();return r
P=lambda b:(arm.matrix_world@arm.pose.bones[b].head)
reset();print('POSE',{b:[round(x,2) for x in P(b)] for b in['pelvis','head','upperarm_l','lowerarm_l','hand_l','hand_r','thigh_l','calf_l','foot_l','ball_l']})
X,Y,Z=Vector((1,0,0)),Vector((0,1,0)),Vector((0,0,1))
# standing: the arms hang
def hang(s,sg):
    a,b,c=P('upperarm_'+s),P('lowerarm_'+s),P('hand_'+s)
    for bone,p,q,to in(('upperarm_'+s,a,b,Vector((sg*.16,.02,-1))),('lowerarm_'+s,None,None,Vector((sg*.05,-.16,-1)))):
        p=P(bone);q=P({'upperarm_':'lowerarm_','lowerarm_':'hand_'}[bone[:-1]]+s);d=(q-p).normalized();r=d.rotation_difference(to.normalized());ax,an=r.to_axis_angle();turn(bone,ax,math.degrees(an))
def aim(bone,nxt,to):
    d=(P(nxt)-P(bone)).normalized();ax,an=d.rotation_difference(Vector(to).normalized()).to_axis_angle();turn(bone,ax,math.degrees(an))
FRAME={}
e=next(o for o in parts if len(o.data.polygons)==172);c=sum((e.matrix_world@v.co for v in e.data.vertices),Vector())/len(e.data.vertices);EYEZ=(c-P('head')).z;print('POSE eye',c-P('head'),max((e.matrix_world@v.co).x for v in e.data.vertices))
sl=1 if P('upperarm_l').x>0 else -1
for s,g in(('l',sl),('r',-sl)):hang(s,g)
turn('head',X,-6);FRAME['stand']=(tuple(P('head')),math.radians(-6));stand=snap('stand')
reset()
for s,g in(('l',sl),('r',-sl)):
    aim('thigh_'+s,'calf_'+s,(g*.10,-1,-.05));aim('calf_'+s,'foot_'+s,(0,-.45,-1));aim('upperarm_'+s,'lowerarm_'+s,(g*.22,-.62,-.72));aim('lowerarm_'+s,'hand_'+s,(-g*.12,-1,.10))
turn('spine_01',X,-8);turn('neck_01',X,13);turn('head',X,15);FRAME['sit']=(tuple(P('head')),math.radians(20));sit=snap('sit')
for o in parts:bpy.data.objects.remove(o)
# one picture
for o in(stand,sit):
    uv=o.data.uv_layers.new(name='Atlas')
stand.select_set(True);sit.select_set(False);bpy.context.view_layer.objects.active=stand;stand.data.uv_layers.active=stand.data.uv_layers['Atlas']
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.003);bpy.ops.object.mode_set(mode='OBJECT')
# the same cuts for the other one: both were thinned in the same way, or it gets its own half
same=len(stand.data.loops)==len(sit.data.loops);print('SAME',same,len(stand.data.polygons),len(sit.data.polygons))
bpy.context.view_layer.objects.active=sit;sit.select_set(True);stand.select_set(False);sit.data.uv_layers.active=sit.data.uv_layers['Atlas'];bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.003);bpy.ops.object.mode_set(mode='OBJECT')
for o,x in((stand,0),(sit,.5)):
    for l in o.data.uv_layers['Atlas'].data:l.uv.x=l.uv.x*.5+x
img=bpy.data.images.new('self',SIZE*2,SIZE);mats=set()
for o in(stand,sit):
    for s in o.material_slots:
        m=s.material
        if m in mats:continue
        mats.add(m);nt=m.node_tree;n=nt.nodes.new('ShaderNodeTexImage');n.image=img;nt.nodes.active=n;n.select=True
        b=next(x for x in nt.nodes if x.type=='BSDF_PRINCIPLED');b.inputs['Metallic'].default_value=0
        # the material must read its own UV, not the new one
        for t in[x for x in nt.nodes if x.type=='TEX_IMAGE' and x is not n]:
            if not t.inputs['Vector'].is_linked:
                u=nt.nodes.new('ShaderNodeUVMap');u.uv_map=o.data.uv_layers[0].name;nt.links.new(u.outputs[0],t.inputs['Vector'])
def dye(m,kind):
    nt=m.node_tree;b=next(x for x in nt.nodes if x.type=='BSDF_PRINCIPLED');i=b.inputs['Base Color'];src=i.links[0].from_socket if i.links else None
    def math_(op,a,bv,c=None):
        n=nt.nodes.new('ShaderNodeMath');n.operation=op;n.use_clamp=False
        for q,v in zip(n.inputs,(a,bv,c)):
            if v is None:continue
            if hasattr(v,'links'):nt.links.new(v,q)
            else:q.default_value=v
        return n.outputs[0]
    def mix(f,a,c):
        n=nt.nodes.new('ShaderNodeMix');n.data_type='RGBA';n.clamp_factor=True;q=[x for x in n.inputs if x.enabled];nt.links.new(f,q[0]);nt.links.new(a,q[1]);
        if hasattr(c,'links'):nt.links.new(c,q[2])
        else:q[2].default_value=c
        return next(x for x in n.outputs if x.enabled)
    if kind=='cloth':
        g=nt.nodes.new('ShaderNodeRGBToBW');nt.links.new(src,g.inputs[0]);k=math_('MULTIPLY',g.outputs[0],1.0);c=nt.nodes.new('ShaderNodeCombineColor')
        for q,v in zip(c.inputs,(.55,.60,.54)):nt.links.new(math_('MULTIPLY',k,v),q)
        nt.links.new(c.outputs[0],i);return
    geo=nt.nodes.new('ShaderNodeNewGeometry');sep=nt.nodes.new('ShaderNodeSeparateXYZ');nt.links.new(geo.outputs['Position'],sep.inputs[0]);x,y,z=sep.outputs
    nz=nt.nodes.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=90;w=math_('MULTIPLY',math_('SUBTRACT',nz.outputs[0],.5),.05)
    return math_,mix,src,i,(x,y,z),w,nt
sc.render.engine='CYCLES';sc.cycles.samples=8;sc.render.bake.use_pass_direct=False;sc.render.bake.use_pass_indirect=False;sc.render.bake.margin=6
HEADS={}
skins=[m for m in mats if 'Skin' in ' '.join(t.image.name for t in m.node_tree.nodes if t.type=='TEX_IMAGE' and t.image)]
for m in mats:
    names=' '.join(t.image.name for t in m.node_tree.nodes if t.type=='TEX_IMAGE' and t.image)
    if 'shirt' in names:dye(m,'cloth')
EYE=EYEZ
for m in mats:
    if 'eye' in ' '.join(t.image.name for t in m.node_tree.nodes if t.type=='TEX_IMAGE' and t.image):
        b=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED');[m.node_tree.links.remove(l) for l in list(b.inputs['Base Color'].links)];b.inputs['Base Color'].default_value=(.44,.25,.18,1)
print('SKIN',[m.name for m in skins],'EYE',[m.name for m in mats if 'eye' in ' '.join(t.image.name for t in m.node_tree.nodes if t.type=='TEX_IMAGE' and t.image)])
hair=[]
for m in skins:
    math_,mix,src,inp,(x,y,z),w,nt=dye(m,'skin')
    # the frame of the head is handed over before each bake: where it is and how far it is bent
    at=nt.nodes.new('ShaderNodeCombineXYZ');vm=nt.nodes.new('ShaderNodeVectorMath');vm.operation='SUBTRACT';geo=next(n for n in nt.nodes if n.type=='NEW_GEOMETRY');nt.links.new(geo.outputs['Position'],vm.inputs[0]);nt.links.new(at.outputs[0],vm.inputs[1])
    rot=nt.nodes.new('ShaderNodeVectorRotate');rot.rotation_type='X_AXIS';nt.links.new(vm.outputs[0],rot.inputs['Vector']);sp=nt.nodes.new('ShaderNodeSeparateXYZ');nt.links.new(rot.outputs[0],sp.inputs[0]);X_,Y_,Z_=sp.outputs
    # the line of the hair: high over the brow, down behind the ears
    line=math_('ADD',math_('ADD',math_('MULTIPLY',Y_,-1.15),.055),w);line=math_('MINIMUM',line,.145);line=math_('MAXIMUM',line,.0)
    f=math_('MULTIPLY',math_('SUBTRACT',Z_,line),90.);col=mix(f,src,(.022,.016,.012,1))
    # the lids: a patch of skin over each eye, the lashes a dark line under it
    ax=math_('SUBTRACT',math_('ABSOLUTE',X_,0),.0315);
    e=math_('ADD',math_('POWER',math_('ABSOLUTE',math_('DIVIDE',ax,.021),0),2.),math_('POWER',math_('ABSOLUTE',math_('DIVIDE',math_('SUBTRACT',Z_,EYE),.0125),0),2.))
    lid=math_('MULTIPLY',math_('SUBTRACT',1.15,e),4.);lid=math_('MULTIPLY',lid,math_('LESS_THAN',Y_,-.05));col=mix(lid,col,(.50,.29,.21,1))
    lash=math_('SUBTRACT',1.,math_('ABSOLUTE',math_('DIVIDE',math_('SUBTRACT',math_('SUBTRACT',Z_,EYE-.0052),math_('MULTIPLY',math_('MULTIPLY',ax,ax),14.)),.0016),0));lash=math_('MULTIPLY',lash,math_('LESS_THAN',math_('ABSOLUTE',ax,0),.0155));lash=math_('MULTIPLY',lash,math_('LESS_THAN',Y_,-.05));col=mix(lash,col,(.03,.018,.014,1))
    hair.append((nt,at,rot,inp,col,mix,math_,(X_,Y_,Z_)))
    nt.links.new(col,inp)
for i,o in enumerate((stand,sit)):
    for nt,at,rot,inp,col,mix,math_,(X_,Y_,Z_) in hair:
        h,tilt=FRAME[o.name]
        for q,v in zip(at.inputs,h):q.default_value=v
        rot.inputs['Angle'].default_value=-tilt
    for x in(stand,sit):x.select_set(x is o)
    bpy.context.view_layer.objects.active=o;o.data.uv_layers['Atlas'].active_render=False;bpy.ops.object.bake(type='DIFFUSE',use_clear=i==0)
img.scale(1024,512);img.filepath_raw=S+'/self.png';img.file_format='PNG';img.save()
nm=bpy.data.materials.new('self');nm.use_nodes=True;b=next(x for x in nm.node_tree.nodes if x.type=='BSDF_PRINCIPLED');t=nm.node_tree.nodes.new('ShaderNodeTexImage');t.image=img;nm.node_tree.links.new(t.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.85
for o in(stand,sit):
    o.data.materials.clear();o.data.materials.append(nm)
    for f in o.data.polygons:f.material_index=0
    for n in[u.name for u in o.data.uv_layers if u.name!='Atlas']:o.data.uv_layers.remove(o.data.uv_layers[n])
bpy.data.objects.remove(arm)
for o in bpy.data.objects:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=S+'/self.glb',export_format='GLB',use_selection=True,export_yup=True,export_image_format='WEBP',export_image_quality=80,export_animations=False)
# pictures
sc.render.engine='BLENDER_EEVEE_NEXT';w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.5,.5,.5,1);L=bpy.data.lights.new('s','SUN');L.energy=2;lo=bpy.data.objects.new('s',L);lo.rotation_euler=(.9,0,.5);sc.collection.objects.link(lo)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));sc.collection.objects.link(cam);sc.camera=cam;sc.render.resolution_x=sc.render.resolution_y=600
sit.location.x=1.3
for i,(e,a) in enumerate((((.6,-4.2,1.2),(.6,0,.9)),((1.3,-.95,1.55),(1.3,0,1.45)))):
    cam.location=e;cam.rotation_euler=(Vector(a)-Vector(e)).to_track_quat('-Z','Y').to_euler();sc.render.filepath=S+f'/self-{i}.jpg';sc.render.image_settings.file_format='JPEG';bpy.ops.render.render(write_still=True)
print('SIZE',os.path.getsize(S+'/self.glb')//1024)
