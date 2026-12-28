"""Shared workshop for the props of the hundred gates (section 9 of docs/specs/GATE-100-DESIGN.md).

A prop is a list of parts. Every part is made twice: a detailed mesh (round bevels, screws, lettering, dents) and a light one
for the game. The detailed one is baked onto the light one: colour, normals, roughness, metal, and the shading of the whole.
Z is up, the front looks at -Y, metres. Run through Blender: blender -b -P scripts/art/loop/<set>.py -- [names]
"""
import bpy,bmesh,math,os,random
from mathutils import Vector,Matrix
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
TEX=os.path.join(ROOT,'public/assets/zone/tex')
# PT Sans Narrow (OFL): the package fonts-paratype on GitHub; Arial Narrow where it is made on Windows
import glob
FONT=next(iter(glob.glob('/usr/share/fonts/**/PTN77F.ttf',recursive=True)+glob.glob('C:/Windows/Fonts/arialnb.ttf')))

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.render.engine='CYCLES';s.unit_settings.system='METRIC'
    p=bpy.context.preferences.addons['cycles'].preferences
    for k in() if os.environ.get('BAKE_CPU') else('OPTIX','CUDA'):
        try:
            p.compute_device_type=k;p.get_devices()
            for d in p.devices:d.use=d.type==k
            if any(d.use for d in p.devices):s.cycles.device='GPU';break
        except TypeError:pass
    s.cycles.use_denoising=False;s.world=bpy.data.worlds.new('w');s.world.use_nodes=True;return s

# ---------------------------------------------------------------- materials: each keeps the sockets that are baked
class N:
    def __init__(s,name):
        s.m=bpy.data.materials.new(name);s.m.use_nodes=True;s.t=s.m.node_tree;s.t.nodes.clear()
    def n(s,k,**kw):
        o=s.t.nodes.new(k)
        for a,v in kw.items():setattr(o,a,v)
        return o
    def link(s,a,b):s.t.links.new(a,b)
    def val(s,x,sock):
        if isinstance(x,(int,float)):sock.default_value=x
        elif isinstance(x,tuple):sock.default_value=(*x,1) if len(x)==3 else x
        else:s.link(x,sock)
    def math(s,op,a,b=0,c=0,clamp=False):
        o=s.n('ShaderNodeMath',operation=op,use_clamp=clamp)
        for i,x in enumerate((a,b,c)):s.val(x,o.inputs[i])
        return o.outputs[0]
    def step(s,x,a,b):
        o=s.n('ShaderNodeMapRange',interpolation_type='SMOOTHSTEP');s.val(x,o.inputs[0]);s.val(a,o.inputs[1]);s.val(b,o.inputs[2]);return o.outputs[0]
    def mix(s,f,a,b):
        o=s.n('ShaderNodeMix',data_type='RGBA');s.val(f,o.inputs[0]);s.val(a,o.inputs[6]);s.val(b,o.inputs[7]);return o.outputs[2]
    def noise(s,scale,detail=4,rough=.55,stretch=(1,1,1),seed=0):
        c=s.n('ShaderNodeTexCoord');m=s.n('ShaderNodeMapping');m.inputs['Scale'].default_value=stretch;m.inputs['Location'].default_value=(seed*3.7,seed*1.9,seed*5.3)
        s.link(c.outputs['Object'],m.inputs[0]);o=s.n('ShaderNodeTexNoise');s.link(m.outputs[0],o.inputs['Vector']);o.inputs['Scale'].default_value=scale;o.inputs['Detail'].default_value=detail;o.inputs['Roughness'].default_value=rough;return o.outputs[0]
    def edge(s,r):
        """1 where the surface turns within r metres: where paint is knocked off"""
        b=s.n('ShaderNodeBevel',samples=4);b.inputs[0].default_value=r;g=s.n('ShaderNodeNewGeometry');d=s.n('ShaderNodeVectorMath',operation='DOT_PRODUCT');s.link(b.outputs[0],d.inputs[0]);s.link(g.outputs['True Normal'],d.inputs[1]);return s.step(d.outputs['Value'],.992,.90)
    def cavity(s,d):
        o=s.n('ShaderNodeAmbientOcclusion',samples=8);o.inputs['Distance'].default_value=d;return s.math('SUBTRACT',1,o.outputs['AO'],clamp=True)
    def up(s):
        g=s.n('ShaderNodeNewGeometry');x=s.n('ShaderNodeSeparateXYZ');s.link(g.outputs['Normal'],x.inputs[0]);return x.outputs[2]
    def done(s,color,rough,metal,bump=None,depth=.0004):
        p=s.n('ShaderNodeBsdfPrincipled');out=s.n('ShaderNodeOutputMaterial');s.val(color,p.inputs['Base Color']);s.val(rough,p.inputs['Roughness']);s.val(metal,p.inputs['Metallic'])
        if bump is not None:
            b=s.n('ShaderNodeBump');b.inputs['Distance'].default_value=depth;s.link(bump,b.inputs['Height']);s.link(b.outputs[0],p.inputs['Normal'])
        s.link(p.outputs[0],out.inputs[0]);e=s.n('ShaderNodeEmission',name='bake');s.m['ch']=0;s.src={'color':color,'rough':rough,'metal':metal};s.p=p;s.out=out;s.e=e;ALL.append(s);return s.m
    def show(s,ch):
        if ch is None:s.link(s.p.outputs[0],s.out.inputs[0]);return
        for l in list(s.e.inputs[0].links):s.t.links.remove(l)
        v=s.src[ch]
        if isinstance(v,(int,float)):s.e.inputs[0].default_value=(v,v,v,1)
        else:s.val(v,s.e.inputs[0])
        s.link(s.e.outputs[0],s.out.inputs[0])
ALL=[]
def lin(h):
    c=[((h>>k)&255)/255 for k in(16,8,0)];return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)
def paint(name,hexc,wear=1.,rust=1.,rough=.55,edge=.012,seed=0,scale=1.):
    """old enamel on sheet steel left in the rain for years: knocked off along the edges and in patches, rust in the chips and
    running down from them, chalky where the sun was, dirt in the corners and along the bottom"""
    k=N(name);c=lin(hexc);big=k.noise(2.6/scale,5,.6,seed=seed);mid=k.noise(9/scale,7,.68,seed=seed+5);fine=k.noise(38/scale,6,.62,seed=seed+1);tiny=k.noise(210/scale,3,.6,seed=seed+2);run=k.noise(16/scale,6,.62,(1,1,.07),seed+3)
    base=k.mix(k.step(big,.36,.64),tuple(x*.62 for x in c),tuple(min(1,x*1.12+.012) for x in c));base=k.mix(k.math('MULTIPLY',k.step(fine,.50,.68),.35),base,tuple(x*.45+.02 for x in c))
    e=k.edge(edge);w=k.math('ADD',k.math('MULTIPLY',e,.24*wear),k.math('ADD',k.math('MULTIPLY',mid,.62),k.math('ADD',k.math('MULTIPLY',fine,.22),k.math('MULTIPLY',big,.16))))
    t=.640-.035*wear;chip=k.step(w,t,t+.022);halo=k.step(w,t-.085,t+.01)
    ru=k.mix(k.step(tiny,.35,.68),lin(0x24110a),lin(0x6b3318));ru=k.mix(k.step(fine,.54,.70),ru,lin(0x9a5426))
    cav=k.cavity(.03);dirt=k.math('MULTIPLY',k.step(cav,.10,.70),k.math('ADD',.50,k.math('MULTIPLY',fine,.7)),clamp=True)
    streak=k.math('MULTIPLY',k.step(run,.50,.68),k.math('MULTIPLY',k.step(mid,.42,.62),.75*rust))
    col=k.mix(streak,base,lin(0x54290f));col=k.mix(k.math('MULTIPLY',halo,.60*rust),col,lin(0x4a2412));col=k.mix(dirt,col,lin(0x15120d));col=k.mix(chip,col,ru)
    r=k.math('ADD',rough-.12,k.math('MULTIPLY',fine,.30));r=k.math('MAXIMUM',r,k.math('MULTIPLY',chip,.90));r=k.math('MAXIMUM',r,k.math('MULTIPLY',dirt,.9))
    h=k.math('SUBTRACT',k.math('MULTIPLY',tiny,.18),k.math('MULTIPLY',chip,.9))
    return k.done(col,r,k.math('MULTIPLY',chip,.25),h,.0006*scale)
def metal(name,hexc,rough=.38,dirt=.8,tarnish=0x2a2118,seed=0,scale=1.,brushed=(1,1,1)):
    k=N(name);c=lin(hexc);a=k.noise(26/scale,6,.65,brushed,seed);b=k.noise(170/scale,4,.6,seed=seed+1);cav=k.cavity(.006*scale);e=k.edge(.002*scale)
    d=k.math('ADD',k.math('MULTIPLY',k.step(cav,.05,.6),dirt),k.math('MULTIPLY',k.step(a,.48,.74),.6*dirt),clamp=True);d=k.math('SUBTRACT',d,k.math('MULTIPLY',e,.5),clamp=True)
    col=k.mix(d,k.mix(k.step(b,.3,.7),tuple(x*.86 for x in c),c),lin(tarnish));return k.done(col,k.math('ADD',k.math('ADD',rough-.08,k.math('MULTIPLY',a,.18)),k.math('MULTIPLY',d,.42),clamp=True),k.math('SUBTRACT',1,k.math('MULTIPLY',d,.55)),b,.0001*scale)
def copper(name,seed=0,scale=1.):
    """contacts that have lain about for years: brown with tarnish, green in the corners, scratched bright where they rubbed"""
    k=N(name);a=k.noise(34/scale,6,.65,seed=seed);b=k.noise(150/scale,4,.6,seed=seed+1);t=k.noise(420/scale,3,.6,seed=seed+2);cav=k.cavity(.006*scale);e=k.edge(.0016*scale)
    col=k.mix(k.step(a,.34,.66),lin(0x2b1f19),lin(0x5b4234));col=k.mix(k.math('MULTIPLY',k.step(b,.50,.70),.55),col,lin(0x1b120d))
    g=k.step(k.math('ADD',k.math('MULTIPLY',cav,.55),k.math('ADD',k.math('MULTIPLY',a,.34),k.math('MULTIPLY',b,.30))),.405,.52);col=k.mix(k.math('MULTIPLY',g,.70),col,k.mix(k.step(t,.35,.65),lin(0x3c5f52),lin(0x7d9b86)))
    s=k.math('MAXIMUM',k.step(k.noise(190/scale,2,.5,(.05,1,1),seed+4),.655,.70),k.step(k.noise(240/scale,2,.5,(1,.06,.7),seed+5),.685,.72));s=k.math('MAXIMUM',k.math('MULTIPLY',s,.8),k.math('MULTIPLY',k.step(k.math('ADD',k.math('MULTIPLY',e,.5),k.math('MULTIPLY',b,.6)),.52,.66),.75));s=k.math('MULTIPLY',s,k.math('SUBTRACT',1,k.math('MULTIPLY',g,.7)))
    col=k.mix(s,col,lin(0xa5785c));r=k.math('ADD',.40,k.math('ADD',k.math('MULTIPLY',b,.25),k.math('SUBTRACT',k.math('MULTIPLY',g,.30),k.math('MULTIPLY',s,.16))),clamp=True)
    return k.done(col,r,k.math('SUBTRACT',k.math('ADD',.34,k.math('MULTIPLY',s,.6)),k.math('MULTIPLY',g,.34),clamp=True),k.math('SUBTRACT',k.math('ADD',k.math('MULTIPLY',t,.3),k.math('MULTIPLY',g,.5)),k.math('MULTIPLY',s,.5)),.00010*scale)
def plastic(name,hexc,rough=.42,seed=0,scale=1.,dust=0x6a6252,wear=.5):
    k=N(name);c=lin(hexc);a=k.noise(30/scale,6,.6,seed=seed);b=k.noise(260/scale,3,.6,seed=seed+1);e=k.edge(.0014*scale);cav=k.cavity(.006*scale)
    col=k.mix(k.math('MULTIPLY',k.step(a,.42,.74),.18),c,lin(dust));col=k.mix(k.math('MULTIPLY',e,wear*.5),col,tuple(min(1,x*1.7+.03) for x in c));col=k.mix(k.math('MULTIPLY',k.step(cav,.08,.6),.7),col,lin(0x0d0b08))
    return k.done(col,k.math('ADD',rough-.08,k.math('MULTIPLY',a,.24)),0,b,.00006*scale)
def ink(name,hexc,rough=.6,worn=.35,under=0xb9ae8c,seed=0,scale=1.):
    """printed or painted: letters that have rubbed off in places"""
    k=N(name);a=k.noise(70/scale,6,.7,seed=seed);return k.done(k.mix(k.math('MULTIPLY',k.step(a,.56,.70),worn),lin(hexc),lin(under)),rough,0)

def wood(name,hexc=None,wear=1.,along=(1,1,.05),seed=0):
    """boards: with hexc painted years ago, the paint has come off along the grain; without it bare and grey"""
    k=N(name);grain=k.noise(46,7,.7,along,seed);big=k.noise(2.4,5,.6,seed=seed+1);mid=k.noise(11,6,.65,tuple(max(x,.25) for x in along),seed+2);fine=k.noise(120,3,.6,along,seed+3);cav=k.cavity(.02)
    bare=k.mix(k.step(grain,.30,.70),lin(0x2f2820),lin(0x857a68));bare=k.mix(k.math('MULTIPLY',k.step(big,.45,.70),.5),bare,lin(0x4a4436));dirt=k.math('MULTIPLY',k.step(cav,.08,.65),.85,clamp=True)
    if hexc is None:return k.done(k.mix(dirt,bare,lin(0x14110c)),k.math('ADD',.62,k.math('MULTIPLY',grain,.25)),0,grain,.0012)
    c=lin(hexc);base=k.mix(k.step(big,.36,.64),tuple(x*.70 for x in c),tuple(min(1,x*1.12+.012) for x in c));base=k.mix(k.math('MULTIPLY',k.step(fine,.52,.66),.30),base,tuple(x*.45+.02 for x in c))
    e=k.edge(.010);w=k.math('ADD',k.math('MULTIPLY',e,.20*wear),k.math('ADD',k.math('MULTIPLY',mid,.55),k.math('ADD',k.math('MULTIPLY',grain,.32),k.math('MULTIPLY',big,.14))));t=.625-.035*wear;chip=k.step(w,t,t+.018)
    col=k.mix(chip,base,bare);col=k.mix(dirt,col,lin(0x15120d));h=k.math('SUBTRACT',k.math('MULTIPLY',grain,.45),k.math('MULTIPLY',chip,.6));return k.done(col,k.math('ADD',.50,k.math('MULTIPLY',chip,.32)),0,h,.0012)
def veneer(name,dark,light,rough=.34,seed=0,along=(.045,1,1),wear=1.):
    """varnished veneer of office furniture: long figure of the wood, cloudy varnish, pale worn edges, stains and scratches"""
    k=N(name);warp=k.noise(7,3,.5,tuple(max(x,.10) for x in along),seed);fig=k.noise(34,6,.62,along,seed+1);pore=k.noise(420,3,.6,along,seed+2);big=k.noise(1.7,4,.6,seed=seed+3);spot=k.noise(6.5,6,.7,seed=seed+4);scr=k.noise(150,2,.5,(.02,1,.4),seed+5);e=k.edge(.004);cav=k.cavity(.025)
    f=k.step(k.math('ADD',k.math('MULTIPLY',fig,.72),k.math('MULTIPLY',warp,.34)),.34,.70);col=k.mix(f,lin(dark),lin(light));col=k.mix(k.math('MULTIPLY',k.step(pore,.52,.70),.45),col,tuple(x*.4 for x in lin(dark)))
    col=k.mix(k.math('MULTIPLY',k.step(big,.42,.70),.30),col,tuple(x*.55 for x in lin(light)));st=k.math('MULTIPLY',k.step(spot,.60,.66),.45*wear);col=k.mix(st,col,tuple(x*.35 for x in lin(dark)))
    sc=k.math('MULTIPLY',k.step(scr,.66,.72),.5*wear);col=k.mix(sc,col,lin(0x9a8364));chip=k.step(k.math('ADD',k.math('MULTIPLY',e,.42*wear),k.math('MULTIPLY',spot,.6)),.60,.68);col=k.mix(chip,col,lin(0x8f7650));d=k.math('MULTIPLY',k.step(cav,.12,.75),.7,clamp=True);col=k.mix(d,col,lin(0x15110b))
    r=k.math('ADD',rough-.07,k.math('MULTIPLY',big,.22));r=k.math('MAXIMUM',r,k.math('MULTIPLY',k.math('MAXIMUM',chip,st),.72));return k.done(col,r,0,k.math('SUBTRACT',k.math('MULTIPLY',pore,.2),k.math('ADD',k.math('MULTIPLY',chip,.6),k.math('MULTIPLY',sc,.4))),.0004)
def cloth(name,hexc,seed=0,scale=1.):
    """coarse cloth or felt with dust and damp stains"""
    k=N(name);c=lin(hexc);wv=k.noise(700/scale,2,.6,seed=seed);big=k.noise(3.2/scale,6,.65,seed=seed+1);cav=k.cavity(.03*scale);col=k.mix(k.step(wv,.3,.7),tuple(x*.62 for x in c),tuple(min(1,x*1.25+.01) for x in c));col=k.mix(k.math('MULTIPLY',k.step(big,.50,.66),.55),col,tuple(x*.42 for x in c));col=k.mix(k.math('MULTIPLY',k.step(cav,.1,.7),.7,clamp=True),col,lin(0x12100c));return k.done(col,.93,0,wv,.0006*scale)

# ---------------------------------------------------------------- meshes
def link(o):bpy.context.scene.collection.objects.link(o);return o
def mesh(name,bm,mat,smooth=True):
    me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();me.materials.append(mat)
    for p in me.polygons:p.use_smooth=smooth
    return link(bpy.data.objects.new(name,me))
def bev(bm,r,seg,angle=.6):
    es=[e for e in bm.edges if e.is_manifold and e.calc_face_angle(0)>angle]
    if r and es:bmesh.ops.bevel(bm,geom=es,offset=r,offset_type='OFFSET',segments=seg,profile=.5,affect='EDGES',clamp_overlap=True)
def box_bm(w,d,h):
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.scale(bm,vec=(w,d,h),verts=bm.verts);return bm
def cyl_bm(r,h,seg,r2=None):
    bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r,radius2=r if r2 is None else r2,depth=h);return bm
def lathe_bm(prof,seg):
    bm=bmesh.new();vs=[bm.verts.new((r,0,z)) for r,z in prof];es=[bm.edges.new(p) for p in zip(vs,vs[1:])]
    bmesh.ops.spin(bm,geom=vs+es,cent=(0,0,0),axis=(0,0,1),angle=math.tau,steps=seg,use_duplicate=False);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-6);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);return bm
def tube_bm(pts,r,seg):
    """a rod bent along points"""
    cu=bpy.data.curves.new('t','CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=max(0,seg//4-1);cu.use_fill_caps=True;sp=cu.splines.new('POLY');sp.points.add(len(pts)-1)
    for q,p in zip(sp.points,pts):q.co=(*p,1)
    o=bpy.data.objects.new('t',cu);link(o);me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));bm=bmesh.new();bm.from_mesh(me);bpy.data.objects.remove(o);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-6);return bm
def text_bm(s,size,depth=.0004,font=FONT):
    cu=bpy.data.curves.new('x','FONT');cu.body=s;cu.size=size;cu.align_x='CENTER';cu.align_y='CENTER';cu.extrude=depth;cu.resolution_u=4;cu.font=bpy.data.fonts.load(font,check_existing=True)
    o=bpy.data.objects.new('x',cu);link(o);bpy.context.view_layer.update();me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));bm=bmesh.new();bm.from_mesh(me);bpy.data.objects.remove(o);return bm
def join(bs):
    b=bmesh.new()
    for x in bs:me=bpy.data.meshes.new('t');x.to_mesh(me);x.free();b.from_mesh(me);bpy.data.meshes.remove(me)
    return b
def boards(w,d,h,n,seed=1,flat=False):
    """a wall w x h made of n boards d thick, not one of them quite like the next; flat: they lie, w long"""
    r=random.Random(seed);l=[]
    for i in range(n):
        s=(h if flat else w)/n;b=box_bm(w,d,s-.004) if flat else box_bm(s-.004,d,h-r.random()*.006);o=-(h if flat else w)/2+s*(i+.5);bmesh.ops.translate(b,verts=b.verts,vec=(0,(r.random()-.5)*.004,o) if flat else (o,(r.random()-.5)*.004,0));l.append(b)
    return join(l)
def outline(pts,d):
    """a flat shape in the XZ plane, d thick along Y"""
    b=bmesh.new();f=b.faces.new([b.verts.new((x,-d/2,z)) for x,z in pts]);r=bmesh.ops.extrude_face_region(b,geom=[f]);bmesh.ops.translate(b,verts=[v for v in r['geom'] if isinstance(v,bmesh.types.BMVert)],vec=(0,d,0));bmesh.ops.recalc_face_normals(b,faces=b.faces);return b
def place(o,at=(0,0,0),rot=(0,0,0)):
    o.data.transform(Matrix.Translation(at)@Matrix.Rotation(rot[2],4,'Z')@Matrix.Rotation(rot[1],4,'Y')@Matrix.Rotation(rot[0],4,'X'));return o

class Part:
    """lo: what the game draws; hi: list of what is baked onto it"""
    def __init__(s,node,lo,hi):s.node,s.lo,s.hi=node,lo,hi
def solid(node,make,mat,at=(0,0,0),rot=(0,0,0),r=.003,hi=(),seg=3,dent=0,lo_r=None,lo_make=None):
    """make(): a bmesh; the light version gets one-segment bevels, the detailed one round bevels and dents"""
    a=(lo_make or make)();bev(a,r if lo_r is None else lo_r,1);lo=place(mesh(node+'_lo',a,mat),at,rot);b=make();bev(b,r,seg);h=place(mesh(node+'_hi',b,mat),at,rot)
    if dent:
        m=h.modifiers.new('r','REMESH');m.mode='VOXEL';m.voxel_size=dent*3.2;m.use_smooth_shade=True;t=bpy.data.textures.new('d','CLOUDS');t.noise_scale=dent*42;t.noise_depth=1
        d=h.modifiers.new('d','DISPLACE');d.texture=t;d.strength=dent;d.mid_level=.5;d.texture_coords='LOCAL'
    return Part(node,lo,[h,*hi])
def extra(bm,mat,at=(0,0,0),rot=(0,0,0),smooth=True):return place(mesh('x',bm,mat,smooth),at,rot)
def cut(b,cutters):
    """bmesh b with holes of the shape of the other meshes"""
    m=bpy.data.materials.new('t');o=mesh('b',b,m);c=mesh('c',join(cutters),m);d=o.modifiers.new('b','BOOLEAN');d.object=c;d.operation='DIFFERENCE';d.solver='EXACT';d.use_self=True;bpy.context.view_layer.update()
    me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));r=bmesh.new();r.from_mesh(me);bpy.data.objects.remove(o);bpy.data.objects.remove(c);bpy.data.materials.remove(m);return r
def moved(b,at=(0,0,0),rot=(0,0,0)):bmesh.ops.transform(b,matrix=Matrix.Translation(at)@Matrix.Rotation(rot[2],4,'Z')@Matrix.Rotation(rot[1],4,'Y')@Matrix.Rotation(rot[0],4,'X'),verts=b.verts);return b
def screw(mat,at,r=.006,rot=(math.pi/2,0,0),slot=0.):
    """a domed slotted screw head with a washer, looking at -Y"""
    b=lathe_bm([(0,r*.55),(r*.55,r*.48),(r*.92,r*.18),(r,0),(r*1.45,0),(r*1.5,-r*.18),(r*1.5,-r*.5)],20);h=mesh('screw',b,mat);c=mesh('cut',box_bm(r*2.4,r*.26,r*.5),mat);c.data.transform(Matrix.Translation((0,0,r*.55)))
    m=h.modifiers.new('b','BOOLEAN');m.object=c;m.operation='DIFFERENCE';m.solver='EXACT';bpy.context.view_layer.update();me=bpy.data.meshes.new_from_object(h.evaluated_get(bpy.context.evaluated_depsgraph_get()));bpy.data.objects.remove(h);bpy.data.objects.remove(c)
    me.transform(Matrix.Rotation(slot,4,'Z'));o=link(bpy.data.objects.new('screw',me));o.data.materials.clear();o.data.materials.append(mat);return place(o,at,rot)

# ---------------------------------------------------------------- baking and export
def active(o,also=()):
    bpy.ops.object.select_all(action='DESELECT')
    for x in also:x.select_set(True)
    o.select_set(True);bpy.context.view_layer.objects.active=o
def img(name,size,data):
    i=bpy.data.images.new(name,size,size,alpha=False);i.colorspace_settings.name='Non-Color' if data else 'sRGB';i.generated_color=(.5,.5,1,1) if name.endswith('_n') else (0,0,0,1);return i
def build(name,parts,size=1024,cage=.004,ray=.012,out=None,samples=8,weights=None,pivots=None,shadows=(),shade=.25,around=(),far=None,also=()):
    """bakes the parts into one atlas and writes public/assets/loop/props/<name>.glb with a node per part name"""
    # BAKE_SIZE, BAKE_OUT: a small quick trial that touches nothing of the game
    size=int(os.environ.get('BAKE_SIZE',size));trial=os.environ.get('BAKE_OUT')
    # shade: how far the shading of the whole reaches; around: meshes that only cast shade; far: {node: triangles}, a light copy node_far for a distance; also: finished objects that go into the same file
    s=bpy.context.scene;out=out or trial or os.path.join(ROOT,'public/assets/loop/props');os.makedirs(out,exist_ok=True);import numpy as np
    los=[p.lo for p in parts];keep=[p.lo for p in parts if getattr(p,'keep',False)]
    for o in los:
        # the big faces decide the shading: otherwise a flat door is lit as if it were a cushion
        active(o)
        # a supplied mesh knows its own sides (keep)
        if o not in keep:bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')
        w=o.modifiers.new('w','WEIGHTED_NORMAL');w.mode='FACE_AREA';w.weight=100;w.keep_sharp=True;bpy.ops.object.modifier_apply(modifier='w')
        bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(62),island_margin=.004,scale_to_bounds=False,correct_aspect=False);bpy.ops.object.mode_set(mode='OBJECT')
    # the same density everywhere (more for what is looked at closely), then one tight pack
    active(los[0],los);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.average_islands_scale();bpy.ops.object.mode_set(mode='OBJECT')
    for p in parts:
        w=(weights or {}).get(p.node,1)*getattr(p,'w',1)
        if w!=1:
            for l in p.lo.data.uv_layers.active.data:l.uv*=w
    active(los[0],los);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.pack_islands(margin=6/size,rotate=True);bpy.ops.object.mode_set(mode='OBJECT')
    bk={k:img(f'{name}_{k}',size,k!='color') for k in('color','rough','metal','n','ao')};s.render.bake.margin=8;s.cycles.samples=samples
    target=bpy.data.materials.new(name);target.use_nodes=True;tn=target.node_tree.nodes.new('ShaderNodeTexImage')
    for o in los:o.data.materials.clear();o.data.materials.append(target)
    target.node_tree.nodes.active=tn;s.render.bake.use_clear=False
    def bake(kind,image,lo,hi=()):
        tn.image=image;active(lo,hi)
        if hi:bpy.ops.object.bake(type=kind,use_selected_to_active=True,cage_extrusion=cage,max_ray_distance=ray)
        else:bpy.ops.object.bake(type=kind)
        print('baked',image.name,flush=True)
    def together(objs):
        """one mesh out of copies, so that everything is baked in a single pass"""
        c=[]
        for o in objs:n=o.copy();n.data=o.data.copy();n.hide_render=False;link(n);c.append(n)
        bpy.context.view_layer.update();active(c[0],c)
        if len(c)>1:bpy.ops.object.join()
        return bpy.context.view_layer.objects.active
    his=[h for p in parts for h in p.hi]
    # the shading: each node by itself, because nodes move, and some of them are never in the game together
    for h in his:h.hide_render=True
    apart=list(dict.fromkeys(p.node for p in parts))
    for p in parts:p.lo.location.x+=apart.index(p.node)*4
    one=together(los)
    for p in parts:p.lo.location.x-=apart.index(p.node)*4
    for o in los:o.hide_render=True
    for o in around:o.hide_render=False
    s.world.light_settings.distance=shade;s.cycles.samples=48;bake('AO',bk['ao'],one);s.cycles.samples=samples;bpy.data.objects.remove(one)
    for o in around:bpy.data.objects.remove(o)
    # a part that came out black is a mistake of the bake, not a shadow
    ao=np.empty(size*size*4,np.float32);bk['ao'].pixels.foreach_get(ao);ao=ao.reshape(size,size,4)[:,:,0]
    for k in apart:
        v=[];w=[]
        for p in parts:
            if p.node!=k:continue
            u=p.lo.data.uv_layers.active.data
            for f in p.lo.data.polygons:
                c=sum((u[i].uv for i in f.loop_indices),Vector((0,0)))/len(f.loop_indices);v.append(ao[min(size-1,int(c.y*size)),min(size-1,int(c.x*size))]);w.append(f.area)
        m=float(np.average(v,weights=w));print(f'AO {k}: {m:.2f}');assert m>(.08 if keep else .3) or trial,f'{k} is baked black'
    # then the parts stand apart in a row, each by itself, so that a neighbour is never baked onto it
    for i,p in enumerate(parts):
        for o in(p.lo,*p.hi):o.location.x+=i*3
    for h in his:h.hide_render=False
    one=together(los)
    for ch in('color','rough','metal'):
        for m in ALL:m.show(ch)
        bake('EMIT',bk[ch],one,his)
    for m in ALL:m.show(None)
    s.cycles.samples=4;bake('NORMAL',bk['n'],one,his);bpy.data.objects.remove(one)
    for i,p in enumerate(parts):
        for o in(p.lo,*p.hi):o.location.x-=i*3
    for o in los:o.hide_render=False
    def px(i):a=np.empty(size*size*4,np.float32);i.pixels.foreach_get(a);return a.reshape(-1,4)
    orm=img(f'{name}_orm',size,True);a=np.ones((size*size,4),np.float32);a[:,0]=px(bk['ao'])[:,0];a[:,1]=np.clip(px(bk['rough'])[:,0],.08,1);a[:,2]=px(bk['metal'])[:,0];orm.pixels.foreach_set(a.ravel());orm.update()
    nt=target.node_tree;nt.nodes.clear();P=nt.nodes.new('ShaderNodeBsdfPrincipled');O=nt.nodes.new('ShaderNodeOutputMaterial');nt.links.new(P.outputs[0],O.inputs[0])
    def tex(i):t=nt.nodes.new('ShaderNodeTexImage');t.image=i;i.pack();return t
    nt.links.new(tex(bk['color']).outputs[0],P.inputs['Base Color']);sep=nt.nodes.new('ShaderNodeSeparateColor');nt.links.new(tex(orm).outputs[0],sep.inputs[0]);nt.links.new(sep.outputs[1],P.inputs['Roughness']);nt.links.new(sep.outputs[2],P.inputs['Metallic'])
    nm=nt.nodes.new('ShaderNodeNormalMap');nt.links.new(tex(bk['n']).outputs[0],nm.inputs[1]);nt.links.new(nm.outputs[0],P.inputs['Normal'])
    grp=bpy.data.node_groups.get('glTF Material Output') or bpy.data.node_groups.new('glTF Material Output','ShaderNodeTree')
    if not grp.interface.items_tree:grp.interface.new_socket('Occlusion',in_out='INPUT',socket_type='NodeSocketFloat')
    g=nt.nodes.new('ShaderNodeGroup');g.node_tree=grp;nt.links.new(sep.outputs[0],g.inputs[0])
    # parts of one node become one mesh, turned about their pivot
    nodes={}
    for p in parts:nodes.setdefault(p.node,[]).append(p.lo)
    final=[]
    for k,l in nodes.items():
        active(l[0],l)
        if len(l)>1:bpy.ops.object.join()
        o=bpy.context.view_layer.objects.active;o.name=k;o.data.name=k;o.hide_render=False;pv=(pivots or {}).get(k)
        if pv:o.data.transform(Matrix.Translation(-Vector(pv)));o.location=pv
        final.append(o)
    for k,n in (far or {}).items():
        o=next(x for x in final if x.name==k);c=o.copy();c.data=o.data.copy();c.name=c.data.name=k+'_far';link(c);o.data.calc_loop_triangles();d=c.modifiers.new('d','DECIMATE');d.ratio=min(1,n/len(o.data.loop_triangles));d.use_collapse_triangulate=True;active(c);bpy.ops.object.modifier_apply(modifier='d');c.hide_render=True;final.append(c)
    col=bpy.data.collections.new('detailed');s.collection.children.link(col)
    for h in his:
        for c in list(h.users_collection):c.objects.unlink(h)
        col.objects.link(h)
    col.hide_render=True;bpy.context.view_layer.layer_collection.children[col.name].hide_viewport=True
    final+=[contact(final,name,*q) for q in shadows]+list(also)
    active(final[0],final);f=os.path.join(out,name+'.glb');bpy.ops.export_scene.gltf(filepath=f,use_selection=True,export_format='GLB',export_yup=True,export_apply=True,export_image_format='WEBP',export_image_quality=86,export_tangents=False)
    # a bought model is not laid out once more as a source
    if not name.startswith('hatch'):blend=os.path.join(trial or os.path.join(ROOT,'art/loop'),name+'.blend');os.makedirs(os.path.dirname(blend),exist_ok=True);bpy.ops.wm.save_as_mainfile(filepath=blend,compress=True)
    tris=sum(len(o.data.loop_triangles) or (o.data.calc_loop_triangles() or len(o.data.loop_triangles)) for o in final);print(f'BUILT {name}: {tris} triangles, {len(final)} nodes, {os.path.getsize(f)//1024} KB');return final

def contact(final,name,node,of,center,size,wall,reach,px=160):
    """the soft shade that the nodes `of` leave on what they touch: a thin sheet lying under them (wall: standing behind them, looking at -Y), black, alpha = the shade"""
    import numpy as np
    s=bpy.context.scene;w,d=size;b=bmesh.new();v=[b.verts.new(p) for p in((-w/2,-d/2,0),(w/2,-d/2,0),(w/2,d/2,0),(-w/2,d/2,0))];f=b.faces.new(v);u=b.loops.layers.uv.new('UVMap')
    for l,c in zip(f.loops,((0,0),(1,0),(1,1),(0,1))):l[u].uv=c
    m=bpy.data.materials.new('shadow_'+node);m.use_nodes=True;nt=m.node_tree;t=nt.nodes.new('ShaderNodeTexImage');i=bpy.data.images.new(f'{name}_{node}',px,px,alpha=True);t.image=i;nt.nodes.active=t
    o=mesh(node,b,m);place(o,center,(PI2 if wall else 0,0,0));hid=[x for x in final if x.name not in of]
    for x in hid:x.hide_render=True
    bpy.context.view_layer.update();s.world.light_settings.distance=reach;s.cycles.samples=160;s.render.bake.use_clear=True;s.render.bake.margin=0;active(o);bpy.ops.object.bake(type='AO');s.render.bake.use_clear=False
    for x in hid:x.hide_render=False
    a=np.empty(px*px*4,np.float32);i.pixels.foreach_get(a);a=a.reshape(px,px,4);k=1-a[:,:,0]
    for _ in range(2):k=(k+np.roll(k,1,0)+np.roll(k,-1,0)+np.roll(k,1,1)+np.roll(k,-1,1))/5
    g=np.minimum(np.arange(px),np.arange(px)[::-1])/px;g=np.clip(np.minimum(g[:,None],g[None,:])/.14,0,1);a[:,:,:3]=0;a[:,:,3]=np.clip(k*g*g*(3-2*g),0,1);i.pixels.foreach_set(a.ravel());i.update();i.pack()
    P=nt.nodes['Principled BSDF'];nt.links.new(t.outputs[0],P.inputs['Base Color']);nt.links.new(t.outputs[1],P.inputs['Alpha']);print(f'shade {node}: {a[:,:,3].max():.2f}');return o
PI2=math.pi/2
def picture(final,file,size=(900,700),view=(1,-2.4,.9),lens=60,zoom=1.):
    """one honest look at the light version under a soft sky and a lamp"""
    s=bpy.context.scene;bg=s.world.node_tree.nodes.get('Background') or s.world.node_tree.nodes.new('ShaderNodeBackground');out=s.world.node_tree.nodes.get('World Output') or s.world.node_tree.nodes.new('ShaderNodeOutputWorld')
    e=s.world.node_tree.nodes.new('ShaderNodeTexEnvironment');e.image=bpy.data.images.load(os.path.join(ROOT,'public/assets/zone/sky.hdr'),check_existing=True);s.world.node_tree.links.new(e.outputs[0],bg.inputs[0]);s.world.node_tree.links.new(bg.outputs[0],out.inputs[0]);bg.inputs[1].default_value=1.1
    pts=[o.matrix_world@Vector(c) for o in final for c in o.bound_box];lo=Vector(min(p[i] for p in pts) for i in range(3));hi=Vector(max(p[i] for p in pts) for i in range(3));c=(lo+hi)/2;R=(hi-lo).length/2
    fl=mesh('floor',box_bm(R*30,R*30,.01),bpy.data.materials.new('floor'));fl.location=(c.x,c.y,lo.z-.0052)
    cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam'));link(cam);cam.data.lens=lens;d=Vector(view).normalized();cam.location=c+d*R*lens/18*1.12/zoom;cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler();s.camera=cam;cam.data.clip_start=.005
    li=bpy.data.objects.new('l',bpy.data.lights.new('l','AREA'));link(li);li.data.energy=R*R*70;li.data.size=R;li.location=c+Vector((-R*2.2,-R*2.6,R*3));li.rotation_euler=(c-li.location).to_track_quat('-Z','Y').to_euler()
    s.render.resolution_x,s.render.resolution_y=size;s.cycles.samples=64;s.cycles.use_denoising=True;s.view_settings.view_transform='AgX';s.render.image_settings.file_format='JPEG';s.render.filepath=file;bpy.ops.render.render(write_still=True)
