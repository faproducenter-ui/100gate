import numpy as np
from sdf import *
# materials: 0 skin, 1 bone, 2 flesh, 3 tooth, 4 socket/dark, 5 claw, 6 eye
SKIN,BONE,FLESH,TOOTH,DARK,CLAW,EYE=range(7)
mm=.001
def P(*a):return np.array(a,float)*mm
def arc(n=200,w=30.,depth=50.,front=-97.):# dental arch: half curve from the middle to the last molar, by length
    t=np.linspace(0,1,n);x=w*np.sin(t*np.pi/2)**.86;y=front+depth*(1-np.cos(t*np.pi/2))**1.06;q=np.stack([x,y],1);s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))];return q,s
def teeth(S,upper,jaw=None,seed=3):
    rng=np.random.default_rng(seed);W=[8.8,7.,8.,7.2,7.,10.2,9.6] if upper else [5.8,6.4,7.4,7.2,7.3,10.8,10.4]
    Hh=[16,14.4,18.5,13.4,12.4,10.5,9.5] if upper else [13.4,14,16.4,13,12,10.4,9.6];D=[6.6,6.2,7.6,8.6,8.8,10.8,10.6]
    q,s=arc(front=-97. if upper else -94.5,w=30 if upper else 28.5,depth=50 if upper else 48)
    for sg in(1,-1):
        l=0.
        for i,w in enumerate(W):
            c=l+w/2;l+=w+.35
            x=np.interp(c,s,q[:,0]);y=np.interp(c,s,q[:,1]);a=np.array([np.interp(c+2,s,q[:,0]),np.interp(c+2,s,q[:,1])])-np.array([np.interp(c-2,s,q[:,0]),np.interp(c-2,s,q[:,1])]) if c>2 else np.array([1,.12])
            a=a/np.linalg.norm(a);h=Hh[i]*(1+rng.uniform(-.1,.12));jit=rng.uniform(-1,1,4)
            if (upper and sg<0 and i==3) or (not upper and sg>0 and i==1):continue      # lost teeth
            if upper and sg>0 and i==1:h*=.62                                            # broken one
            X=np.array([a[0]*sg,a[1],jit[0]*.05]);up=np.array([0,-.0,1.])+np.array([jit[1]*.06,jit[2]*.05+(.10 if upper else -.06),0]);z0=-39.5 if upper else -63
            zc=z0-h/2+1 if upper else z0+h/2-1;f=jaw or (lambda p:p)
            ctr=np.array([x*sg,y+jit[3]*.5,zc]);root=ctr+np.array([0,1.2 if i<3 else 0,(h/2+6)*(1 if upper else -1)])
            c2=f(ctr);r2=f(root);u2=f(ctr+up)-c2;x2=f(ctr+X)-c2
            pointed=i==2
            S.ell(c2*mm,np.array([w*.55,D[i]*.5,h*.62])*mm,k=.0005,m=0,mat=TOOTH,z=u2,x=x2)
            if not pointed:S.box((c2-u2*(h*.06)*(1 if upper else -1))*mm,np.array([w*.47,D[i]*(.30 if i<3 else .44),h*.45])*mm,1.5*mm,k=.0025,m=0,mat=TOOTH,z=u2,x=x2)
            S.cap(r2*mm,c2*mm,3*mm if i<3 else 3.4*mm,1.9*mm,k=.0035,m=0,mat=BONE)
def skull(open_deg=7.):
    S=Shape();S.mat=BONE
    # brain case
    S.ell(P(0,8,50),P(69,86,64),k=.02,m=0);S.ell(P(0,-38,55),P(55,55,50),k=.03,m=0);S.ell(P(0,48,30),P(52,46,42),k=.03,m=0);S.ell(P(37,12,58),P(33,40,34),k=.03)
    S.ell(P(24,-72,62),P(17,16,15),k=.022)                     # frontal bosses
    S.ell(P(0,10,2),P(48,58,26),k=.02,m=0)                      # base
    S.ell(P(55,18,-14),P(9,12,19),k=.012)                       # mastoid
    S.cap(P(0,84,16),P(24,74,10),5*mm,3*mm,k=.016)              # nuchal line
    # temples are hollow
    S.ell(P(74,-42,28),P(19,34,40),k=.022,op=1);S.ell(P(66,-54,6),P(13,20,22),k=.014,op=1)
    S.chain([P(47,-72,36),P(55,-52,62),P(60,-20,78),P(62,14,74)],np.array([3.2,2.6,2,1.4])*mm,k=.014)   # temporal line
    # brows, set low over the inner corners
    S.chain([P(8,-96,30),P(20,-98,34.5),P(34,-93,39),P(46,-81,36),P(51,-73,27)],np.array([5.4,7,6.8,6.2,5.2])*mm,k=.013)
    S.ell(P(0,-94,34),P(11,8,9),k=.012,m=0)
    S.chain([P(51,-73,27),P(51.5,-69,14),P(49,-70,2)],np.array([5.2,4.6,5])*mm,k=.009)                    # outer rim
    S.chain([P(49,-70,2),P(39,-80,-6),P(27,-87,-5),P(17,-89,2)],np.array([6,5.4,4.6,4.2])*mm,k=.010)       # lower rim
    S.chain([P(17,-89,2),P(14,-89,14),P(12,-91,27)],np.array([4.2,3.8,4.6])*mm,k=.009)                     # inner rim
    # upper jaw and cheek bones
    S.ell(P(0,-62,-16),P(31,30,24),k=.016,m=0);S.ell(P(22,-76,-16),P(13,14,18),k=.014)
    S.ell(P(47,-70,-11),P(13,12,12),k=.012);S.chain([P(46,-72,-14),P(56,-58,-12),P(64,-40,-8),P(67,-22,-4),P(63,-8,-2)],np.array([8,6.2,4.6,4.2,5])*mm,k=.007)
    S.ell(P(33,-80,-17),P(9,8,9),k=.010,op=1)                   # canine fossa
    q,s=arc(front=-93.,w=28.,depth=50.);
    for z,r in((-27,6),(-33.5,4.6)):S.chain([P(a,b,z) for a,b in q[::25]],r*mm,k=.010,sub=1)
    # sockets
    S.ell(P(32,-84,16),P(18.6,26,16.4),k=.007,op=1,mat=DARK,z=(.12,.1,1),x=(1,.22,0));S.ell(P(26,-58,15),P(13,28,12),k=.012,op=1,mat=DARK,x=(1,.4,0))
    # nose: bones, pear-shaped hole, bony septum
    S.ell(P(0,-97,-4),P(7.4,18,14),k=.004,op=1,m=0,mat=DARK);S.ell(P(6.6,-94,-15),P(7.4,18,10),k=.005,op=1,mat=DARK)
    S.chain([P(3.2,-92,28),P(3.8,-97,19),P(4.4,-101,11.5)],np.array([4.4,3.6,2.2])*mm,k=.005)
    S.tri(P(0,-93,6),P(0,-92,-24),P(0,-70,-10),.8*mm,k=.002,m=0);S.cap(P(0,-93,-27),P(0,-99,-27),2.6*mm,1.2*mm,k=.005,m=0)
    S.ell(P(24,-86,-6),P(3,4,3),k=.003,op=1,mat=DARK)          # infraorbital hole
    teeth(S,True)
    # lower jaw, turned about the joint
    a=np.radians(open_deg);piv=np.array([0,-8.,-5.]);ca,sa=np.cos(a),np.sin(a)
    def J(p):
        d=np.asarray(p,float)-piv;return piv+np.array([d[0],ca*d[1]-sa*d[2]*(1),sa*d[1]*(1)+ca*d[2]])
    def j(*p):return J(p)*mm
    # chin side goes down when it opens
    n0=len(S.p);S.mat=BONE
    S.chain([j(0,-90,-86),j(13,-88.5,-87),j(28,-74,-83),j(41,-48,-74),j(48,-24,-62)],np.array([6.6,6.4,6,5.6,6])*mm,k=.008)
    q,s=arc(front=-91.,w=27.,depth=49.);S.chain([J((a_,b_,-70.5))*mm for a_,b_ in q[::25]],4.4*mm,k=.010);S.chain([J((a_*1.02,b_+1.5,-78))*mm for a_,b_ in q[::25]],4.4*mm,k=.012)
    S.ell(j(0,-94,-88),P(10,6,7),k=.010,m=0);S.ell(j(11,-90,-91),P(6,6,5),k=.010)
    S.tri(j(47,-20,-62),j(45,-40,-68),j(50,-8,-10),4.4*mm,k=.008);S.tri(j(45,-40,-68),j(47,-33,-8),j(50,-8,-10),3.6*mm,k=.008)
    S.chain([j(48,-14,-60),j(51,-8,-34),j(51,-7,-8)],np.array([6.2,5,5.4])*mm,k=.007);S.cap(j(47,-36,-30),j(47,-31,-4),4.2*mm,3*mm,k=.007)
    teeth(S,False,J)
    n1=len(S.p)
    # dried flesh: chewing muscle in strands, temple muscle, torn cheek
    S.mat=FLESH;rng=np.random.default_rng(5)
    for i in range(7):
        t=i/6;A=P(44+18*t,-70+38*t+rng.uniform(-1,1),-16+3*t);B=j(47+1.5*np.sin(t*3),-50+34*t,-72+13*t);M=(A+B)/2+np.array([.0045-.002*t,0,0]);r=(3.1-.9*abs(t-.5))*mm
        if i==1:continue
        u=np.linspace(0,1,7)[:,None];S.chain((1-u)**2*A+2*u*(1-u)*(M*1.0+(M-(A+B)/2))+u*u*B,r*(.62+.55*np.abs(np.linspace(-1,1,7))**2),k=.0022)
    for i in range(6):
        t=i/5;S.cap(P(58+5*t,-62+58*t,38+26*np.sin(t*2.6)),j(47.5,-32,-8),2.2*mm,3*mm,k=.007)
    for i,(z0,y0,z1,y1) in enumerate(((-24,-78,-66,-66),(-26,-72,-70,-58),(-22,-84,-60,-74))):
        S.chain([P(33-4*(i==2),y0,z0),(P(33,y0,z0)+j(33,y1,z1))/2+np.array([-.001,.002,0]),j(33-3*(i==2),y1,z1)],np.array([2.8,1.3,2.6])*mm,k=.004)
    S.ell(P(27.5,-62,14),P(8.6,8.6,8.6),k=.006,mat=EYE)        # what is left of the eyes, far back
    S.arrj=(n0,n1,J);return S
if __name__=='__main__':
    from view import *;import sys
    S=skull();ps=S.arr();F=Field();V,T=F.mesh(ps,P(-95,-125,-130),P(95,105,130),.0012);print(len(ps),len(V),len(T))
    M=masks(V,ps,7);C=np.array([[.62,.55,.45],[.66,.60,.48],[.34,.10,.07],[.74,.66,.46],[.10,.05,.04],[.2,.17,.13],[.35,.32,.25]]);w=np.exp(-np.maximum(M,0)/.0012);w/=w.sum(1,keepdims=True)
    col=(w@C)
    sheet([shot(V,T,a,e,h=.30,W=560,H=640,ao=16,col=col) for a,e in((0,0),(38,4),(90,0))],'sk.jpg',90)
