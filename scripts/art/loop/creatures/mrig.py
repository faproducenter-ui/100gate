import pickle
from body import ORDER,rotx;from skull import *;from sdf import masks;from rigm import *
G=1.13;FPS=20
D,_H=pickle.load(open('high.pkl','rb'));del _H
L=np.load('low.npz');P,U,T,N,PT_=[L[k] for k in('P','U','T','N','part')]
SKR=rotx(6);jaw_j=D['por']+D['SK']*(SKR@np.array([0,-.008,-.005]))
names=[b for b in ORDER if b!='Root'];names.insert(names.index('head')+1,'jaw')
PAR={'pelvis':None,'spine_01':'pelvis','spine_02':'spine_01','spine_03':'spine_02','neck_01':'spine_03','head':'neck_01','jaw':'head'}
for s in'lr':
    PAR.update({f'clavicle_{s}':'spine_03',f'upperarm_{s}':f'clavicle_{s}',f'lowerarm_{s}':f'upperarm_{s}',f'hand_{s}':f'lowerarm_{s}',f'thigh_{s}':'pelvis',f'calf_{s}':f'thigh_{s}',f'foot_{s}':f'calf_{s}',f'ball_{s}':f'foot_{s}'})
    for f in('thumb','index','middle','ring','pinky'):PAR.update({f'{f}_01_{s}':f'hand_{s}',f'{f}_02_{s}':f'{f}_01_{s}',f'{f}_03_{s}':f'{f}_02_{s}'})
J={b:(jaw_j if b=='jaw' else D['J'][b][0]) for b in names};TIP={b:D['J'][b][1] for b in names if b!='jaw'};ix={b:i for i,b in enumerate(names)}
def lowweights():
    import open3d as o3d
    s=o3d.t.geometry.RaycastingScene();s.add_triangles(o3d.core.Tensor(D['V'].astype(np.float32)),o3d.core.Tensor(D['T'].astype(np.uint32)));r=s.compute_closest_points(o3d.core.Tensor(P.astype(np.float32)));q=r['primitive_ids'].numpy();u=r['primitive_uvs'].numpy();w=np.stack([1-u.sum(1),u[:,0],u[:,1]],1);A=(D['W'][D['T'][q]]*w[...,None]).sum(1)
    W=np.zeros((len(P),len(names)),np.float32)
    for i,b in enumerate(ORDER):W[:,ix['pelvis' if b=='Root' else b]]+=A[:,i]
    # skull: bone is rigid, dried strands stretch between the jaws
    k=PT_==3;ps=D['ps'][D['nbody']:];S=skull();n0,n1,_=S.arrj;mt=ps['mat'];lo=ps[n0:n1];hi=np.concatenate([ps[:n0],ps[n1:]]);hi=hi[(hi['mat']==BONE)|(hi['mat']==TOOTH)];fl=ps[ps['mat']==FLESH]
    one=lambda a:(lambda z:(z.__setitem__('mat',0),z)[1])(a.copy());d=lambda a:masks(P[k],one(a),1)[:,0]
    dl,dh,df=d(lo[lo['op']==0]),d(hi[hi['op']==0]),d(fl);t=np.clip(dh/(np.maximum(dl,0)+np.maximum(dh,0)+1e-6),0,1);soft=t*t*(3-2*t);hard=(dl<dh).astype(float);isf=(df<np.minimum(dl,dh)-.0004);jw=np.where(isf,soft,hard)
    W[k]=0;W[k,ix['jaw']]=jw;W[k,ix['head']]=1-jw
    # claws belong to the last joint
    c=PT_==4;cl=D['claws'];to=D['toes'];cc=[];nm=[]
    for f,q in zip(('index','middle','ring','pinky','thumb'),cl):
        for s,g in(('l',1),('r',-1)):cc.append(np.array(q).mean(0)*[g,1,1]);nm.append(f'{f}_03_{s}')
    for q in to:
        for s,g in(('l',1),('r',-1)):cc.append(np.array(q).mean(0)*[g,1,1]);nm.append(f'ball_{s}')
    j=np.argmin(np.linalg.norm(P[c][:,None]-np.array(cc)[None],axis=2),1);W[c]=0;W[np.flatnonzero(c),[ix[nm[i]] for i in j]]=1
    # neck cords near the skull follow the head
    b=PT_<3;dz=masks(P[b],one(ps[ps['op']==0]),1)[:,0];a=np.clip(1-dz/.03,0,1)[:,None]*.85;q=W[b]*(1-a);q[:,ix['head']]+=a[:,0];W[b]=q
    o=np.argsort(-W,1)[:,:4];w4=np.take_along_axis(W,o,1);w4/=w4.sum(1,keepdims=True);Z=np.zeros_like(W);np.put_along_axis(Z,o,w4,1);return Z,o,w4
R=Rig(names,PAR,J);R.hint={'calf_l':[0,-1,0],'calf_r':[0,-1,0]}
SGN={'l':1,'r':-1};HF=np.array([0,-1.,0]);REST={b:J[b] for b in J}
hingeF={}
for s in'lr':
    h=nrm(np.cross(J[f'index_01_{s}']-J[f'hand_{s}'],J[f'pinky_01_{s}']-J[f'hand_{s}']))*SGN[s]   # back or palm of the hand
    for f in('index','middle','ring','pinky'):
        fd=nrm(J[f'{f}_02_{s}']-J[f'{f}_01_{s}']);hingeF[f,s]=nrm(np.cross(fd,h))
    fd=nrm(J[f'thumb_02_{s}']-J[f'thumb_01_{s}']);hingeF['thumb',s]=nrm(np.cross(fd,nrm(J[f'index_01_{s}']-J[f'thumb_01_{s}'])))
    # curl must bring the tips towards the palm side: test and flip
    t0=J[f'middle_03_{s}']-J[f'middle_01_{s}'];test=qrot(qax(hingeF['middle',s],20),t0)-t0;bend=TIP[f'middle_03_{s}']-J[f'middle_03_{s}'];axis=nrm(J[f'middle_01_{s}']-J[f'hand_{s}']);bend=bend-axis*(bend@axis)
    if test@bend<0:
        for f in('index','middle','ring','pinky'):hingeF[f,s]=-hingeF[f,s]
BASE=dict(px=0,py=.0,pz=-.055,prx=9,pry=0,prz=0,l1=7,l2=9,l3=13,tw=0,sd=0,nk=-6,hx=4,hy=0,hz=0,jaw=0,
 cl=(4,-10),cr=(2,-13),ul=(.30,-.10,-1),ur=(.34,-.16,-1),fl=(.02,-.62,-1),fr=(-.02,-.50,-1),wl=(6,10),wr=(2,4),gl=(20,26,22,.5),gr=(26,30,24,.6),
 al=(.0,-.07,0,0,8),ar=(.0,.10,0,0,-14))
def pose(p):
    q={**BASE,**p};R.l={b:np.array([0,0,0,1.]) for b in names};R.t=np.array([q['px'],q['py'],q['pz']]);R.fk()
    R.turn('pelvis',qe(q['prx'],q['pry'],q['prz']))
    for b,k,t in(('spine_01','l1',.25),('spine_02','l2',.35),('spine_03','l3',.40)):R.turn(b,qe(q[k],q['sd']*t,q['tw']*t))
    lean=q['prx']+q['l1']+q['l2']+q['l3'];R.world('neck_01',qe(lean*.55+q['nk'],q['hy']*.3,q['hz']*.35+q['tw']*.3));R.world('head',qe(q['hx'],q['hy'],q['hz']));R.turn('jaw',qe(q['jaw'],0,0))
    for s in'lr':
        x=SGN[s];c=q['c'+s];R.turn(f'clavicle_{s}',qe(0,-x*c[0],x*c[1]));u=np.array(q['u'+s],float)*[x,1,1];f=np.array(q['f'+s],float)*[x,1,1]
        R.aim(f'upperarm_{s}',f'lowerarm_{s}',u);R.aim(f'lowerarm_{s}',f'hand_{s}',f,x*-22);w=q['w'+s];hn=hingeF['middle',s];R.turn(f'hand_{s}',qmul(qax(hn,w[0]),qax(np.cross(hn,nrm(J[f'middle_01_{s}']-J[f'hand_{s}'])),w[1])))
        g=q['g'+s]
        for i,fn in enumerate(('index','middle','ring','pinky')):
            k=1+.12*i
            for n,a in((1,g[0]),(2,g[1]),(3,g[2])):R.turn(f'{fn}_0{n}_{s}',qax(hingeF[fn,s],a*k))
        for n,a in((1,6),(2,14),(3,16)):R.turn(f'thumb_0{n}_{s}',qax(hingeF['thumb',s],a*g[3]*2))
        # foot: forward offset, height, toe-off pitch, heel pitch, turn out
        a=q['a'+s];an=J[f'foot_{s}'];ba=J[f'ball_{s}'];yaw=qe(0,0,a[4]*1.);tgt=an+np.array([a[0]*x,-a[1],a[2]]);pit=a[3]
        if pit>0:Q=qmul(yaw,qax([1,0,0],pit));tgt=tgt+qrot(yaw,(ba-an))-qrot(Q,(ba-an))
        else:Q=qmul(yaw,qax([1,0,0],pit));hl=np.array([0,.045,-an[2]]);tgt=tgt+qrot(yaw,hl)-qrot(Q,hl)
        R.ik(f'thigh_{s}',f'calf_{s}',f'foot_{s}',tgt,qrot(qe(0,0,a[4]*1.2),[x*.10,-1,0]));R.world(f'foot_{s}',Q);R.world(f'ball_{s}',yaw if pit>0 else Q)
    return {b:R.l[b].copy() for b in names},R.t.copy()
def mixp(a,b,t):
    o={}
    for k in set(a)|set(b):
        x=np.asarray(a.get(k,BASE[k]),float);y=np.asarray(b.get(k,BASE[k]),float);v=x+(y-x)*t;o[k]=v if v.ndim else float(v)
    return o
def keyed(ks,t):# (time, pose, ease)
    if t<=ks[0][0]:return dict(ks[0][1])
    for (a,p,*_),(b,q,*e) in zip(ks,ks[1:]):
        if t<=b:
            u=(t-a)/(b-a);m=e[0] if e else's';u=u*u*(3-2*u) if m=='s' else u*u if m=='in' else 1-(1-u)**2.6 if m=='out' else u;return mixp(p,q,u)
    return dict(ks[-1][1])
def add(p,**k):
    o=dict(p)
    for a,v in k.items():
        b=np.asarray(o.get(a,BASE[a]),float)+np.asarray(v,float);o[a]=b if b.ndim else float(b)
    return o
sn=np.sin;TAU=2*np.pi
def pulse(t,c,w):return np.exp(-((t-c)/w)**2)
def idle(t,Tt=6.):
    b=TAU*t/Tt;br=sn(b*2);tic=pulse(t,2.15,.05)-pulse(t,2.32,.07)*.7+pulse(t,4.55,.045)*.8;slow=sn(b)
    p=add({},px=.012*slow,pry=1.2*slow,l3=1.6*br,l2=.8*br,pz=.004*br,hz=9*sn(b+.6)+16*tic,hy=6*sn(b*1+2)+20*tic,hx=2.5*br-5*tic,jaw=3+2.5*br+9*pulse(t,2.25,.12),cl=(2*br,0),cr=(2*br,0),tw=2*sn(b+1))
    r=lambda k:7*sn(b*3+k);return add(p,gl=(r(0),r(.7),r(1.2),0),gr=(r(2),r(2.9),r(3.4)+14*pulse(t,4.6,.1),0),ul=(.02*br,.02*slow,0),fl=(.02*slow,-.03*br,0),ur=(-.02*slow,0,0),fr=(0,.04*slow,0))
def footpath(ph,trav,st,lift,toe,heel):
    """one foot over the cycle: forward offset, height, pitch"""
    ph%=1
    if ph<st:
        u=ph/st;x=trav*(.5-u);pit=-heel*(1-np.clip(u/.16,0,1))**1.5;k=np.clip((u-.62)/.38,0,1);pit+=toe*k**1.7;return x,0.,pit
    u=(ph-st)/(1-st);e=u*u*(3-2*u);x=trav*(-.5+e);z=lift*np.sin(np.pi*u)**1.1*(1-.25*u);pit=toe*(1-np.clip(u/.45,0,1))**1.5-heel*np.clip((u-.55)/.45,0,1)**1.4;return x,z,pit
WALK=dict(T=1.5,v=1.05);RUN=dict(T=.66,v=3.9)
def walk(t):
    T_=WALK['T'];ph=t/T_;v=WALK['v']/G;st=.64;tr=v*T_*st;L_=footpath(ph,tr,st,.10,38,14);R_=footpath(ph+.5+.03,tr,st,.045,44,4);c=TAU*ph
    dz=-.075+.020*np.cos(2*c+.5);p=add({},pz=dz+.055,py=.02,px=.030*np.cos(c-.62)*1.0,pry=-3.4*np.cos(c-.5),prz=-7*np.cos(c),tw=13*np.cos(c),sd=5*np.cos(c-.5),prx=3+2*sn(2*c),l3=3+2.5*np.cos(2*c+1),hy=5*sn(c)+3,hx=1+2*np.cos(2*c),hz=2*sn(c),jaw=4+3*sn(2*c),
      ul=(0,.34*np.cos(c+.35)-.02,0),ur=(.05,-.26*np.cos(c+.35)-.1,0),fl=(0,.40*np.cos(c+.05),0),fr=(.02,-.30*np.cos(c+.1)-.16,0),cl=(0,8*np.cos(c)),cr=(4,-8*np.cos(c)),wl=(6*np.cos(c-.6),0),wr=(-6*np.cos(c-.6),0))
    p['al']=(-.015,L_[0],L_[1],L_[2],6);p['ar']=(-.01,R_[0],R_[1],R_[2],-16);return p
def run(t):
    T_=RUN['T'];ph=t/T_;v=RUN['v']/G;st=.34;tr=v*T_*st;L_=footpath(ph,tr,st,.30,52,6);R_=footpath(ph+.5,tr,st,.26,52,6);c=TAU*ph
    p=add({},pz=-.115+.045*np.cos(2*c-1.9)+.055,py=-.03,px=.022*np.cos(c-.4),pry=-5*np.cos(c-.4),prz=-12*np.cos(c),tw=24*np.cos(c),sd=6*np.cos(c),prx=13,l1=4,l2=3,l3=-2+3*np.cos(2*c),hx=5+3*np.cos(2*c+.6),hy=5*sn(c),jaw=17+5*np.cos(2*c),
      cl=(8,-10+10*np.cos(c)),cr=(8,-10-10*np.cos(c)))
    a=np.cos(c+.25);p['ul']=(.36,-.62+.70*a,-.62);p['ur']=(.36,-.62-.70*a,-.62);b=np.cos(c-.25);p['fl']=(-.02,-1.0+.35*b,-.42+.50*b);p['fr']=(-.02,-1.0-.35*b,-.42-.50*b);p['wl']=(-14+10*b,0);p['wr']=(-14-10*b,0);p['gl']=p['gr']=(18,34,30,.7)
    p['al']=(-.045,L_[0]-.02,L_[1],L_[2],3);p['ar']=(-.045,R_[0]-.02,R_[1],R_[2],-5);return p
def alert(t):# freezes, then the head comes round before the body does
    a=idle(0);b=add({},pz=.02,l3=-5,hx=-3,hz=34,hy=-14,jaw=1,ul=(.03,-.05,0),gl=(-8,-6,-8,0),gr=(-10,-10,-10,0),cl=(4,0),cr=(4,0));c=add(b,hz=-60,hy=26,tw=-8,prz=-4);d=add({},pz=.035,l3=-8,l2=-3,hx=-6,hy=17,hz=0,jaw=12,cl=(7,4),cr=(7,4),ul=(.08,-.05,0),ur=(.08,-.05,0),gl=(-12,-4,4,0),gr=(-12,-4,4,0))
    p=keyed([(0,a),(.22,b,'out'),(.95,b),(1.12,c,'out'),(1.75,c),(1.98,d,'out'),(2.6,d)],t);return add(p,hy=.8*sn(t*31)*(t>2),jaw=1.4*sn(t*37)*(t>2))
def scream(t):
    a=add({},hy=17,hx=-6,l3=-8,pz=.035,jaw=12,cl=(7,4),cr=(7,4));b=add({},pz=-.11,prx=10,l1=5,l2=6,l3=8,hx=34,jaw=2,ul=(.02,-.45,.1),ur=(.02,-.45,.1),fl=(-.25,-.9,.8),fr=(-.25,-.9,.8),gl=(20,20,18,0),gr=(20,20,18,0))
    c=add({},pz=.01,py=-.05,prx=-3,l1=-4,l2=-7,l3=-16,nk=8,hx=-10,jaw=37,cl=(10,14),cr=(10,14),ul=(.95,.32,.12),ur=(.95,.30,.18),fl=(.62,-.35,.30),fr=(.62,-.45,.22),wl=(-28,0),wr=(-28,0),gl=(-14,16,26,0),gr=(-14,16,26,0),al=(.02,.06,0,0,6),ar=(.02,.02,0,0,-4));d=add({},pz=-.03,prx=4,jaw=14,hx=-4,ul=(.05,-.2,.0),ur=(.05,-.2,.0),fl=(0,-.3,.2),fr=(0,-.3,.2),l3=3)
    p=keyed([(0,a),(.42,b),(.62,c,'out'),(1.95,add(c,hz=6,hx=-4)),(2.5,d)],t);k=np.clip((t-.6)/.1,0,1)*np.clip((2.0-t)/.2,0,1);return add(p,hz=k*(4*sn(t*53)+3*sn(t*31)),hy=k*4*sn(t*41+1),jaw=k*3*sn(t*67),l3=k*1.6*sn(t*47),gl=(k*4*sn(t*60),0,0,0),gr=(k*4*sn(t*57),0,0,0))
def attack(t):
    a=add(run(0),pz=.05);a['al']=(-.02,.16,0,0,5);a['ar']=(-.02,-.22,0,12,-8);b=add({},pz=-.05,py=.05,prx=-2,l1=-3,l2=-5,l3=-10,hx=-8,jaw=22,tw=-6,cl=(12,14),cr=(12,14),ul=(.75,.35,.62),ur=(.75,.30,.72),fl=(.35,-.55,1.45),fr=(.35,-.5,1.55),wl=(-26,0),wr=(-26,0),gl=(-14,14,20,0),gr=(-14,14,20,0),al=(0,.2,0,0,6),ar=(0,-.24,0,22,-8))
    c=add({},pz=-.11,py=-.16,prx=16,l1=6,l2=5,l3=2,hx=2,jaw=33,cl=(6,-16),cr=(6,-16),ul=(-.10,-1.0,.95),ur=(-.10,-1.0,1.0),fl=(-.14,-.75,1.12),fr=(-.14,-.85,1.12),wl=(6,0),wr=(6,0),gl=(6,4,4,.2),gr=(4,4,4,.2),al=(0,.30,0,0,5),ar=(0,-.36,0,30,-8));d=add(c,ul=(-.05,.35,-.15),ur=(-.05,.35,-.15),fl=(-.30,.05,.1),fr=(-.30,.05,.1),gl=(36,38,30,.4),gr=(36,38,30,.4),pz=.02,py=.06,jaw=-22,hx=8,l3=6);e=add({},pz=-.02,l3=2,jaw=6)
    p=keyed([(0,a),(.34,b),(.56,c,'in'),(.66,add(c,py=-.02)),(.86,d,'out'),(1.05,add(d,jaw=8)),(1.5,e)],t);return add(p,hz=5*pulse(t,.9,.05)-6*pulse(t,1.0,.05))
def weak(t,Tt=3.):# light hurts it: folds up and hides the face
    b=TAU*t/Tt;p=dict(add({},pz=-.30,py=.10,prx=14,l1=10,l2=12,l3=12,hx=44,hy=14,jaw=9,tw=9,cl=(12,-14),cr=(12,-14)));p['ul']=(.10,-1,-.42);p['ur']=(.16,-1,-.15);p['fl']=(-.42,-.62,1.05);p['fr']=(-.55,-.42,1.0);p['wl']=(26,0);p['wr']=(30,0);p['gl']=(8,12,14,.3);p['gr']=(4,10,12,.3);p['al']=(.01,.14,0,0,8);p['ar']=(.02,-.20,0,26,-16)
    s=.5*sn(b*9)+.5*sn(b*13+1);return add(p,l3=2.4*sn(b*2)+s,hy=2*s,hz=3*s,pz=.006*sn(b*2),jaw=3*s)
CLIPS={'idle':(idle,6.,1),'walk':(walk,WALK['T'],1),'run':(run,RUN['T'],1),'alert':(alert,2.6,0),'scream':(scream,2.5,0),'attack':(attack,1.5,0),'weak':(weak,3.,1)}
if __name__=='__main__':
    import sys;from tview import *
    W,o4,w4=lowweights();print('bones',len(names),'influences',(w4>0).sum(1).max());X=Tex('mon');X.c=X.c;F_=[]
    for c,t in [a.split(':') for a in sys.argv[2:]]:
        nm,_,az=c.partition('@');pose(CLIPS[nm][0](float(t)));V=R.skin(P,W);n_=vnormals(V,T);q=0
        # keep split edges smooth
        M=R.mats();nn=np.zeros_like(N)
        for i,b in enumerate(names):
            w=W[:,i:i+1]
            if w.max()>0:nn+=w*(N@M[b][0].T)
        F_.append(tshot(V,U,T,norm(nn),X,float(az or 35),6,center=(0,-.12,.90),h=2.05,W=470,H=820))
    cv2.imwrite(sys.argv[1],np.vstack([np.hstack(F_[i:i+4]) for i in range(0,len(F_),4)]),[1,88])
