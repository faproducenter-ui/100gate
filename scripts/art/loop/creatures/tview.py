from bake import *
def lin(a):a=a.astype(np.float32)/255;return np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
class Tex:
    def __init__(s,base):s.c=lin(cv2.imread(base+'_col.png')[:,:,::-1]);s.n=cv2.imread(base+'_nrm.png')[:,:,::-1].astype(np.float32)/255*2-1;s.o=cv2.imread(base+'_orm.png')[:,:,::-1].astype(np.float32)/255
def samp(im,uv):
    H,W=im.shape[:2];return cv2.remap(im,(uv[:,0]*W-.5).astype(np.float32).reshape(-1,1),(uv[:,1]*H-.5).astype(np.float32).reshape(-1,1),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).reshape(len(uv),-1) if len(uv)<32000 else np.concatenate([samp(im,uv[i:i+30000]) for i in range(0,len(uv),30000)])
def tshot(P,U,T,N,tex,az=0,el=4,center=(0,0,1),h=2.1,W=520,H=960,lights=None,bg=(.010,.012,.014),persp=5.,expo=1.9,lamp=False,alpha=None,cut=False):
    center=np.asarray(center,float);sc=scene(P,T);a,e=np.radians(az),np.radians(el);d=np.array([np.sin(a)*np.cos(e),-np.cos(a)*np.cos(e),np.sin(e)]);right=np.array([np.cos(a),np.sin(a),0]);up=np.cross(d,right);dist=h*persp/2;eye=center+d*dist
    ys,xs=np.mgrid[0:H,0:W];px=h/H;G=center+((xs+.5-W/2)*px)[...,None]*right-((ys+.5-H/2)*px)[...,None]*up;dr=norm(G-eye).reshape(-1,3).astype(np.float32);o=np.broadcast_to(eye,dr.shape).astype(np.float32);out=np.ones((H*W,3),np.float32)*np.array(bg,np.float32)
    t,q,u=rays(sc,o,dr)
    if cut:# torn cloth: a ray goes on through the holes
        for _ in range(6):
            k=np.flatnonzero(np.isfinite(t));w=np.stack([1-u[k].sum(1),u[k,0],u[k,1]],1)[...,None];uv=(U[T[q[k]]]*w).sum(1);a=samp(tex.a[...,None],uv)[:,0];z=k[a<.5]
            if not len(z):break
            st=t[z]+1e-4;t2,q2,u2=rays(sc,o[z]+dr[z]*st[:,None],dr[z]);t[z]=t2+st;q[z]=q2;u[z]=u2
    k=np.flatnonzero(np.isfinite(t));q=q[k];w=np.stack([1-u[k].sum(1),u[k,0],u[k,1]],1)[...,None];p=(P[T[q]]*w).sum(1);n=norm((N[T[q]]*w).sum(1));
    if cut:gn=np.cross(P[T[q,1]]-P[T[q,0]],P[T[q,2]]-P[T[q,0]]);back=(gn*dr[k]).sum(1)>0;n[back]*=-1
    uv=(U[T[q]]*w).sum(1);vd=dr[k]
    X,Y=tangent_frame(P,U,T,q,n);m=samp(tex.n,uv);n2=norm(X*m[:,0:1]+Y*m[:,1:2]+n*m[:,2:3]);c=samp(tex.c,uv);om=samp(tex.o,uv);ao_,ro=om[:,0],np.clip(om[:,1],.05,1)
    lights=lights or [(norm(-right*.75+up*.75+d*.55),(1.,.95,.85),1.5),(norm(right*.9+up*.25-d*.35),(.55,.7,1.),.9)]
    if lamp:lights=[(norm(d+up*.10+right*.05),(1.,.95,.86),2.4)]
    L_=np.zeros_like(p,dtype=np.float32);nv=np.clip(-(n2*vd).sum(1),.02,1)
    for l,cl,s in lights:
        l=np.asarray(l,np.float32);nl=np.clip((n2@l),0,1);sh=1-sc.test_occlusions(o3d.core.Tensor(np.concatenate([p+n*.004,np.broadcast_to(l,p.shape)],1).astype(np.float32))).numpy().astype(np.float32);hv=norm(l-vd);nh=np.clip((n2*hv).sum(1),0,1);a2=ro**4;D_=a2/(np.pi*((nh*nh*(a2-1)+1)**2));kk=(ro+1)**2/8;V_=1/(4*(nl*(1-kk)+kk)*(nv*(1-kk)+kk));F_=.04+.96*(1-np.clip((hv*-vd).sum(1),0,1))**5
        L_+=(c/np.pi+(D_*V_*F_)[:,None])*(nl*sh*s)[:,None]*np.array(cl,np.float32)*np.pi*.6
    amb=(np.clip(n2[:,2:3]*.5+.5,0,1)*.10+.05)*(0.35 if lamp else 1);L_+=c*amb*ao_[:,None];x=L_*expo;x=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14)
    b=np.array(bg)*expo;out[:]=b*(2.51*b+.03)/(b*(2.43*b+.59)+.14);out[k]=x;return (np.clip(out,0,1)**(1/2.2)*255).astype(np.uint8).reshape(H,W,3)[:,:,::-1].copy()
