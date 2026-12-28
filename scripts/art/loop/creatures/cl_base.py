import bpy,sys,time,pickle
from gbody import *
from sdf import *
t0=time.time();m,P,T,W,names,par,J,tip=ghost_body();Ps,Ts=smooth(P,T,1)
def obj(n,V,F):
    me=bpy.data.meshes.new(n);me.from_pydata([tuple(map(float,v)) for v in V],[],[tuple(map(int,f)) for f in F]);me.update();o=bpy.data.objects.new(n,me);bpy.context.scene.collection.objects.link(o);return o
def act(o):
    for q in bpy.context.selected_objects:q.select_set(False)
    o.select_set(True);bpy.context.view_layer.objects.active=o
def get(o,ev=False):
    q=o.evaluated_get(bpy.context.evaluated_depsgraph_get()) if ev else o;me=q.to_mesh() if ev else o.data;V=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',V);F=[tuple(p.vertices) for p in me.polygons];return V.reshape(-1,3),F
def tri(F):o=[];[o.extend([(f[0],f[i],f[i+1]) for i in range(1,len(f)-1)]) for f in F];return np.array(o)
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;sc.gravity=(0,0,-9.81);sc.frame_start=1;sc.frame_end=140
def collider(o,d=.004,fr=12.):
    act(o);md=o.modifiers.new('c','COLLISION');o.collision.thickness_outer=d;o.collision.thickness_inner=.05;o.collision.cloth_friction=fr;o.collision.damping=.6
def remesh(V,T,n):
    m_=o3d.geometry.TriangleMesh(o3d.utility.Vector3dVector(V),o3d.utility.Vector3iVector(T)).merge_close_vertices(2e-5);m_.remove_degenerate_triangles();m_.remove_duplicated_triangles();V=np.asarray(m_.vertices);T=np.asarray(m_.triangles);print('closed',m_.is_watertight());c,k,_=m_.cluster_connected_triangles();T=np.asarray(T)[np.asarray(c)==int(np.argmax(k))]
    o=obj('g',V,T);act(o);o.data.remesh_voxel_size=.0128;o.data.remesh_voxel_adaptivity=0;print('voxel',bpy.ops.object.voxel_remesh());v,f=get(o);print('closed quads',len(v)-len(f),'net',len(v),len(f),round(time.time()-t0));return v,f
def cut(V,F,keep):
    F=[f for f in F if keep[list(f)].all()];u=np.unique(np.concatenate([np.array(f) for f in F]));ix=-np.ones(len(V),int);ix[u]=np.arange(len(u));return V[u],[tuple(ix[list(f)]) for f in F],u
def one(V,F):
    T=tri(F);q=o3d.geometry.TriangleMesh(o3d.utility.Vector3dVector(V),o3d.utility.Vector3iVector(T));c,k,_=q.cluster_connected_triangles();u=np.unique(T[np.asarray(c)==int(np.argmax(k))]);kp=np.zeros(len(V),bool);kp[u]=True;a,b,_=cut(V,F,kp);print('piece',len(a));return a,b
def sim(V,F,frames,shrink=0.,pin=None,bend=.08,mass=.22,tens=12.,q=7,selfd=.004,cd=.005,press=None,name='cloth'):
    o=obj(name,V,F);act(o);c=o.modifiers.new('cl','CLOTH');s=c.settings;s.quality=q;s.mass=mass;s.tension_stiffness=s.compression_stiffness=tens;s.shear_stiffness=tens*.35;s.bending_stiffness=bend;s.tension_damping=s.compression_damping=6;s.shear_damping=4;s.bending_damping=.4;s.air_damping=1.5;s.shrink_min=shrink
    k=c.collision_settings;k.collision_quality=3;k.distance_min=cd;k.use_self_collision=True;k.self_distance_min=selfd;k.self_friction=4;k.impulse_clamp=0
    if pin is not None:
        g=o.vertex_groups.new(name='pin')
        for i,w in enumerate(pin):
            if w>0:g.add([i],float(w),'REPLACE')
        s.vertex_group_mass='pin';s.pin_stiffness=1.
    c.point_cache.frame_start=1;c.point_cache.frame_end=frames+1
    for f in range(1,frames+1):
        sc.frame_set(f)
        if f%20==0:v,_=get(o,True);print(name,f,round(time.time()-t0),'moving mm',round(float(np.abs(v-last).max()*1000),2) if f>20 else '',flush=True);last=v
        elif f%20==19:last,_=get(o,True)
    v,_=get(o,True);bpy.data.objects.remove(o);return v
body=obj('body',Ps,Ts);collider(body)
rng=np.random.default_rng(4);kn=(J['calf_l'][2]+J['calf_r'][2])/2;pz=J['pelvis'][2]
def edge(a,n,s):return n+s*np.sin(a*3.1+1)+s*.7*np.sin(a*7.7+2.2)+s*.5*np.sin(a*17.3+.4)
F_=Field(Ps,Ts);out=dict(body=(P,T,W,names,par,J,tip))

aw=W[:,[i for i,b in enumerate(names) if any(q in b for q in('upperarm','lowerarm','hand','thumb','index','middle','ring','pinky'))]].sum(1);Pn=P.copy()
for s_,x_ in(('l',1),('r',-1)):
    k_=(P[:,0]*x_>0);t_=(J[f'upperarm_{s_}']+J[f'clavicle_{s_}'])/2;w_=np.clip(aw*1.25,0,1)[k_][:,None];Pn[k_]=P[k_]*(1-w_)+t_*w_
Pns,Tns=smooth(Pn,T,1);F_n=Field(Pns,Tns)
