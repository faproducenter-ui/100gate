"""Desk and table tops, the wood of the desks, the two boards. blender -b -P scripts/art/loop/tops.py -- tops [picture dir]
Nothing is baked: uv0 is metres along the grain (one tile of veneer_* is a metre), uv1 the place in tops_wear, the colour is the tone of the wood, its alpha 1 where
a chip has bared the chipboard. Chips are cut out of the edges. A top lies round the origin; the wood of desk14/15/22 stands on z = 0 under its top."""
import sys,os,math,random
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
from tops_layout import *
PL=places()
TONE={'canteenA':(.62,.55,.47),'canteenB':(.62,.55,.47),'side':(.42,.34,.27),'booth':(.46,.41,.35),'notice':(.40,.33,.27),'desk14':(.42,.33,.26),'desk15':(.42,.33,.26),'desk22':(.50,.43,.36),'desk17':(.44,.36,.29),'desk18':(.36,.27,.21),'desk19':(.46,.37,.29)}
def rock(r,seed):
    b=bmesh.new();bmesh.ops.create_icosphere(b,subdivisions=1,radius=1);q=random.Random(seed)
    for v in b.verts:v.co*=.72+.5*q.random()
    bmesh.ops.scale(b,vec=r,verts=b.verts);return b
def slab(w,d,h,at,grain,uv1,tone,chips=0,seed=1,r=.0025,wear=None):
    """grain: axis of the fibres 0..2; uv1(co in the slab, normal) -> px in the wear map"""
    q=random.Random(seed*17);wood,chip=bpy.data.materials['wood'],bpy.data.materials['chip'];b=box_bm(w,d,h);bev(b,r,2);o=mesh('slab',b,wood);o.data.materials.append(chip)
    if chips:
        cs=[]
        for i in range(chips):
            f=q.random();top=q.random()<.8;L=q.uniform(.004,.016)*(1.6 if q.random()<.2 else 1);dp=q.uniform(.0025,.0060);z=(h/2+dp*.35) if top else (-h/2-dp*.35)
            if f<.62:p=(q.uniform(-.48,.48)*w,-d/2-dp*.35,z);s=(L,dp*1.5,dp*1.5)
            elif f<.80:p=(q.choice((-1,1))*(w/2+dp*.35),q.uniform(-.47,.47)*d,z);s=(dp*1.5,L,dp*1.5)
            elif f<.94:p=(q.choice((-1,1))*(w/2+.001),-(d/2+.001),z);s=(L*.8,L*.8,q.uniform(.004,.013))
            else:p=(q.uniform(-.4,.4)*w,d/2+dp*.35,z);s=(L,dp*1.5,dp*1.5)
            c=rock(s,seed*100+i);bmesh.ops.translate(c,verts=c.verts,vec=p);cs.append(c)
        c=mesh('cut',join(cs),wood,False);c.data.materials.clear();c.data.materials.append(wood);c.data.materials.append(chip)
        for f in c.data.polygons:f.material_index=1
        m=o.modifiers.new('b','BOOLEAN');m.object=c;m.operation='DIFFERENCE';m.solver='EXACT';m.use_self=True;m.material_mode='INDEX';active(o);bpy.ops.object.modifier_apply(modifier='b');bpy.data.objects.remove(c)
    me=o.data
    for f in me.polygons:f.use_smooth=f.material_index==0
    active(o);m=o.modifiers.new('t','TRIANGULATE');bpy.ops.object.modifier_apply(modifier='t');n=o.modifiers.new('w','WEIGHTED_NORMAL');n.mode='FACE_AREA';n.weight=100;bpy.ops.object.modifier_apply(modifier='w')
    ox,oy=q.random(),q.random();U=me.uv_layers.new(name='UVMap');V2=me.uv_layers.new(name='wear');C=me.color_attributes.new('Col','FLOAT_COLOR','CORNER');k=q.uniform(.94,1.06)
    for f in me.polygons:
        ax=max(range(3),key=lambda i:abs(f.normal[i]));a,c=[i for i in range(3) if i!=ax]
        if c==grain:a,c=c,a
        for l in f.loop_indices:
            p=me.vertices[me.loops[l].vertex_index].co;U.data[l].uv=(p[a]+ox,p[c]+oy+ax*.31);x,y=uv1(p,f.normal);V2.data[l].uv=(x/SIZE,1-y/SIZE);C.data[l].color=(*(t*k for t in tone),float(f.material_index))
    for f in me.polygons:f.material_index=0
    me.materials.clear();me.materials.append(wood);o.data.transform(Matrix.Translation(at));return o
def top(name,at=(0,0,0),place_=None):
    w,d,h,worn,seed=TOPS[name];X,Y,W,H=PL[name]
    def uv1(p,n):
        if n.z<-.7:a,b,c,e=PL['panel'];return a+(p.x/w*.9+.5)*c,b+(p.y/d*.9+.5)*e
        x=min(max(p.x,-w/2+.003),w/2-.003);y=min(max(p.y,-d/2+.003),d/2-.003);return X+(x/w+.5)*W,Y+(.5-y/d)*H
    return slab(w,d,h,at,0,uv1,TONE[name],round(9+13*worn),seed)
def panel(w,d,h,at,grain,tone,seed,chips=3):
    X,Y,W,H=PL['panel'];s=(w,d,h)
    def uv1(p,n):
        ax=max(range(3),key=lambda i:abs(n[i]));a,c=[i for i in range(3) if i!=ax];f=lambda i:min(max(p[i]/s[i]+.5,.02),.98);return X+f(a)*W,Y+(1-f(c))*H
    return slab(w,d,h,at,grain,uv1,tone,chips,seed)
def one(name,l):
    active(l[0],l)
    if len(l)>1:bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active;o.name=o.data.name=name;return o
reset();shots=sys.argv[-1] if sys.argv[-1]!='tops' else None
for k in('wood','chip'):bpy.data.materials.new(k).use_nodes=True
final=[one(k,[top(k)]) for k in('canteenA','canteenB','notice','side','booth')]
final.append(one('blackboard',[panel(3.3,1.4,.03,(0,0,0),0,TONE['notice'],31,8)]))
for i,(k,w) in enumerate((('desk14',1.4),('desk15',1.5),('desk22',2.2),('desk17',1.7),('desk18',1.8),('desk19',1.9))):
    t=TONE[k];u=.7275;final.append(one(k,[top(k,(0,0,.745)),panel(.42,.62,u,(w/2-.25,0,u/2),2,t,40+i,4),panel(.03,.66,u,(-w/2+.05,0,u/2),2,t,50+i,6),panel(w-.1,.02,.4375,(0,.30,u-.21875),0,t,60+i,2)]))
out=os.path.join(ROOT,'public/assets/loop/props/tops.glb');active(final[0],final);bpy.ops.export_scene.gltf(filepath=out,use_selection=True,export_format='GLB',export_yup=True,export_apply=True,export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_tangents=False)
f=os.path.join(ROOT,'art/loop/tops.blend');os.makedirs(os.path.dirname(f),exist_ok=True);bpy.ops.wm.save_as_mainfile(filepath=f,compress=True)
print('BUILT tops',{o.name:len(o.data.polygons) for o in final},os.path.getsize(out)//1024,'KB')
