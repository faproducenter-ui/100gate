"""small rig maths: joints are plain points, every turn is given about the model's own axes (Blender axes: Z up, face to -Y)"""
import numpy as np
def nrm(a):a=np.asarray(a,float);return a/max(np.linalg.norm(a),1e-12)
def qmul(a,b):
    x1,y1,z1,w1=a;x2,y2,z2,w2=b;return np.array([w1*x2+x1*w2+y1*z2-z1*y2,w1*y2-x1*z2+y1*w2+z1*x2,w1*z2+x1*y2-y1*x2+z1*w2,w1*w2-x1*x2-y1*y2-z1*z2])
def qinv(q):return np.array([-q[0],-q[1],-q[2],q[3]])
def qax(ax,deg):a=np.radians(deg)/2;return np.r_[nrm(ax)*np.sin(a),np.cos(a)]
def qe(rx=0,ry=0,rz=0):return qmul(qax([0,0,1],rz),qmul(qax([0,1,0],ry),qax([1,0,0],rx)))
def qrot(q,v):v=np.asarray(v,float);u=q[:3];t=2*np.cross(u,v);return v+q[3]*t+np.cross(u,t)
def qarc(a,b):
    a=nrm(a);b=nrm(b);d=a@b
    if d<-.9999:return qax(np.cross(a,[1,0,0]) if abs(a[0])<.9 else np.cross(a,[0,1,0]),180)
    c=np.cross(a,b);return nrm(np.r_[c,1+d])
def qmat(q):x,y,z,w=q;return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def slerp(a,b,t):
    d=a@b
    if d<0:b=-b;d=-d
    if d>.9995:return nrm(a+(b-a)*t)
    h=np.arccos(np.clip(d,-1,1));return (np.sin((1-t)*h)*a+np.sin(t*h)*b)/np.sin(h)
class Rig:
    def __init__(s,names,parent,joint):
        s.n=names;s.p=parent;s.j={k:np.asarray(v,float) for k,v in joint.items()};s.reset()
    def reset(s):s.l={b:np.array([0,0,0,1.]) for b in s.n};s.t=np.zeros(3);s.fk()
    def fk(s):
        s.g={};s.w={}
        for b in s.n:
            p=s.p.get(b)
            if p is None:s.g[b]=s.l[b];s.w[b]=s.j[b]+s.t
            else:s.g[b]=qmul(s.g[p],s.l[b]);s.w[b]=s.w[p]+qrot(s.g[p],s.j[b]-s.j[p])
    def up(s,b):p=s.p.get(b);return s.g[p] if p else np.array([0,0,0,1.])
    def turn(s,b,q):s.l[b]=q;s.fk()                         # relative to the parent
    def world(s,b,q):s.l[b]=qmul(qinv(s.up(b)),q);s.fk()      # orientation in the model's axes
    def aim(s,b,child,d,roll=0):                              # bone b looks along d
        a=nrm(s.j[child]-s.j[b]);d=nrm(d);p=s.up(b);cur=qrot(p,a);q=qmul(qarc(cur,d),p);q=qmul(qax(d,roll),q);s.world(b,q)
    def ik(s,a,b,c,target,pole):                              # two bones reach a point, the middle joint looks to the pole
        A=s.w[a];l1=np.linalg.norm(s.j[b]-s.j[a]);l2=np.linalg.norm(s.j[c]-s.j[b]);d=np.asarray(target,float)-A;L=np.clip(np.linalg.norm(d),abs(l1-l2)+.01,(l1+l2)*.9985);u=nrm(d)
        ca=(l1*l1+L*L-l2*l2)/(2*l1*L);sa=np.sqrt(max(0,1-ca*ca));pl=np.asarray(pole,float);pl=nrm(pl-u*(pl@u));K=A+(u*ca+pl*sa)*l1;T=A+u*L
        # full frame: the hinge stays a hinge
        ra=nrm(s.j[b]-s.j[a]);rb=nrm(s.j[c]-s.j[b]);hr=np.cross(ra,rb)
        if np.linalg.norm(hr)<.05:hr=np.cross(s.hint.get(b,[0,-1,0]) if hasattr(s,'hint') else [0,-1,0],ra)
        hr=nrm(hr-ra*(hr@ra));da=nrm(K-A);db=nrm(T-K);hw=nrm(np.cross(da,pl)) if sa>1e-4 else nrm(np.cross(da,pl))
        def fr(x,h):h=nrm(h-x*(h@x));return np.stack([x,h,np.cross(x,h)],1)
        def q3(R):
            w=np.sqrt(max(0,1+R[0,0]+R[1,1]+R[2,2]))/2
            if w>1e-3:return nrm(np.array([(R[2,1]-R[1,2])/(4*w),(R[0,2]-R[2,0])/(4*w),(R[1,0]-R[0,1])/(4*w),w]))
            from scipy.spatial.transform import Rotation;return Rotation.from_matrix(R).as_quat()
        sg=np.sign(np.cross(da,db)@hw) or 1
        if sg<0:hw=-hw
        s.world(a,q3(fr(da,hw)@fr(ra,hr).T));s.world(b,q3(fr(db,hw)@fr(rb,hr).T))
    def mats(s):return {b:(qmat(s.g[b]),s.w[b]-qmat(s.g[b])@s.j[b]) for b in s.n}
    def skin(s,V,W):
        o=np.zeros_like(V,dtype=float);M=s.mats()
        for i,b in enumerate(s.n):
            w=W[:,i:i+1]
            if w.max()>0:R,t=M[b];o+=w*(V@R.T+t)
        return o
