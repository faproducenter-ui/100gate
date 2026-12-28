import numpy as np,ctypes,open3d as o3d
from skimage.measure import marching_cubes
L=ctypes.CDLL('/tmp/mon/w/libsdf.so')
PT=np.dtype([('a','f4',3),('b','f4',3),('c','f4',3),('r1','f4'),('r2','f4'),('k','f4'),('m','f4',9),('type','i4'),('op','i4'),('mat','i4'),('pad','i4'),('lo','f4',3),('hi','f4',3)])
FP=ctypes.POINTER(ctypes.c_float)
def fp(a):return a.ctypes.data_as(FP)
def frame(z,x=None):
    z=np.asarray(z,float);z=z/np.linalg.norm(z);x=np.array([1.,0,0]) if x is None else np.asarray(x,float);x=x-z*(x@z)
    if np.linalg.norm(x)<1e-3:x=np.array([0,1.,0]);x=x-z*(x@z)
    x/=np.linalg.norm(x);return np.stack([x,np.cross(z,x),z])
class Shape:
    """ordered list of soft unions and cuts; .m = both sides"""
    def __init__(s):s.p=[];s.mat=0;s.g=0
    def add(s,**k):
        r=np.zeros((),PT)
        for a,b in k.items():r[a]=b
        t=int(r['type'])
        if t==0:P=np.stack([r['a'],r['b']]);e=max(r['r1'],r['r2'])
        elif t==2:P=np.stack([r['a'],r['b'],r['c']]);e=r['r1']
        else:P=r['a'][None];e=np.abs(r['m'].reshape(3,3).T)@r['b']
        r['lo']=P.min(0)-e;r['hi']=P.max(0)+e;s.p.append(r)
    def both(s,f,side):
        for sg in((1,-1) if side else (1,)):f(np.array([sg,1.,1.]))
    def cap(s,a,b,r1,r2=None,k=.008,op=0,m=1,mat=None):
        r2=r1 if r2 is None else r2
        s.both(lambda q:s.add(type=0,a=np.array(a)*q,b=np.array(b)*q,r1=r1,r2=r2,k=k,op=op,mat=s.mat if mat is None else mat),m)
    def chain(s,pts,r,k=.008,op=0,m=1,mat=None,sub=4):
        """one smooth cord through the points; its links are joined without bumps"""
        pts=np.asarray(pts,float);n=len(pts);r=np.atleast_1d(np.asarray(r,float));r=np.interp(np.linspace(0,1,n),np.linspace(0,1,len(r)),r) if len(r)>1 else np.full(n,r[0])
        if n>2 and sub>1:
            Q=np.vstack([2*pts[0]-pts[1],pts,2*pts[-1]-pts[-2]]);o=[];q=[]
            for i in range(n-1):
                p0,p1,p2,p3=Q[i:i+4]
                for t in np.arange(sub)/sub:o.append(.5*(2*p1+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(3*p1-p0-3*p2+p3)*t**3));q.append(r[i]+(r[i+1]-r[i])*(t*t*(3-2*t)))
            o.append(pts[-1]);q.append(r[-1]);pts=np.array(o);r=np.array(q)
        def f(g):
            s.g+=1
            for i in range(len(pts)-1):s.add(type=0,a=pts[i]*g,b=pts[i+1]*g,r1=r[i],r2=r[i+1],k=k,op=op,mat=s.mat if mat is None else mat,pad=s.g)
        s.both(f,m)
    def ell(s,c,r,k=.012,op=0,m=1,mat=None,z=(0,0,1),x=None):
        def f(q):
            M=frame(np.array(z)*q,None if x is None else np.array(x)*q);s.add(type=1,a=np.array(c)*q,b=np.array(r),m=M.ravel(),k=k,op=op,mat=s.mat if mat is None else mat)
        s.both(f,m)
    def tri(s,a,b,c,r,k=.008,op=0,m=1,mat=None):
        s.both(lambda q:s.add(type=2,a=np.array(a)*q,b=np.array(b)*q,c=np.array(c)*q,r1=r,k=k,op=op,mat=s.mat if mat is None else mat),m)
    def box(s,c,h,r,k=.002,op=0,m=1,mat=None,z=(0,0,1),x=None):
        def f(q):
            M=frame(np.array(z)*q,None if x is None else np.array(x)*q);s.add(type=3,a=np.array(c)*q,b=np.array(h),r1=r,m=M.ravel(),k=k,op=op,mat=s.mat if mat is None else mat)
        s.both(f,m)
    def arr(s):return np.array(s.p,dtype=PT)
def ev(X,d,ps):
    X=np.ascontiguousarray(X,np.float32);d=np.ascontiguousarray(d,np.float32).copy();L.eval(fp(X),ctypes.c_long(len(X)),fp(d),ps.ctypes.data_as(ctypes.c_void_p),len(ps));return d
def masks(X,ps,nm):
    X=np.ascontiguousarray(X,np.float32);o=np.zeros((len(X),nm),np.float32);L.masks(fp(X),ctypes.c_long(len(X)),fp(o),nm,ps.ctypes.data_as(ctypes.c_void_p),len(ps));return o
def hash_(V):
    import hashlib;return hashlib.md5(np.asarray(V,np.float32).tobytes()).hexdigest()
class Field:
    """distance to a closed mesh plus the list of prims, meshed block by block"""
    def __init__(s,V=None,T=None):
        s.sc=None;s.tag=None if V is None else hash_(V)
        if V is not None:s.sc=o3d.t.geometry.RaycastingScene();s.sc.add_triangles(o3d.core.Tensor(np.asarray(V,np.float32)),o3d.core.Tensor(np.asarray(T,np.uint32)))
    def base(s,X):
        if s.sc is None:return np.full(len(X),1.,np.float32)
        return s.sc.compute_signed_distance(o3d.core.Tensor(np.ascontiguousarray(X,np.float32))).numpy()
    def mesh(s,ps,lo,hi,h,B=24,disp=None):
        lo=np.asarray(lo,float);n=np.ceil((np.asarray(hi)-lo)/(h*B)).astype(int);C=np.stack(np.meshgrid(*[np.arange(i) for i in n],indexing='ij'),-1).reshape(-1,3)
        wide=ps.copy();wide['lo']-=h*B+.03;wide['hi']+=h*B+.03;ctr=lo+(C+.5)*h*B;d=ev(ctr,s.base(ctr),wide);C=C[np.abs(d)<h*B*.87+.03]
        g=np.stack(np.meshgrid(*[np.arange(B+1)]*3,indexing='ij'),-1).reshape(-1,3);VV=[];TT=[];o=0
        import hashlib,os
        key=hashlib.md5(repr((h,B,lo.round(4).tolist(),n.tolist(),s.tag)).encode()).hexdigest()[:12];fn=f'/tmp/mon/w/cache_{key}.npy';ks=fn+'.idx.npy';cache={}
        if s.tag and os.path.exists(fn):
            q=np.load(fn,mmap_mode='r');cache={int(k):q[i] for i,k in enumerate(np.load(ks))}
        ids=(C[:,0]*n[1]+C[:,1])*n[2]+C[:,2];new=[]
        for i in range(0,len(C),16):
            c=C[i:i+16];X=(lo+(c[:,None]*B+g[None])*h).reshape(-1,3).astype(np.float32);kk=ids[i:i+16];N3=(B+1)**3
            D=np.empty((len(c),N3),np.float32);miss=[q for q in range(len(c)) if int(kk[q]) not in cache]
            for q in range(len(c)):
                if int(kk[q]) in cache:D[q]=cache[int(kk[q])]
            if miss:
                D[miss]=s.base(X.reshape(len(c),N3,3)[miss].reshape(-1,3)).reshape(-1,N3)
                for q in miss:new.append((int(kk[q]),D[q].copy()))
            lo_=X.min(0);hi_=X.max(0);mk=(ps['k']+.013)[:,None];sel=((ps['lo']-mk<=hi_)&(ps['hi']+mk>=lo_)).all(1);D=ev(X,D.ravel(),ps[sel]) if sel.any() else D.ravel()
            if disp is not None:D=D+disp(X)
            D=D.reshape(len(c),B+1,B+1,B+1)
            for j in range(len(c)):
                if D[j].min()<0<D[j].max():
                    v,f,_,_=marching_cubes(D[j],0.);VV.append(v+c[j]*B);TT.append(f+o);o+=len(v)
        if s.tag and new:
            K_=[(k,np.asarray(v)) for k,v in cache.items()]+new;np.save(fn+'.t.npy',np.stack([v for _,v in K_]));os.replace(fn+'.t.npy',fn);np.save(ks,np.array([k for k,_ in K_]))
        V=np.concatenate(VV);T=np.concatenate(TT);K=np.round(V*512).astype(np.int64);_,ix,inv=np.unique(K,axis=0,return_index=True,return_inverse=True)
        T=inv.reshape(-1)[T];V=lo+V[ix]*h;T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])];return V,T[:,::-1] if False else T
