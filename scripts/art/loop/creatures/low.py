import pickle,time,xatlas
from monster import *
t=time.time();D,H=pickle.load(open('high.pkl','rb'));nb=D['nbody'];ps=D['ps'];bp=ps[:nb];bp=bp[bp['mat']!=CLAW];F=Field(D['Vs'],D['Ts'])
if 'body' not in H:
    V,T=F.mesh(bp,D['V'].min(0)-.05,D['V'].max(0)+.12,.0019);H['body']=(V,T);pickle.dump((D,H),open('high.pkl','wb'));print('body',len(V),time.time()-t)
def dec(V,T,n):
    m=o3d.geometry.TriangleMesh(o3d.utility.Vector3dVector(V),o3d.utility.Vector3iVector(T)).simplify_quadric_decimation(n);m.remove_degenerate_triangles();m.remove_unreferenced_vertices();return np.asarray(m.vertices),np.asarray(m.triangles)
def biggest(V,T,keep=1):
    m=o3d.geometry.TriangleMesh(o3d.utility.Vector3dVector(V),o3d.utility.Vector3iVector(T));c,n,_=m.cluster_connected_triangles();c=np.asarray(c);n=np.asarray(n);k=np.isin(c,np.argsort(-n)[:keep]);return comp(V,T[k])
def comp(V,T):u,i=np.unique(T,return_inverse=True);return V[u],i.reshape(-1,3)
V,T=biggest(*H['body']);sk=ps[nb:]
# detail where it matters: thin the trunk harder than hands and feet
d=ev(V,np.full(len(V),1.,np.float32),sk);T=T[~(d[T]<-.004).all(1)];V,T=comp(V,T)
Vb,Tb=dec(V,T,11600);print('body low',len(Vb),len(Tb))
Vs,Ts=biggest(*H['skull'],keep=3);Vs,Ts=dec(Vs,Ts,6200);print('skull low',len(Vs),len(Ts))
def claw(c,sg,r):# swept, five sided, bent
    c=np.array(c)*[sg,1,1];Q=np.vstack([2*c[0]-c[1],c,2*c[-1]-c[-2]]);P_=[];
    for i in range(3):
        for t_ in(0,.5):p0,p1,p2,p3=Q[i:i+4];P_.append(.5*(2*p1+(p2-p0)*t_+(2*p0-5*p1+4*p2-p3)*t_**2+(3*p1-p0-3*p2+p3)*t_**3))
    P_=np.array(P_+[c[-1]]);R_=np.interp(np.linspace(0,1,7),[0,.33,.66,1],np.array(r)*1.04);v=[];f=[];n=6;up=nrm(c[0]-c[-1]+[0,0,.02])
    for i in range(6):
        a=nrm(P_[min(i+1,6)]-P_[max(i-1,0)]);e=nrm(np.cross(a,[sg*.3,.2,1]));g=np.cross(a,e)
        for k in range(n):v.append(P_[i]+R_[i]*(e*np.cos(k*2*np.pi/n)+g*np.sin(k*2*np.pi/n)))
    v.append(P_[-1])
    for i in range(5):
        for k in range(n):a_,b_=i*n+k,i*n+(k+1)%n;f+=[(a_,b_,b_+n),(a_,b_+n,a_+n)]
    for k in range(n):f.append((5*n+k,5*n+(k+1)%n,6*n))
    v=np.array(v);f=np.array(f);N=np.cross(v[f[0,1]]-v[f[0,0]],v[f[0,2]]-v[f[0,0]])
    if N@(v[f[0,0]]-P_[0])<0:f=f[:,::-1]
    return v,f
cl=[]
rs=[np.array([.40,.36,.23,.03])*k for k in(.0092,.0095,.0088,.0078,.0092)];rt=[np.array([.46,.40,.25,.04])*k for k in(.0125,.0088,.0084,.008,.0078)]
for g,rr in((D['claws'],rs),(D['toes'],rt)):
    for c,r in zip(g,rr):
        for sg in(1,-1):cl.append(claw(c,sg,r))
o=0;Vc=[];Tc=[]
for v,f in cl:Vc.append(v);Tc.append(f+o);o+=len(v)
Vc=np.concatenate(Vc);Tc=np.concatenate(Tc);print('claws',len(Tc))
# texture space: hands, feet and skull get more room
iw={b:i for i,b in enumerate(ORDER)};sc0=scene_=o3d.t.geometry.RaycastingScene();sc0.add_triangles(o3d.core.Tensor(D['V'].astype(np.float32)),o3d.core.Tensor(D['T'].astype(np.uint32)))
def weights(P):
    r=sc0.compute_closest_points(o3d.core.Tensor(P.astype(np.float32)));q=r['primitive_ids'].numpy();u=r['primitive_uvs'].numpy();w=np.stack([1-u.sum(1),u[:,0],u[:,1]],1);return (D['W'][D['T'][q]]*w[...,None]).sum(1)
Wb=weights(Vb);hf=Wb[:,[i for b,i in iw.items() if any(k in b for k in('hand','index','middle','ring','pinky','thumb'))]].sum(1);ff=Wb[:,[i for b,i in iw.items() if 'foot' in b or 'ball' in b]].sum(1)
reg=np.where((hf[Tb]>.5).all(1),1,np.where((ff[Tb]>.5).all(1),2,0))
parts=[('body',Vb,Tb[reg==0],1.),('hand',Vb,Tb[reg==1],1.55),('foot',Vb,Tb[reg==2],1.2),('skull',Vs,Ts,1.75),('claw',Vc,Tc,1.3)]
at=xatlas.Atlas();co=xatlas.ChartOptions();co.max_cost=12.;co.normal_deviation_weight=.8;co.roundness_weight=.02;co.straightness_weight=3.;co.normal_seam_weight=1.;co.max_iterations=3
base=[]
for n,V,T,s in parts:v,t_=comp(V,T);base.append((n,v,t_));at.add_mesh((v*s).astype(np.float32),t_.astype(np.uint32),vnormals(v,t_).astype(np.float32))
po=xatlas.PackOptions();po.resolution=2048;po.padding=5;po.bilinear=True;po.rotate_charts=True;po.create_image=False
for tpm in np.arange(1400,600,-25):
    po.texels_per_unit=float(tpm);at2=at;at2.generate(co,po)
    if at2.atlas_count==1 and at2.width<=2048 and at2.height<=2048:break
print('texels per metre',tpm,at2.width,at2.height,'charts',at2.chart_count,'use',at2.utilization)
Ns=vnormals(Vb,Tb);from scipy.spatial import cKDTree
kb=cKDTree(Vb);P=[];U=[];TT=[];N=[];PT_=[];o=0
for i,(n,v,t_) in enumerate(base):
    mp,ix,uv=at2[i];P.append(v[mp]);U.append(uv);TT.append(ix.astype(int)+o);o+=len(mp);PT_+=[i]*len(mp);nn=vnormals(v,t_)[mp]
    if i<3:nn=Ns[kb.query(v[mp])[1]]          # no seam at the wrist and ankle
    N.append(nn)
P=np.concatenate(P);U=np.concatenate(U).astype(np.float32);TT=np.concatenate(TT);N=np.concatenate(N);PT_=np.array(PT_)
U=U*[at2.width/2048,at2.height/2048] if U.max()<=1.0001 else U/2048
print('low',len(P),len(TT));np.savez('low.npz',P=P,U=U,T=TT,N=N,part=PT_)
sheet([shot(P,TT,a,3,h=2.05,W=560,H=1000,ao=12,smooth=False) for a in(0,45,180)],'low.jpg')
