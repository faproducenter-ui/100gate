import numpy as np,open3d as o3d,cv2
def norm(a):return a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-9)
def vnormals(V,T):
    n=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]);N=np.zeros_like(V)
    for i in range(3):np.add.at(N,T[:,i],n)
    return norm(N)
def shot(V,T,az=0,el=5,center=None,h=2.3,W=500,H=900,col=None,smooth=True,ao=24,persp=6.,bg=(.12,.13,.15),flash=False,ground=None):
    """clay picture; az 0 = front (camera at -Y), h = metres high"""
    V=np.asarray(V,np.float32);T=np.asarray(T,np.uint32)
    if center is None:center=(V.min(0)+V.max(0))/2
    sc=o3d.t.geometry.RaycastingScene();sc.add_triangles(o3d.core.Tensor(V),o3d.core.Tensor(T))
    a,e=np.radians(az),np.radians(el);d=np.array([np.sin(a)*np.cos(e),-np.cos(a)*np.cos(e),np.sin(e)]);right=np.array([np.cos(a),np.sin(a),0]);up=np.cross(d,right)*1
    up=-np.cross(right,d)if np.dot(np.cross(d,right),[0,0,1])<0 else np.cross(d,right)
    dist=h*persp/2;eye=np.asarray(center)+d*dist
    ys,xs=np.mgrid[0:H,0:W];px=h/H;P=np.asarray(center)+((xs+.5-W/2)*px)[...,None]*right-((ys+.5-H/2)*px)[...,None]*up
    dr=norm(P-eye);R=np.concatenate([np.broadcast_to(eye,dr.shape),dr],-1).astype(np.float32)
    r=sc.cast_rays(o3d.core.Tensor(R));t=r['t_hit'].numpy();hit=np.isfinite(t);pid=r['primitive_ids'].numpy();uv=r['primitive_uvs'].numpy()
    img=np.ones((H,W,3),np.float32)*np.array(bg,np.float32)
    tt=T[pid[hit]];u=uv[hit];w=np.stack([1-u.sum(1),u[:,0],u[:,1]],1)
    N=vnormals(V,T.astype(int)) if smooth else None
    if smooth:n=norm((N[tt]*w[...,None]).sum(1))
    else:n=norm(r['primitive_normals'].numpy()[hit])
    vd=dr[hit];fl=(n*vd).sum(1)>0;n[fl]*=-1
    p=(eye+dr*t[...,None])[hit]
    L=norm(np.array(-right*.7+up*.8+d*.6));L2=norm(np.array(right*.9+up*.1+d*.1))
    if flash:L=norm(d+up*.12)
    o=(p+n*.0025).astype(np.float32)
    def occ(D):return sc.test_occlusions(o3d.core.Tensor(np.concatenate([o,np.broadcast_to(D,o.shape).astype(np.float32)],1).astype(np.float32))).numpy()
    sh=1-occ(L).astype(np.float32)
    A=np.zeros(len(o),np.float32);rng=np.random.default_rng(1)
    for i in range(ao):
        q=norm(rng.normal(size=o.shape)+n*1.0001);q=norm(q+n);rr=sc.cast_rays(o3d.core.Tensor(np.concatenate([o,q],1).astype(np.float32)))['t_hit'].numpy();A+=np.clip(rr/.25,0,1)
    A=A/max(ao,1) if ao else 1.
    c=np.full((len(o),3),.36,np.float32) if col is None else (np.asarray(col,np.float32)[tt]*w[...,None]).sum(1)
    dif=np.clip((n@L),0,1)*sh;d2=np.clip(n@L2,0,1);hv=norm(L-vd);sp=np.clip((n*hv).sum(1),0,1)**30*sh*.12
    s=(dif*1.0*(1.4 if flash else 1)+(.0 if flash else .25)*d2)[:,None]+(np.clip(n[:,2:3]*.5+.5,0,1)*.30+.10)*(A[:,None] if ao else 1.)*(.35 if flash else 1)
    img[hit]=c*s+sp[:,None];return (np.clip(img,0,1)**(1/2.2)*255).astype(np.uint8)[:,:,::-1].copy()
def sheet(fs,out,q=88):cv2.imwrite(out,np.concatenate(fs,1),[cv2.IMWRITE_JPEG_QUALITY,q])
