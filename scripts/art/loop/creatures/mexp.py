import sys;from mrig import *;from glb import *;from view import vnormals
W,o4,w4=lowweights();ROOT=['pelvis'];g=GLB();S=int(sys.argv[2]) if len(sys.argv)>2 else 2048
def rd(n):i=cv2.imread(n);return i if i.shape[0]==S else cv2.resize(i,(S,S),interpolation=cv2.INTER_AREA)
c=g.tex(rd('mon_col.png'),86);n=g.tex(rd('mon_nrm.png'),84);o=g.tex(cv2.resize(rd('mon_orm.png'),(S//2,S//2),interpolation=cv2.INTER_AREA),84);mat=g.material('gaunt',c,n,o)
PG=yup(P)*G;NG=yup(N);M1=g.mesh('body',PG,NG,U,T,mat,o4,w4);u,tf=simplify(PG,U,NG,T,5000,.05);M2=g.mesh('body_far',PG[u],NG[u],U[u],tf,mat,o4[u],w4[u])
ids,jj=g.skeleton(names,PAR,J,G);k=[g.node(name='body',mesh=M1,skin=0),g.node(name='body_far',mesh=M2,skin=0)];r=g.node(name='Gaunt',children=[ids['pelvis']]+k);g.j['scenes'][0]['nodes']=[r]
slide_=[]
for nm,(fn,L_,loop) in CLIPS.items():
    fps=30 if nm in('run','attack','scream') else 24 if nm=='walk' else 15;K=int(round(L_*fps));ts=np.linspace(0,L_,K+1);rot={b:[] for b in names};pos=[];an={'l':[],'r':[]}
    for t in ts:
        l,tr=pose(fn(t if not(loop and t==L_) else 0.));pos.append(yup(J['pelvis']+tr)*G)
        for b in names:rot[b].append(yq(l[b]))
        for s in'lr':an[s].append((R.w[f'ball_{s}']*G).copy())
    ex=dict(loop=bool(loop))
    if nm in('walk','run'):
        v=dict(walk=WALK,run=RUN)[nm]['v'];ex['speed']=v
        for s in'lr':
            a=np.array(an[s]);dz=a[:,2]-a[:,2].min();gr=dz<.012;vy=np.gradient(a[:,1],ts);q=gr[1:-1];slide_.append((nm,s,round(float(np.abs(vy[1:-1][q]-v).mean()),3),round(float(q.mean()),2)))
    g.anim(nm,ts,rot,{'pelvis':pos},ids,ex)
print('foot speed error m/s (planted)',slide_);print('bytes',g.save(sys.argv[1]),'tris',len(T),len(tf),'height',round(float(PG[:,1].max()),2))
