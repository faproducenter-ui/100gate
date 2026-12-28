import pickle,time,sys
from body import *;from bake import *;from sdf import ev,masks
t0=time.time();S=int(sys.argv[1]) if len(sys.argv)>1 else 2048;SS=2
D,H=pickle.load(open('high.pkl','rb'));L=np.load('low.npz');P,U,T,N,PT_=[L[k] for k in('P','U','T','N','part')]
iw={b:i for i,b in enumerate(ORDER)};J=D['J']
R=S*SS;fid,bc=raster(U,T,R);m=fid>=0;ix=np.flatnonzero(m);f=fid[ix];w=bc[ix][...,None]
p=(P[T[f]]*w).sum(1).astype(np.float32);n=norm((N[T[f]]*w).sum(1)).astype(np.float32);part=PT_[T[f,0]];print('texels',len(p),round(time.time()-t0))
hp=np.empty_like(p);hn=np.empty_like(n);cu=np.zeros(len(p),np.float32)
def curv(V,T,it):
    n_=vnormals(V,T);E=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]);d=np.maximum(np.bincount(E[:,0],minlength=len(V)),1)
    q=np.stack([np.bincount(E[:,0],V[E[:,1],k],len(V)) for k in range(3)],1)/d[:,None];c=((V-q)*n_).sum(1)
    for _ in range(it):c=.4*c+.6*np.bincount(E[:,0],c[E[:,1]],len(V))/d
    return n_,c
cl=H['claw'];clV=np.concatenate([cl[0],cl[0]*[-1,1,1]]);clT=np.concatenate([cl[1],cl[1][:,::-1]+len(cl[0])])
def two(h):V,T=h;return np.concatenate([V,V*[-1,1,1]]),np.concatenate([T,T[:,::-1]+len(V)])
for i,(hv,d) in enumerate(((H['body'],.007),(two(H['hand']),.0045),(two(H['foot']),.006),(H['skull'],.0035),((clV,clT),.002))):
    k=part==i;V,Tt=hv;c0=np.linalg.norm(V[Tt[0,0]]-V[Tt[0,1]]);Nn,c=curv(V,Tt,3 if i in(0,) else 5);cc=c/ (np.abs(c).mean()*3+1e-9)
    s=scene(V,Tt);a,b,q=project(s,V,Tt,Nn,p[k],n[k],d)
    fl=(b*n[k]).sum(1)<.05;b[fl]=norm(b[fl]+n[k][fl]*1.2);hp[k]=a;hn[k]=b;cu[k]=cc[Tt[q]].mean(1)
print('projected',round(time.time()-t0));allV,allT=H['all'];SA=scene(np.concatenate([allV,clV]),np.concatenate([allT,clT+len(allV)]))
# soft shadow in the hollows, at the final size
low=np.zeros(R*R,bool);low[ix]=True;g=low.reshape(R,R)[::SS,::SS];sel=np.zeros((R,R),bool);sel[::SS,::SS]=True;s1=sel.ravel()[ix];A=np.ones((S,S),np.float32);ys,xs=np.divmod(ix[s1],R)
a_=ao(SA,hp[s1]+hn[s1]*.0008,hn[s1],R=.11,k=36);A[ys//SS,xs//SS]=a_;A=dilate(A[...,None],g,10)[...,0] if False else A
Am=cv2.resize(A,(R,R),interpolation=cv2.INTER_LINEAR).ravel()[ix];print('ao',round(time.time()-t0))
sc=scene(D['V'],D['T']);cp=[];CH_=3000000
W=np.zeros((len(p),len(ORDER)),np.float32)
for i in range(0,len(p),CH_):
    r=sc.compute_closest_points(o3d.core.Tensor(hp[i:i+CH_]));q=r['primitive_ids'].numpy();u=r['primitive_uvs'].numpy();ww=np.stack([1-u.sum(1),u[:,0],u[:,1]],1);W[i:i+CH_]=(D['W'][D['T'][q]]*ww[...,None]).sum(1)
gw=lambda *k:W[:,[i for b,i in iw.items() if any(q in b for q in k)]].sum(1)
hand=gw('hand','thumb','index','middle','ring','pinky');foot=gw('foot','ball');fore=gw('lowerarm');shin=gw('calf');head=part==3;claw=part==4
# ---- fibres run along the limbs: squeeze the noise space along the bone
x=hp*1.;fx=x.copy()
for b in('upperarm_l','lowerarm_l','hand_l','thigh_l','calf_l','upperarm_r','lowerarm_r','hand_r','thigh_r','calf_r'):
    ax=nrm(J[b][1]-J[b][0]).astype(np.float32);fx-=(W[:,iw[b]]*.82*((x-J[b][0].astype(np.float32))@ax))[:,None]*ax
fx[:,2]-=(gw('neck_01')*.75*(x[:,2]-1.6))
big=noise(x,5,4,0,1);mid=noise(x,17,5,0,2);fine=noise(x,70,4,0,3);fib=noise(fx,95,4,1,4);fib2=noise(fx,260,3,0,5);pore=noise(x,620,2,0,6);wr=noise(x*[1,1,1.9]+np.stack([mid,mid,big],1)*.02,48,4,1,8);cr=worley(x+np.stack([mid,fine,mid],1)*.006,46,3);crack=cr[:,1]-cr[:,0]
nks=(part==0)&(np.abs(hp[:,2]-D['por'][2])<.12);dk=np.ones(len(p),np.float32);dk[nks]=ev(hp[nks],np.full(nks.sum(),1.,np.float32),D['ps'][D['nbody']:]);Am=np.maximum(Am,.62*(1-ss(.004,.022,dk)));A[ys//SS,xs//SS]=Am[s1];cav=np.clip(1-Am,0,1);hi=np.clip(cu,0,1.4);lo_=np.clip(-cu,0,1.4)
c3=lambda *a:np.array(a,np.float32)
# ---- skin: grey, thin, yellow over bone, dark towards the ends
col=np.broadcast_to(c3(.215,.184,.146),p.shape).copy();col=mix(col,c3(.122,.112,.106),ss(-.10,.35,big+.35*mid));col=mix(col,c3(.275,.218,.142),ss(.02,.40,-big+.3*mid)*.7)
liv=ss(.02,.42,mid+big*.5);col=mix(col,c3(.105,.062,.066),liv*.62);col=mix(col,c3(.33,.285,.205),np.clip(hi*.75,0,.60)*(1-liv*.5));spots=worley(x+np.stack([fine,mid,fine],1)*.01,38,71)[:,0];col=mix(col,c3(.075,.048,.038),(1-ss(.10,.26,spots+.10*fine))*ss(-.05,.25,noise(x,6,2,0,77))*.7)
end=np.clip(ss(.35,1.,hand)*(.45+.55*ss(-.35,.35,mid))+.0,0,1)*.62+ss(.5,1.,foot)*.55*(.5+.5*ss(-.3,.3,mid))+(shin+fore)*.12;col=mix(col,c3(.040,.031,.027),np.clip(end,0,.88))
vein=noise(fx+np.stack([fine,mid,fine],1)*.012,24,3,1,11);vn=ss(.80,.95,vein)*(fore+shin*.8+gw('thigh')*.7+gw('upperarm')+gw('neck')*.8+gw('clavicle','spine_03')*.4)*ss(-.1,.3,noise(x,8,2,0,13));col=mix(col,c3(.052,.036,.046),np.clip(vn,0,1)*.60)
col=mix(col,c3(.045,.024,.017),np.clip(cav*1.25-.10,0,1)*.90);col=mix(col,c3(.075,.043,.029),np.clip(lo_*.6,0,.55));col*=(1+.30*fine+.22*fib2+.34*(fib-.45)+.12*pore)[:,None]
rough=.66+.10*fine-.10*hi*.6;trunk=gw('spine','pelvis','clavicle','neck');height=fib*.00080*(1-hand*.45)+fib2*.00026+pore*.00012+wr*.0011*ss(-.2,.5,trunk)+fine*.0008-(1-ss(.0,.10,crack))*.00045*(1-hand*.5)
# ---- sores where skin is thin over bone
def sore(c,r,k=1.):
    global col,rough,height
    for sg in k if isinstance(k,tuple) else (1,):
        q=np.asarray(c,np.float32)*[sg,1,1];d=np.linalg.norm((x-q)/np.asarray(r,np.float32),axis=1)
        if d.min()>1.6:continue
        d=d+mid*.55+fine*.35;a=1-ss(.55,.92,d);rim=ss(.45,.8,d)*(1-ss(.85,1.35,d))
        col=mix(col,c3(.050,.017,.014),np.clip(rim,0,1)*.75);fl=c3(.040,.0085,.0070)[None]*(1+.6*fib[:,None])+ss(.25,.75,fib)[:,None]*c3(.040,.013,.009)+ss(.1,.5,mid)[:,None]*c3(.018,.012,.007);col=col+(fl-col)*(a*.88)[:,None]
        rough=rough+(.50-rough)*a;height=height-a*.0022+rim*.0008+a*fib*.0012
el,sh,wrj,kn,hipj=[J[k][0] for k in('lowerarm_l','upperarm_l','hand_l','calf_l','thigh_l')]
sore(el+[.0,.022,.012],(.030,.030,.050),(1,-1));sore(el*.6+wrj*.4+[0,.02,.02],(.018,.02,.036),(-1,));sore(sh+[.012,-.012,.045],(.030,.03,.022),(1,));sore(hipj+[.045,-.02,.03],(.02,.03,.045),(1,-1))
sore(kn+[-.005,-.045,-.03],(.022,.03,.030),(1,));sore([.075,-.12,1.44],(.026,.05,.020),(-1,));sore([.09,.09,1.40],(.024,.05,.034),(1,));sore([.02,.07,1.17],(.026,.05,.022),(1,));sore(kn*.55+J['foot_l'][0]*.45+[0,-.03,0],(.016,.03,.050),(-1,))
# ---- skull: old bone, a cap of dried skin with a torn edge, flesh, teeth
if head.any():
    hh=head;xh=x[hh];ps=D['ps'][D['nbody']:];M=np.empty((len(xh),7),np.float32)
    for i in range(0,len(xh),2000000):M[i:i+2000000]=masks(xh[i:i+2000000],ps,7)
    A_=np.exp(-np.maximum(M,0)/.0011);A_/=A_.sum(1,keepdims=True)+1e-9;ch,mh,fh,bh,wh=cav[hh],mid[hh],fine[hh],big[hh],worley(xh+np.stack([fh_:=fine[hh],mid[hh],fh_],1)*.010,30,9);ckh=wh[:,1]-wh[:,0]
    loc=(xh-D['por'])@rotx(6)/D['SK']  # skull's own axes, metres
    bone=np.broadcast_to(c3(.300,.240,.150),xh.shape).copy();bone=mix(bone,c3(.125,.078,.040),ss(-.15,.45,mh+bh*.6)*.80);bone=mix(bone,c3(.40,.34,.225),np.clip(hi[hh],0,1)*.45);ck=(1-ss(.0,.035,ckh))*ss(-.05,.35,noise(xh,14,2,0,21));bone=mix(bone,c3(.05,.032,.02),ck*.85)
    skin=col[hh]*1.02;edge=loc[:,2]-.052+.55*np.maximum(loc[:,1]*-1-.02,0)*-.25+mh*.020+fh*.010+np.where(loc[:,1]>.03,.07,0)*ss(.02,.06,loc[:,1]);sk_=ss(-.0022,.0022,edge);sk_*=1-ss(.02,.06,np.abs(loc[:,0])*0+noise(xh,22,3,0,31)-.24);rimh=np.exp(-(edge/.0045)**2)
    ho=sk_*.0013+rimh*.0007+fib[hh]*.0006*sk_+wr[hh]*.0006*sk_+fh*.0006*(1-sk_)-ck*.0010+pore[hh]*.00010
    c_=bone+(skin-bone)*sk_[:,None];c_=mix(c_,c3(.12,.055,.035),rimh*.55*(1-A_[:,TOOTH]))
    fl=c3(.075,.013,.010)[None]*(1+.8*(fib[hh]-.3))[:,None]+c3(.035,.013,.008)[None]*ss(.1,.6,mh)[:,None];tz=np.clip(np.abs(loc[:,2]+.050)/.018,0,1);tooth=np.broadcast_to(c3(.36,.275,.140),xh.shape).copy();tooth=mix(tooth,c3(.105,.052,.020),ss(.40,1.,tz)*.85);tooth=mix(tooth,c3(.10,.055,.03),ss(.1,.6,mh)*.45)
    dark=np.broadcast_to(c3(.022,.009,.008),xh.shape);eye=np.broadcast_to(c3(.050,.042,.032),xh.shape).copy()
    ey=np.minimum(*[np.linalg.norm(loc-np.array([s*.0275,-.0705,.0135],np.float32),axis=1) for s in(1,-1)]);eye=mix(eye,c3(.012,.009,.008),1-ss(.0030,.0042,ey))
    b_=A_[:,BONE]+A_[:,SKIN];C=c_*b_[:,None]+fl*A_[:,FLESH:FLESH+1]+tooth*A_[:,TOOTH:TOOTH+1]+dark*A_[:,DARK:DARK+1]*.8+c_*.2*A_[:,DARK:DARK+1]+eye*A_[:,EYE:EYE+1]
    nk=ss(-.012,.004,-loc[:,2]-.022-.35*np.abs(loc[:,1]-.02))*(loc[:,1]>-.03)*(1-A_[:,TOOTH]);C=mix(C,c3(.11,.05,.035),np.clip(ch*1.25-.15,0,1)*(1-.45*A_[:,TOOTH])*.9)*(1+.12*fh+.06*pore[hh])[:,None]
    col[hh]=C;rough[hh]=(.56+.10*fh)*b_+.34*A_[:,FLESH]+.30*A_[:,TOOTH]+.5*A_[:,DARK]+.07*A_[:,EYE];height[hh]=ho*b_+(fib[hh]*.0006)*A_[:,FLESH]+fh*.00012*A_[:,TOOTH]
if claw.any():
    xc=x[claw];col[claw]=mix(np.broadcast_to(c3(.085,.062,.040),xc.shape),c3(.21,.165,.10),ss(-.2,.5,noise(xc,160,3,0,51)));rough[claw]=.38;height[claw]=noise(fx[claw],420,3,1,52)*.00016
# ground dirt on the soles and toes
gd_=ss(.030,.0,x[:,2]+mid*.02);col=mix(col,c3(.045,.036,.028),gd_*.75);rough=rough+(.9-rough)*gd_*.6
print('paint',round(time.time()-t0))
# ---- height becomes normal, inside the picture; steps are measured on the surface
import gc
col=col.astype(np.float32);rough=rough.astype(np.float32);height=height.astype(np.float32)
del W,x,fx,D,H,big,mid,fine,fib,fib2,pore,wr,cr,crack,cav,hi,lo_,liv,end,vein,vn,spots,Am,hand,foot,fore,shin,trunk,hp,cu,SA,sc,allV,allT,bc,w,gd_,dk,nks;gc.collect()
mR=m.reshape(R,R)
def grid(v):q=np.zeros(R*R,np.float32);q[ix]=v;return dilate(q.reshape(R,R,1),mR,3)[...,0]
def df(v):q=grid(v);return (np.roll(q,-1,1)-np.roll(q,1,1)).ravel()[ix],(np.roll(q,-1,0)-np.roll(q,1,0)).ravel()[ix]
dhx,dhy=df(height);d_=[df(p[:,k]) for k in range(3)];dpx=np.stack([q[0] for q in d_],1);dpy=np.stack([q[1] for q in d_],1);del d_,p,height;gc.collect()
inn=cv2.erode(m.reshape(R,R).astype(np.uint8),np.ones((3,3),np.uint8)).ravel()[ix]>0
r1=np.cross(dpy,hn);r2=np.cross(hn,dpx);det=(dpx*r1).sum(1);ok=(np.abs(det)>1e-12)&inn;gr=np.zeros_like(hn);gr[ok]=((r1*dhx[:,None]+r2*dhy[:,None])[ok])/det[ok][:,None]
ln=np.linalg.norm(gr,axis=1,keepdims=True);gr*=np.minimum(1,.9/np.maximum(ln,1e-6));fn=norm(hn-gr)
Tx,Ty=tangent_frame(P,U,T,f,n);tn=np.stack([(fn*Tx).sum(1),(fn*Ty).sum(1),np.maximum((fn*n).sum(1),.08)],1);tn=norm(tn)
del dpx,dpy,r1,r2,gr,Tx,Ty,fn,hn,n;gc.collect()
def img(v,ch):
    v=v.reshape(-1,ch);o=[]
    for k in range(ch):q=np.zeros(R*R,np.float32);q[ix]=v[:,k];o.append(cv2.resize(dilate(q.reshape(R,R,1),mR,10)[...,0],(S,S),interpolation=cv2.INTER_AREA))
    return np.stack(o,2)
C=img(np.clip(col,.002,1),3);Q=img(tn,3);Q=norm(Q);Ro=img(np.clip(rough,.05,.98),1)[...,0];Ao=cv2.erode(A,np.ones((1,1)));mm_=cv2.resize(m.reshape(R,R).astype(np.uint8),(S,S),interpolation=cv2.INTER_NEAREST)>0;Ao=dilate(np.where(g,A,0)[...,None],g,8).reshape(S,S);Ao[~(Ao>0)]=1
srgb=np.where(C<=.0031308,C*12.92,1.055*np.power(np.maximum(C,1e-6),1/2.4)-.055)
cv2.imwrite('mon_col.png',(np.clip(srgb,0,1)*255+.5).astype(np.uint8)[:,:,::-1]);cv2.imwrite('mon_nrm.png',((Q*.5+.5)*255+.5).astype(np.uint8)[:,:,::-1]);cv2.imwrite('mon_orm.png',(np.stack([np.zeros_like(Ro),Ro,np.clip(Ao,0,1)],2)*255+.5).astype(np.uint8))
print('done',round(time.time()-t0))
