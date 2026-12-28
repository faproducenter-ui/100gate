from mh import *;from view import *;from skull import *
def nrm(a):a=np.asarray(a,float);return a/np.linalg.norm(a)
ORDER=['Root','pelvis','spine_01','spine_02','spine_03','neck_01','head']+[f'{b}_{s}' for s in'lr' for b in('clavicle','upperarm','lowerarm','hand')+tuple(f'{f}_0{i}' for f in('thumb','index','middle','ring','pinky') for i in(1,2,3))+('thigh','calf','foot','ball')]
CH={'pelvis':'spine_01','spine_01':'spine_02','spine_02':'spine_03','spine_03':'neck_01','neck_01':'head','clavicle':'upperarm','upperarm':'lowerarm','lowerarm':'hand','hand':'middle_01','thigh':'calf','calf':'foot','foot':'ball'}
def rotx(d):a=np.radians(d);c,s=np.cos(a),np.sin(a);return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def reshape(V,W,R,cfg):
    """stretch the body bone by bone: cfg[name]=(length, thickness, turn about X in degrees)"""
    M={};J={};out=np.zeros_like(V)
    for b in ORDER:
        r=R[b];base=b[:-2] if b[-2:] in('_l','_r') else b;L,Th,rx=cfg.get(base,(1,1,0));h=r['head'];c=CH.get(base);t=R[c+b[-2:] if b!=base else c]['head'] if c else r['tail']
        if b=='Root':M[b]=(np.eye(3),np.zeros(3),np.eye(3));J[b]=(h,r['tail']);continue
        A0,o0,Rp=M[r['parent']];nh=A0@h+o0;ax=nrm(t-h);Rb=Rp@rotx(rx)
        A=Rb@(Th*(np.eye(3)-np.outer(ax,ax))+L*np.outer(ax,ax));o=nh-A@h;M[b]=(A,o,Rb);J[b]=(nh,A@t+o)
    for i,b in enumerate(ORDER):out+=W[:,i:i+1]*(V@M[b][0].T+M[b][1])
    return out,J,M
def base_body(cfg,targets,shrink):
    m=MH()
    for t,w in targets:m.target(t,w)
    V=m.world()[:m.nb];R=m.rig();W=m.weights(ORDER);V,J,M=reshape(V,W,R,cfg);z=V[:,2].min();V[:,2]-=z
    J={k:(a-[0,0,z],b-[0,0,z]) for k,(a,b) in J.items()};T=tris(m.F);N=vnormals(V,T)
    s=np.zeros(len(V))
    for i,b in enumerate(ORDER):s+=W[:,i]*shrink.get(b[:-2] if b[-2:] in('_l','_r') else b,0)
    # even out the shrink so that no steps appear
    E=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]);dg=np.bincount(E[:,0],minlength=len(V))
    for _ in range(12):s=.5*s+.5*np.bincount(E[:,0],s[E[:,1]],len(V))/np.maximum(dg,1)
    V2=V-N*s[:,None];c=J['head'][0]+[0,-.02,.05];w=W[:,ORDER.index('head')][:,None];V2=c+(V2-c)*(1-.62*w)
    m.move=lambda p,b:M[b][0]@p+M[b][1]-[0,0,z];return m,V,V2,T,W,J
def smooth(V,T,n=1):
    q=o3d.geometry.TriangleMesh(o3d.utility.Vector3dVector(V),o3d.utility.Vector3iVector(T)).subdivide_loop(n);return np.asarray(q.vertices),np.asarray(q.triangles)
class Rays:
    def __init__(s,V,T):s.sc=o3d.t.geometry.RaycastingScene();s.sc.add_triangles(o3d.core.Tensor(V.astype(np.float32)),o3d.core.Tensor(T.astype(np.uint32)))
    def hit(s,o,d):
        d=nrm(d);t=s.sc.cast_rays(o3d.core.Tensor(np.r_[o,d][None].astype(np.float32)))['t_hit'].numpy()[0];return np.asarray(o)+d*t if np.isfinite(t) else None
    def out(s,p,d,push=0.):# from inside to the skin
        h=s.hit(p,d);return np.asarray(p,float) if h is None else h+nrm(d)*push
    def inn(s,p,d,push=0.,far=.6):# from outside towards p; d = outward
        d=nrm(d);h=s.hit(np.asarray(p)+d*far,-d);return np.asarray(p,float) if h is None else h+d*push
