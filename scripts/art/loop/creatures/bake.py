import numpy as np,ctypes,cv2,open3d as o3d
from view import norm,vnormals
B=ctypes.CDLL('/tmp/mon/w/libbake.so');vp=ctypes.c_void_p
def raster(uv,T,S):
    uv=np.ascontiguousarray(uv,np.float32);T=np.ascontiguousarray(T,np.int32);i=np.empty(S*S,np.int32);b=np.zeros((S*S,3),np.float32);B.raster(uv.ctypes.data_as(vp),T.ctypes.data_as(vp),len(T),S,i.ctypes.data_as(vp),b.ctypes.data_as(vp));return i,b
def noise(x,f,o=4,k=0,s=0):
    x=np.ascontiguousarray(x,np.float32);r=np.empty(len(x),np.float32);B.noise(x.ctypes.data_as(vp),ctypes.c_long(len(x)),ctypes.c_float(f),o,k,s,r.ctypes.data_as(vp));return r
def worley(x,f,s=0):
    x=np.ascontiguousarray(x,np.float32);r=np.empty((len(x),2),np.float32);B.worley(x.ctypes.data_as(vp),ctypes.c_long(len(x)),ctypes.c_float(f),s,r.ctypes.data_as(vp));return r
def ss(a,b,x):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def mix(a,b,t):
    t=np.asarray(t,np.float32);return a+(np.asarray(b,np.float32)-a)*(t[:,None] if np.ndim(a)>1 or np.ndim(b)>0 else t)
def scene(V,T):s=o3d.t.geometry.RaycastingScene();s.add_triangles(o3d.core.Tensor(np.asarray(V,np.float32)),o3d.core.Tensor(np.asarray(T,np.uint32)));return s
def rays(sc,o,d,ch=2000000):
    t=np.empty(len(o),np.float32);p=np.empty(len(o),np.uint32);u=np.empty((len(o),2),np.float32)
    for i in range(0,len(o),ch):
        r=sc.cast_rays(o3d.core.Tensor(np.concatenate([o[i:i+ch],d[i:i+ch]],1).astype(np.float32)));t[i:i+ch]=r['t_hit'].numpy();p[i:i+ch]=r['primitive_ids'].numpy();u[i:i+ch]=r['primitive_uvs'].numpy()
    return t,p,u
def project(sc,V,T,N,p,n,d):
    """from the game mesh to the sculpt: position, smooth normal"""
    t,q,u=rays(sc,p+n*d,-n);bad=~np.isfinite(t)|(t>d*2.6)
    if bad.any():
        r=sc.compute_closest_points(o3d.core.Tensor(p[bad].astype(np.float32)));q[bad]=r['primitive_ids'].numpy();u[bad]=r['primitive_uvs'].numpy()
    w=np.stack([1-u.sum(1),u[:,0],u[:,1]],1)[...,None];f=T[q];return (V[f]*w).sum(1).astype(np.float32),norm((N[f]*w).sum(1)).astype(np.float32),q
def ao(sc,p,n,R=.25,k=32,eps=.0012,seed=0):
    A=np.zeros(len(p),np.float32);rng=np.random.default_rng(seed)
    for i in range(k):
        q=norm(rng.normal(size=p.shape).astype(np.float32));q=norm(q+n*1.001).astype(np.float32);t,_,_=rays(sc,p+n*eps,q);A+=np.clip(t/R,0,1)**.7
    return A/k
def tangent_frame(P,uv,T,fid,n):
    """the same frame three.js builds in the shader: from the flat triangle and the smooth normal"""
    a,b,c=P[T[:,0]],P[T[:,1]],P[T[:,2]];e1=b-a;e2=c-a;d1=uv[T[:,1]]-uv[T[:,0]];d2=uv[T[:,2]]-uv[T[:,0]];det=d1[:,0]*d2[:,1]-d2[:,0]*d1[:,1];det[np.abs(det)<1e-14]=1e-14
    Tt=(e1*d2[:,1:2]-e2*d1[:,1:2])/det[:,None];Bt=(e2*d1[:,0:1]-e1*d2[:,0:1])/det[:,None];Tt=Tt[fid];Bt=Bt[fid]
    Tt=Tt-n*(Tt*n).sum(1,keepdims=True);Bt=Bt-n*(Bt*n).sum(1,keepdims=True);s=1/np.maximum(np.sqrt(np.maximum((Tt**2).sum(1),(Bt**2).sum(1))),1e-9)[:,None];return Tt*s,Bt*s
def dilate(img,mask,n=12):
    img=img.copy();m=mask.astype(np.uint8);k=np.ones((3,3),np.uint8)
    for _ in range(n):
        s=cv2.boxFilter(img*m[...,None].astype(np.float32),-1,(3,3),normalize=False,borderType=cv2.BORDER_CONSTANT);w=cv2.boxFilter(m.astype(np.float32),-1,(3,3),normalize=False,borderType=cv2.BORDER_CONSTANT);s=s.reshape(img.shape);new=(m==0)&(w>0);img[new]=s[new]/w[new][:,None];m[new]=1
    return img
