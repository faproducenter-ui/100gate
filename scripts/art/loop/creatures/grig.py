import pickle,sys
from gbody import *;from rigm import *;from rigm import qarc;from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import dijkstra
P0,T0,W0,bn,bpar,J0,tip0=pickle.load(open('cloth.pkl','rb'))['body'];Lg=np.load('glow.npz');P,U,T,N,C=[Lg[k] for k in('P','U','T','N','part')];GS=1.02
drop=[b for b in bn if '_03_' in b];keep=[b for b in bn if b not in drop];J={b:J0[b] for b in keep};PAR={b:bpar[b] for b in keep}
bi={b:i for i,b in enumerate(bn)}
# ---- cloth chains: joints lie in the cloth itself
sh=C==0;rb=C==1;chains={}
def slab(m,z,sel):
    q=m&(np.abs(P[:,2]-z)<.05);v=P[q];v=v[sel(v)];return v.mean(0) if len(v) else None
def chain(nm,dad,m,zs,sel):
    pts=[slab(m,z,sel) for z in zs];pts=[p for p in pts if p is not None];o=[]
    for i,p in enumerate(pts):b=f'{nm}_{i+1}';J[b]=p;PAR[b]=dad if i==0 else f'{nm}_{i}';keep.append(b);o.append(b)
    chains[nm]=o
hd=J['head'];fz=P[sh&(P[:,1]<hd[1]-.05)][:,2].min();tail=P[sh][np.argmin(P[sh][:,2])];print('front tip',tail.round(2))
zs=np.linspace(hd[2]-.10,tail[2]+.07,5);chain('front','head',sh,zs,lambda v:v[:,1]<np.minimum(hd[1]+.02,v[:,1].min()+.14))
for s,x in(('left',1),('right',-1)):
    a='l' if x>0 else 'r';m=sh&(P[:,0]*x>.12);lo=np.percentile(P[m&(P[:,1]>hd[1])][:,2],2);chain(s,f'upperarm_{a}',m,np.linspace(J[f'upperarm_{a}'][2]-.13,lo+.05,3),lambda v,x=x:v[:,0]*x>np.percentile(v[:,0]*x,55))
bk=sh&(P[:,1]>J['spine_03'][1]-.02)&(np.abs(P[:,0])<.12);chain('back','spine_03',bk,np.linspace(J['spine_03'][2]+.02,P[bk][:,2].min()+.05,3),lambda v:v[:,1]>-9)
hz=np.percentile(P[rb][:,2],1);hip=J['pelvis'][2]
for nm,sg in(('hemf',-1),('hemb',1)):m=rb&((P[:,1]-J['pelvis'][1])*sg>.02)&(np.abs(P[:,0])<.16);chain(nm,'pelvis',m,[hip-.10,(hip-.10+hz)/2],lambda v:v[:,1]>-9)
names=keep;ix={b:i for i,b in enumerate(names)};print('bones',len(names),{k:[J[b].round(2).tolist() for b in v] for k,v in chains.items()})
def gweights():
    fold=lambda b:b.replace('_03_','_02_') if '_03_' in b else b
    A=np.zeros((len(P0),len(names)))
    for i,b in enumerate(bn):A[:,ix[fold(b)]]+=W0[:,i]
    hand=[ix[b] for b in names if any(q in b for q in('hand','thumb','index','middle','ring','pinky'))];fore=[ix['lowerarm_l'],ix['lowerarm_r']];leg=[ix[b] for b in names if any(q in b for q in('thigh','calf','foot','ball'))]
    W=np.zeros((len(P),len(names)));sc=o3d.t.geometry.RaycastingScene
    def near(q,bad,k=24):# weights of the nearest body, some parts not allowed
        a=A.copy();a[:,bad]=0;ok=a.sum(1)>.6;t=cKDTree(P0[ok]);d,j=t.query(q,k=k);w=1/(d+.02)**2;w/=w.sum(1,keepdims=True);r=(a[ok][j]*w[...,None]).sum(1);return r/r.sum(1,keepdims=True)
    def weld(k):# the cloth as one sheet again, without the cuts of the texture
        s=np.flatnonzero(C==k);v=P[s];_,first,inv=np.unique(np.round(v*2e4).astype(np.int64),axis=0,return_index=True,return_inverse=True);inv=inv.reshape(-1);m=np.full(len(P),-1);m[s]=inv;t=m[T[(C[T]==k).all(1)]];e=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]);e=np.unique(np.sort(e,1),axis=0);e=e[e[:,0]!=e[:,1]];q=v[first];l=np.linalg.norm(q[e[:,0]]-q[e[:,1]],axis=1)+1e-6
        return s,inv,first,q,coo_matrix((np.r_[l,l],(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(len(q),)*2).tocsr()
    def robe(near):# a sleeve is what lies along the sleeve, not what hangs beside the arm
        s,inv,first,q,G_=weld(1);up=[ix['upperarm_l'],ix['upperarm_r']];arm=near(q,hand,14);trunk=near(q,hand+fore+up,24);a=np.zeros(len(q))
        for sd,x in(('l',1),('r',-1)):
            b,c=J[f'lowerarm_{sd}'],J[f'hand_{sd}'];src=np.argmin(np.linalg.norm(q-(b*.6+c*.4+np.array([x*.09,0,0])),axis=1));g=dijkstra(G_,directed=False,indices=src);a=np.maximum(a,1-ss(.34,.47,g));print('sleeve',sd,(g<.34).sum(),round(float(g[np.isfinite(g)].max()),2))
        o=arm*a[:,None]+trunk*(1-a[:,None]);return o[inv]
    ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
    s=C>=3;d,j=cKDTree(P0).query(P[s],k=3);w=1/(d+1e-5);w/=w.sum(1,keepdims=True);W[s]=(A[j]*w[...,None]).sum(1)
    W[C==0]=near(P[C==0],hand+fore+leg,60);W[C==1]=robe(near);W[C==2]=near(P[C==2],hand+fore,24)
    ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
    def hang(nm,m,mem):# the lower along the chain, the later the joint that carries it
        c=chains[nm];z=np.array([J[b][2] for b in c]);v=P[m];top=z[0]+.07;f=np.zeros((len(v),len(c)));lev=np.interp(-v[:,2],-np.r_[top,z],np.arange(len(c)+1));lo_=np.floor(lev).astype(int);fr=lev-lo_;dad=1-np.clip(lev,0,1)
        for i in range(len(c)):f[:,i]=np.where(lo_==i+1,1-fr,0)+np.where(lo_==i,fr,0)
        f[:,-1]+=np.where(lev>=len(c),0,0);k=mem[:,None]*(1-dad[:,None]);q=W[m]*(1-k)
        for i,b in enumerate(c):q[:,ix[b]]+=mem*f[:,i]
        W[m]=q/q.sum(1,keepdims=True)
    v=P[C==0];hx=hd[0];front=ss(hd[1]+.02,hd[1]-.07,v[:,1])*ss(.24,.13,np.abs(v[:,0]-hx));top=ss(hd[2]+.0,hd[2]+.07,v[:,2]);q=W[C==0];ht=np.maximum(top,front*ss(hd[2]-.22,hd[2]-.02,v[:,2]));q=q*(1-ht[:,None]);q[:,ix['head']]+=ht;W[C==0]=q
    side=lambda x,a:ss(.15,.25,v[:,0]*x)*(1-front);back=ss(J['spine_03'][1]-.02,J['spine_03'][1]+.06,v[:,1])*ss(.20,.08,np.abs(v[:,0]))*(1-front)
    hang('front',C==0,front);hang('left',C==0,side(1,'l'));hang('right',C==0,side(-1,'r'));hang('back',C==0,back)
    u=P[C==1];y0=J['pelvis'][1];inn=ss(.24,.12,np.abs(u[:,0]));hang('hemf',C==1,ss(y0-.01,y0-.09,u[:,1])*inn*.9);hang('hemb',C==1,ss(y0+.01,y0+.09,u[:,1])*inn*.9)
    # even it out over the cloth, so that no joint draws a crease
    for k in(0,1,2):
        s,inv,first,q,G_=weld(k);A_=(G_>0).astype(float);A_=A_.multiply(1/np.maximum(np.asarray(A_.sum(1)),1)).tocsr();w=W[s][first]
        for _ in range(9 if k==1 else 7):w=.45*w+.55*(A_@w)
        W[s]=w[inv]
    o=np.argsort(-W,1)[:,:4];w4=np.take_along_axis(W,o,1);w4/=w4.sum(1,keepdims=True);Z=np.zeros((len(P),len(names)),np.float32);np.put_along_axis(Z,o,w4.astype(np.float32),1);return Z,o,w4
R=Rig(names,PAR,J);R.hint={'calf_l':[0,-1,0],'calf_r':[0,-1,0]};SGN={'l':1,'r':-1};sn=np.sin;TAU=2*np.pi
hg={}
for s in'lr':
    h=nrm(np.cross(J[f'index_01_{s}']-J[f'hand_{s}'],J[f'pinky_01_{s}']-J[f'hand_{s}']))
    for f in('index','middle','ring','pinky'):
        a=nrm(np.cross(h,nrm(J[f'{f}_02_{s}']-J[f'{f}_01_{s}'])));t=tip0[f'{f}_03_{s}']-J0[f'{f}_03_{s}'];ax=nrm(J[f'{f}_01_{s}']-J[f'hand_{s}']);b=t-ax*(t@ax);v=J0[f'{f}_03_{s}']-J[f'{f}_01_{s}'];hg[f,s]=a if (qrot(qax(a,15),v)-v)@b>0 else -a
B=dict(px=0,py=0,pz=0,roll=0,prx=0,lx=0,ly=0,lz=0,hx=0,hy=0,hz=0,al=None,ar=None,gl=0,gr=0,cl=0,cr=0,wl=(0,0),wr=(0,0),pl=None,pr=None,fl=(0,0,0,0),fr=(0,0,0,0),ft=0)
SKW=None
def drape(c,k):
    """the front of the shroud lies over the face, the chin and the chest, and falls free only below them"""
    global SKW
    if SKW is None:
        W_=gweights()[0];rb_=C==1;hb=W0[:,bn.index('head')]>.6;A=np.zeros((hb.sum(),len(names)));A[:,ix['head']]=1;SKW=(np.concatenate([P[rb_],P0[hb]]),np.concatenate([W_[rb_],A]))
    d=PAR[c[0]];R.world(c[0],slerp(R.g[d],np.array([0,0,0,1.]) if R.g[d][3]>=0 else np.array([0,0,0,-1.]),.88));V=R.skin(*SKW);p=R.w[c[0]].copy();x0=p[0];V=V[np.abs(V[:,0]-x0)<.11];zz=np.arange(.55,2.0,.02);fr=np.array([V[np.abs(V[:,2]-z)<.03][:,1].min() if (np.abs(V[:,2]-z)<.03).any() else 1. for z in zz])-.030
    ends=[J[b] for b in c[1:]]+[J[c[-1]]+nrm(J[c[-1]]-J[c[-2]])*.13]
    for i,b in enumerate(c):
        rd=ends[i]-J[b];L=np.linalg.norm(rd);p=R.w[b].copy();best=0.
        for a in np.arange(-6,118,2.):
            u=np.array([0,-np.sin(np.radians(a)),-np.cos(np.radians(a))]);pts=p+u*L*np.array([.35,.6,.8,1.])[:,None];best=a
            if (pts[:,1]<=np.interp(pts[:,2],zz,fr)+.004).all():break
        u=np.array([rd[0]/L*.5,-np.sin(np.radians(best)),-np.cos(np.radians(best))]);R.world(b,slerp(R.g[b],qarc(rd,u),k))
def pose(p):
    q={**B,**p};R.l={b:np.array([0,0,0,1.]) for b in names};R.t=np.array([q['px'],q['py'],q['pz']]);R.fk();R.turn('pelvis',qe(q['prx'],q['roll'],0))
    for b,k in(('spine_01',.25),('spine_02',.35),('spine_03',.4)):R.turn(b,qe(q['lx']*k,q['ly']*k,q['lz']*k))
    R.turn('neck_01',qe(q['hx']*.4,q['hy']*.4,q['hz']*.4));R.turn('head',qe(q['hx']*.6,q['hy']*.6,q['hz']*.6))
    for s in'lr':
        x=SGN[s];R.turn(f'clavicle_{s}',qe(0,-x*q['c'+s],0));a=q['a'+s]
        if a is not None:# hand goes to a point, elbow looks away
            t,pole,k=a;t0=R.w[f'hand_{s}'].copy();R.ik(f'upperarm_{s}',f'lowerarm_{s}',f'hand_{s}',t0+(np.asarray(t)-t0)*k,np.asarray(pole))
            w=q['w'+s];R.turn(f'hand_{s}',qe(w[0],w[1],0))
        if q['p'+s] is not None:# fingers point along f, the palm faces n
            f,n,k2=q['p'+s];f0,n0=PALM[s];f=nrm(f);n=nrm(np.asarray(n)-f*(np.asarray(n)@f));fr3=lambda a,b:np.stack([a,b,np.cross(a,b)],1);M=fr3(f,n)@fr3(f0,n0).T
            from scipy.spatial.transform import Rotation;Q=Rotation.from_matrix(M).as_quat();R.world(f'hand_{s}',slerp(R.g[f'hand_{s}'],Q,k2))
        for i,f in enumerate(('index','middle','ring','pinky')):
            for n,k in((1,.7),(2,1.)):R.turn(f'{f}_0{n}_{s}',qax(hg[f,s],q['g'+s]*k*(1+.1*i)))
        fo=q['f'+s];an=J[f'foot_{s}']+np.array(fo[:3]);R.ik(f'thigh_{s}',f'calf_{s}',f'foot_{s}',an,[x*(.1+abs(fo[0])*3),-1,0]);R.world(f'foot_{s}',qe(0,0,fo[3]))
    # cloth hangs down whatever the body does
    for nm,c in chains.items():
        if nm=='front' and q['ft']:drape(c,q['ft']);continue
        k={'front':.88,'left':.55,'right':.55,'back':.7}.get(nm,.8);d=PAR[c[0]];R.world(c[0],slerp(R.g[d],np.array([0,0,0,1.]) if R.g[d][3]>=0 else np.array([0,0,0,-1.]),k))
    return {b:R.l[b].copy() for b in names},R.t.copy()
def ease(t,a,b):x=np.clip((t-a)/(b-a),0,1);return x*x*(3-2*x)
def stand(t,Tt=8.):
    b=TAU*t/Tt;return dict(px=.008*sn(b),roll=.5*sn(b),lx=1.1*sn(2*b),ly=1.2*sn(b+1),hx=1.2*sn(2*b+.6),hy=2.0*sn(b+2),gl=3*sn(b*2),gr=3*sn(b*2+2),cl=.8*sn(2*b),cr=.8*sn(2*b))
def peek(x):
    s='l' if x>0 else 'r';o='r' if x>0 else 'l'
    def f(t,Tt=6.):
        b=TAU*t/Tt;d=stand(t,Tt);ln=17+1.4*sn(b);d.update(px=x*(.085+.008*sn(b)),roll=x*5.5,ly=x*ln,lx=2+d['lx'],hy=x*(15+2.5*sn(b+1)),hx=-9+1.5*sn(2*b),hz=-x*4)
        # the hand holds the corner in front of the chest
        d['a'+s]=((x*(.10+.004*sn(b)),-.53,1.24+.005*sn(2*b)),(x*1.,.1,-.75),1.);d['g'+s]=30+3*sn(2*b);d['c'+s]=7;d['w'+s]=(-8,0);return d
    return f
def lift(t):
    k=ease(t,.3,2.3)*(1-ease(t,3.6,5.));j=np.exp(-((t-2.75)/.05)**2);d=stand(t*8/5.);d.update(hx=d['hx']*(1-k)-31*k,lx=d['lx']-7*k,hy=d['hy']*(1-k)+(9*k-14*j),cl=6*k,cr=6*k);return d
def reach_(t):
    k=ease(t,.4,2.2)*(1-ease(t,3.4,5.));d=stand(t*8/5.);d.update(ar=((-.10,-.70+.006*sn(t*9),1.20),(-.7,.1,-1.),k),lx=d['lx']+4*k,cr=5*k,hx=d['hx']-15*k,hy=d['hy']+7*k,gr=d['gr']-9*k,wr=(16*k,0));return d
PALM={}
for s_ in'lr':# the open side of the hand: where the fingers curl to
    f_=nrm(J[f'middle_01_{s_}']-J[f'hand_{s_}']);PALM[s_]=(f_,nrm(np.cross(hg['middle',s_],f_)))
def laugh(t):# back arched, face to the ceiling, elbows down, clawed hands with the palms up; shakes in bursts with a breath between them
    up=ease(t,.2,1.25)*(1-ease(t,5.0,6.2));d=stand(t*8/6.4);env=0
    for a,b,amp in((1.0,2.45,.85),(2.9,4.9,1.)):env+=amp*ease(t,a,a+.14)*(1-ease(t,b-.55,b))
    br=np.exp(-((t-2.68)/.17)**2)+.7*np.exp(-((t-.85)/.2)**2);ph=TAU*3.7*t+.8*sn(2.1*t);ha=env*(.5+.5*sn(ph))**1.35;sh=env*sn(ph*2+1)*.35;roll=env*sn(TAU*.55*t)
    d.update(prx=-5*up+2*ha,hx=d['hx']*(1-up)-78*up-6*br+15*ha,hy=d['hy']*(1-up)+8*up+7*roll+3*sh,hz=6*roll,lx=d['lx']-29*up-6*br+13*ha,ly=d['ly']+2*up+4*roll,lz=4*roll,pz=-.034*up-.030*ha*up+.012*br*up,py=-.045*up,cl=5*up+12*ha-4*br,cr=5*up+12*ha+3*sh-4*br)
    d['gl']=d['gl']*(1-up)+(34+15*ha+4*sn(t*5))*up;d['gr']=d['gr']*(1-up)+(38+15*ha+4*sn(t*4.3+2))*up;d['ft']=up
    k=ease(t,.15,1.2)*(1-ease(t,5.05,6.2))
    for s_,x in(('l',1),('r',-1)):
        lag=.05*x;d['a'+s_]=((x*(.445+.012*sn(ph*.5+x)*env),-.31-.03*ha,1.335+(.02 if x<0 else -.015)-.055*ha+.02*br),(x*.55,.40,-1.),k)
        d['p'+s_]=((x*.22-.06*x*ha,-.58,.78),(-x*.30,.30,.90),up)
        q=ease(t,.30+lag,.75+lag)*(1-ease(t,5.35+lag,5.85+lag));lf=ease(t,.30+lag,.52+lag)*(1-ease(t,.55+lag,.77+lag))+ease(t,5.33+lag,5.55+lag)*(1-ease(t,5.6+lag,5.85+lag));d['f'+s_]=(x*.062*q,(-.05 if x>0 else .0)*q,.035*lf,x*7*q)
    return d
CLIPS={'stand':(stand,8.,1),'peek_l':(peek(1),6.,1),'peek_r':(peek(-1),6.,1),'lift':(lift,5.,0),'reach':(reach_,5.,0),'laugh':(laugh,6.4,0)}
if __name__=='__main__':
    from tview import Tex,tshot,norm,cv2
    W,o4,w4=gweights();X=Tex('gho');X.a=cv2.imread('gho_col.png',-1)[:,:,3].astype(np.float32)/255;F_=[]
    for c,t in [a.split(':') for a in sys.argv[2:]]:
        nm,_,az=c.partition('@');pose(CLIPS[nm][0](float(t)));V=R.skin(P,W);M=R.mats();nn=np.zeros_like(N)
        for i,b in enumerate(names):
            w=W[:,i:i+1]
            if w.max()>0:nn+=w*(N@M[b][0].T)
        F_.append(tshot(V,U,T,norm(nn),X,float(az or 30),5,center=(0,-.12,1.02),h=2.3,W=470,H=820,cut=True))
    cv2.imwrite(sys.argv[1],np.vstack([np.hstack(F_[i:i+4]) for i in range(0,len(F_),4)]),[1,88])
