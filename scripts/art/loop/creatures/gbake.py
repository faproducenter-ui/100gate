import pickle,sys,time,xatlas
from gbody import *;from bake import *;from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import dijkstra
t0=time.time();S=int(sys.argv[1]) if len(sys.argv)>1 else 2048;O=pickle.load(open('cloth.pkl','rb'));P0,T0,W0,names,par,J,tip=O['body'];ix={b:i for i,b in enumerate(names)}
def tri(F):q=[];[q.extend([(f[0],f[i],f[i+1]) for i in range(1,len(f)-1)]) for f in F];return np.array(q)
def comp(V,T,*ex):u,i=np.unique(T,return_inverse=True);return (V[u],i.reshape(-1,3))+tuple(e[u] for e in ex)
def tm(V,T):return o3d.geometry.TriangleMesh(o3d.utility.Vector3dVector(V),o3d.utility.Vector3iVector(T))
def border(T):
    e=np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1);u,c=np.unique(e,axis=0,return_counts=True);return np.unique(u[c==1]),u
def largest(V,T,*ex):c,n,_=tm(V,T).cluster_connected_triangles();return comp(V,T[np.asarray(c)==int(np.argmax(n))],*ex)
def relax(V,T,n,keep=None):# Taubin: takes the saw teeth away, keeps the folds
    E=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]);E=np.concatenate([E,E[:,::-1]]);d=np.maximum(np.bincount(E[:,0],minlength=len(V)),1)[:,None];b,_=border(T);w=np.ones((len(V),1));w[b]=.25
    for i in range(n):
        for s in(.52,-.54):V=V+s*w*(np.stack([np.bincount(E[:,0],V[E[:,1],k],len(V)) for k in range(3)],1)/d-V)
    return V
def subdiv(V,T,ex,n=1):
    for _ in range(n):
        m=tm(V,T).subdivide_loop(1);Vn=np.asarray(m.vertices);Tn=np.asarray(m.triangles);k=cKDTree(V);E=np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1);E=np.unique(E,axis=0)
        # values for the new points come from the ends of the edge they were born on
        M=(V[E[:,0]]+V[E[:,1]])/2;src=np.concatenate([V,M]);val=np.concatenate([ex,(ex[E[:,0]]+ex[E[:,1]])/2]);d,q=cKDTree(src).query(Vn,k=1);ex=val[q];V,T=Vn,Tn
    return V,T,ex
hands=[i for b,i in ix.items() if any(q in b for q in('hand','thumb','index','middle','ring','pinky'))]
high={};low={}
n=int(round(len(O['shroud'][0])**.5));LS=1.40;g=np.stack(np.meshgrid(np.linspace(-.5,.5,n)*LS,np.linspace(-.5,.5,n)*LS,indexing='ij'),-1).reshape(-1,2)
for k,rl,nl,smo in(('shroud',4,6300,5),('robe',3,5200,5),('trousers',3,2600,5)):
    V,F=O[k];T=tri(F);par2=g if k=='shroud' else np.stack([np.arctan2(V[:,1]-.02,V[:,0]-(np.sign(V[:,0])*.09 if k=='trousers' else 0))*(.11 if k=='trousers' else .2),V[:,2]],1);V,T,par2=largest(V,T,par2);V=relax(V,T,smo)
    b,E=border(T);l=np.linalg.norm(V[E[:,0]]-V[E[:,1]],axis=1);G_=coo_matrix((l,(E[:,0],E[:,1])),shape=(len(V),)*2).tocsr();d=dijkstra(G_,directed=False,indices=b,min_only=True,limit=.12);d[~np.isfinite(d)]=.12
    ex=np.concatenate([par2,d[:,None]],1);Vh,Th,eh=subdiv(V,T,ex,1);high[k]=(Vh,Th,eh);m=tm(V,T).simplify_quadric_decimation(nl,boundary_weight=3.);low[k]=(np.asarray(m.vertices),np.asarray(m.triangles));print(k,len(V),'high',len(Vh),'low',len(low[k][1]),round(time.time()-t0))
# bare parts of the body
hw=W0[:,hands].sum(1);lw=W0[:,[ix['lowerarm_l'],ix['lowerarm_r']]].sum(1);fw=W0[:,[ix[k] for k in('foot_l','foot_r','ball_l','ball_r')]].sum(1);cw=W0[:,[ix['calf_l'],ix['calf_r']]].sum(1)
Vs,Ts=smooth(P0,T0,2)
for k,w,nl in(('arms',(hw+lw)>.6,3000),('feet',((fw+cw)>.6)&(P0[:,2]<.42),1500)):
    t_=T0[w[T0].all(1)];V,T=comp(P0,t_);c=tm(V,T).simplify_quadric_decimation(nl,boundary_weight=2.);low[k]=(np.asarray(c.vertices),np.asarray(c.triangles));high[k]=(Vs,Ts,None)
order=['shroud','robe','trousers','arms','feet'];sc_={'shroud':1.,'robe':.92,'trousers':.85,'arms':1.7,'feet':1.3}
at=xatlas.Atlas();co=xatlas.ChartOptions();co.max_cost=16.;co.normal_deviation_weight=.6;co.max_iterations=3;co.straightness_weight=3.
for k in order:V,T=low[k];at.add_mesh((V*sc_[k]).astype(np.float32),T.astype(np.uint32),vnormals(V,T).astype(np.float32))
po=xatlas.PackOptions();po.resolution=2048;po.padding=5;po.bilinear=True;po.create_image=False
for q in np.arange(1100,400,-20):
    po.texels_per_unit=float(q);at.generate(co,po)
    if at.atlas_count==1 and at.width<=2048 and at.height<=2048:break
print('texels/m',q,'charts',at.chart_count,'use',round(at.utilization,2))
P=[];U=[];T=[];N=[];C=[];o=0
for i,k in enumerate(order):mp,t_,uv=at[i];V,tt=low[k];P.append(V[mp]);N.append(vnormals(V,tt)[mp]);U.append(uv);T.append(t_.astype(int)+o);o+=len(mp);C+=[i]*len(mp)
P=np.concatenate(P);N=np.concatenate(N);T=np.concatenate(T);C=np.array(C);U=np.concatenate(U).astype(np.float32);U=U*[at.width/2048,at.height/2048] if U.max()<=1.0001 else U/2048;print('low',len(P),len(T))
np.savez('glow.npz',P=P,U=U,T=T,N=N,part=C)
# ---------------- bake
SS=2;R=S*SS;fid,bc=raster(U,T,R);m=fid>=0;ixp=np.flatnonzero(m);f=fid[ixp];w=bc[ixp][...,None];p=(P[T[f]]*w).sum(1).astype(np.float32);nn=norm((N[T[f]]*w).sum(1)).astype(np.float32);part=C[T[f,0]];del w,bc
hp=p.copy();hn=nn.copy();ex=np.zeros((len(p),3),np.float32)
for i,k in enumerate(order):
    s=part==i;V,Tt,e=high[k];Nn=vnormals(V,Tt);sc=scene(V,Tt);d=.006 if i<3 else .004
    t,q,u=rays(sc,p[s]+nn[s]*d,-nn[s]);hnv=np.zeros((s.sum(),3),np.float32);ww=np.stack([1-u.sum(1),u[:,0],u[:,1]],1);ok=np.isfinite(t)&(t<2*d);q[~ok]=0;bn=norm((Nn[Tt[q]]*ww[...,None]).sum(1));ok&=(bn*nn[s]).sum(1)>.15
    bad=~ok;r=sc.compute_closest_points(o3d.core.Tensor(p[s][bad]));q[bad]=r['primitive_ids'].numpy();uu=r['primitive_uvs'].numpy();ww[bad]=np.stack([1-uu.sum(1),uu[:,0],uu[:,1]],1);a=(V[Tt[q]]*ww[...,None]).sum(1);b=norm((Nn[Tt[q]]*ww[...,None]).sum(1));fl=(b*nn[s]).sum(1)<.05;b[fl]=nn[s][fl];hp[s]=a;hn[s]=b
    if e is not None:ex[s]=(e[Tt[q]]*ww[...,None]).sum(1)
    print(k,'fallback',round(float(bad.mean()),3))
allV=[];allT=[];o=0
for k in order[:3]+['arms']:V,Tt,_=high[k];allV.append(V);allT.append(Tt+o);o+=len(V)
SA=scene(np.concatenate(allV),np.concatenate(allT));gm=m.reshape(R,R)[::SS,::SS];sel=np.zeros((R,R),bool);sel[::SS,::SS]=True;s1=sel.ravel()[ixp];ys,xs=np.divmod(ixp[s1],R);A=np.ones((S,S),np.float32)
a1=ao(SA,hp[s1]+hn[s1]*.002,hn[s1],R=.12,k=28);A[ys//SS,xs//SS]=a1;A=dilate(np.where(gm,A,0)[...,None],gm,8).reshape(S,S);A[A<=0]=1;Am=cv2.resize(A,(R,R),interpolation=cv2.INTER_LINEAR).ravel()[ixp];print('ao',round(time.time()-t0))
c3=lambda *a:np.array(a,np.float32);x=hp;cl=part<3;dist=ex[:,2];uv2=np.zeros_like(p);uv2[:,:2]=ex[:,:2];uv2[:,2]=part*3.7
big=noise(x,4.5,4,0,1);mid=noise(x,15,5,0,2);fine=noise(x,75,4,0,3);hi_=noise(x,420,2,0,4);warp=noise(uv2*[1,.05,1],900,1,0,5);weft=noise(uv2*[.05,1,1],900,1,0,6)
u_=uv2[:,0]+mid*.0006;v_=uv2[:,1]+fine*.0006;weave=np.sin(u_*np.pi*2/.0030)*np.sin(v_*np.pi*2/.0030);thread=.55*warp+.45*weft
cav=np.clip(1-Am,0,1)
col=np.where((part==0)[:,None],c3(.285,.268,.232),np.where((part==1)[:,None],c3(.185,.182,.170),c3(.085,.092,.098))).astype(np.float32)
col=mix(col,col*c3(.62,.55,.46),ss(-.10,.38,big+.3*mid));edge=ss(.02,.0,np.abs(big-.06+.18*mid));col=mix(col,col*c3(.50,.40,.30),edge*.55)  # tide marks
low_=ss(.62,.12,x[:,2]+mid*.10);col=mix(col,c3(.050,.043,.036),low_*.80);hem=ss(.055,.0,dist+mid*.03);col=mix(col,c3(.045,.036,.029),hem*.70)
mold=worley(x+np.stack([fine,mid,fine],1)*.012,55,7)[:,0];col=mix(col,c3(.035,.036,.030),(1-ss(.12,.24,mold))*ss(.02,.3,noise(x,5,2,0,9))*.75);col*=(1+.22*thread+.16*fine+.10*hi_)[:,None];col=mix(col,c3(.030,.025,.021),np.clip(cav*1.15-.12,0,1)*.80)
# damp marks where the eyes and the mouth press through the cloth
mh=MH();hj=J['head'];M_=None
fa=O.get('face')
if fa is None:
    import gbody as gb;mm,PP,TT,WW,nm_,_,JJ,_t=gb.ghost_body();g_=mm.groups;eye=[]
    # nose tip, eyes: lowest-y points of the posed head
    H_=WW[:,ix['head']]>.9;Vw=mm.world()[:mm.nb];
    def near(c):return PP[np.argmin(np.linalg.norm(Vw-c,axis=1))]
    e1=Vw_eye=mm.world()[list(g_['helper-l-eye'])].mean(0);e2=mm.world()[list(g_['helper-r-eye'])].mean(0);mo=mm.world()[list(g_['helper-upper-teeth'])].mean(0);fa=[near(e1+[0,-.014,0]),near(e2+[0,-.014,0]),near(mo+[0,-.025,-.008])]
fd=nrm(np.cross(fa[1]-fa[0],fa[2]-fa[0]));fd=fd if fd[1]<0 else -fd
for c,rx,rz,k in((fa[0],.022,.030,.94),(fa[1],.021,.032,.94),(fa[2],.032,.021,.88)):
    s=part==0;q=x[s]-c.astype(np.float32);al=q@fd.astype(np.float32);l=q-al[:,None]*fd.astype(np.float32);dd=np.sqrt((l[:,0]/rx)**2+(l[:,2]/rz)**2)+mid[s]*.28;run=np.exp(-(l[:,0]/(rx*.35))**2)*ss(.0,-.03,l[:,2])*ss(-.22,-.05,l[:,2]+mid[s]*.1)*(.55 if rx<.02 else .3);a_=(1-ss(.35,1.35,dd)+run)*(al>-.03)*(al<.16);col[s]=mix(col[s],c3(.020,.013,.010),np.clip(a_,0,1)*k)
# ---- skin of hands and feet: waxy, blue in the depth, black nails
sk=~cl;xs_=x[sk]
if sk.any():
    fw_=np.clip(ss(.30,.0,xs_[:,2]),0,1);c=np.broadcast_to(c3(.215,.200,.178),xs_.shape).copy();c=mix(c,c3(.120,.110,.118),ss(-.15,.4,mid[sk]+big[sk]*.5)*.75);c=mix(c,c3(.060,.046,.044),np.clip(cav[sk]*1.3-.05,0,1)*.7);vein=noise(xs_+np.stack([fine[sk],mid[sk],fine[sk]],1)*.01,34,3,1,31);c=mix(c,c3(.060,.062,.090),ss(.80,.95,vein)*.45)
    kd=np.full(len(xs_),9.);
    for s_ in'lr':
        for f_ in('thumb','index','middle','ring','pinky'):kd=np.minimum(kd,np.linalg.norm(xs_-tip[f'{f_}_03_{s_}'].astype(np.float32),axis=1))
    c=mix(c,c3(.028,.020,.019),ss(.055,.008,kd+mid[sk]*.012)*.85);toe=ss(.045,.0,xs_[:,2]+mid[sk]*.02)*ss(-.02,-.14,xs_[:,1]);c=mix(c,c3(.034,.026,.023),np.clip(toe+ss(.022,.0,xs_[:,2])*.8,0,1)*.8);c*=(1+.2*fine[sk]+.12*hi_[sk])[:,None];col[sk]=c
height=np.where(cl,weave*.00016+thread*.00022+fine*.0011+mid*.0016,fine*.0005+hi_*.00012+noise(x,150,3,1,33)*.00030).astype(np.float32);rough=np.where(cl,.90-.10*low_-.15*hem,.55+.08*fine).astype(np.float32)
# ---- torn edges, threads and holes
rag=.006+.022*np.clip(noise(uv2,11,3,0,41)+.35,0,1)+.016*np.clip(noise(uv2,46,2,0,42),0,1);thr=np.maximum(warp,weft);al=np.where(dist>rag,1.,np.where((dist>rag*.35)&(thr>.30),1.,0.));wh=worley(uv2+np.stack([fine,mid,fine],1)*.006,9.,43)[:,0];big_h=noise(uv2,3.2,2,0,44);hole=(wh<.085+.10*np.clip(big_h,0,1))&(thr<.34)&(dist<.119999*1.0);hole2=(worley(uv2+np.stack([fine,mid,fine],1)*.004,21.,45)[:,0]<.075)&(thr<.30)
al=np.where(cl&(hole|hole2),0.,al);keep=(part==0)&(np.linalg.norm(x-hj-c3(0,-.03,.06),axis=1)<.20);al=np.where(keep&(dist>.05),1.,al);al=np.where(cl,al,1.).astype(np.float32);print('open',round(float(1-al[cl].mean()),3),'paint',round(time.time()-t0))
import gc;col=np.clip(col,.002,1).astype(np.float32);del x,uv2,big,mid,fine,hi_,warp,weft,u_,v_,weave,thread,cav,edge,low_,hem,mold,ex,hp,Am,rag,thr,wh,big_h,hole,hole2;gc.collect();mR=m.reshape(R,R)
def grid(v):q=np.zeros(R*R,np.float32);q[ixp]=v;return dilate(q.reshape(R,R,1),mR,3)[...,0]
def df(v):q=grid(v);return (np.roll(q,-1,1)-np.roll(q,1,1)).ravel()[ixp],(np.roll(q,-1,0)-np.roll(q,1,0)).ravel()[ixp]
dhx,dhy=df(height);d_=[df(p[:,k]) for k in range(3)];dpx=np.stack([q[0] for q in d_],1);dpy=np.stack([q[1] for q in d_],1);del d_,height;inn=cv2.erode(mR.astype(np.uint8),np.ones((3,3),np.uint8)).ravel()[ixp]>0
r1=np.cross(dpy,hn);r2=np.cross(hn,dpx);det=(dpx*r1).sum(1);ok=(np.abs(det)>1e-12)&inn;gr=np.zeros_like(hn);gr[ok]=((r1*dhx[:,None]+r2*dhy[:,None])[ok])/det[ok][:,None];ln=np.linalg.norm(gr,axis=1,keepdims=True);gr*=np.minimum(1,.8/np.maximum(ln,1e-6));fn=norm(hn-gr);del r1,r2,gr,dpx,dpy;gc.collect()
X,Y=tangent_frame(P,U,T,f,nn);tn=norm(np.stack([(fn*X).sum(1),(fn*Y).sum(1),np.maximum((fn*nn).sum(1),.08)],1));del X,Y,fn;gc.collect()
def img(v,ch,n=10):
    v=v.reshape(-1,ch);o=[]
    for k in range(ch):q=np.zeros(R*R,np.float32);q[ixp]=v[:,k];o.append(cv2.resize(dilate(q.reshape(R,R,1),mR,n)[...,0],(S,S),interpolation=cv2.INTER_AREA))
    return np.stack(o,2)
Cc=img(col,3);Q=norm(img(tn,3));Ro=img(rough,1)[...,0];Al=img(al,1)[...,0];sr=np.where(Cc<=.0031308,Cc*12.92,1.055*np.power(np.maximum(Cc,1e-6),1/2.4)-.055)
cv2.imwrite('gho_col.png',(np.clip(np.concatenate([sr[:,:,::-1],Al[...,None]],2),0,1)*255+.5).astype(np.uint8));cv2.imwrite('gho_nrm.png',((Q*.5+.5)*255+.5).astype(np.uint8)[:,:,::-1]);cv2.imwrite('gho_orm.png',(np.stack([np.zeros_like(Ro),Ro,np.clip(A,0,1)],2)*255+.5).astype(np.uint8));print('done',round(time.time()-t0))
