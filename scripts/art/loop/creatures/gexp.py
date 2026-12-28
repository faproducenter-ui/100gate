import sys;from grig import *;import glb;from glb import GLB,yup,yq,simplify;import cv2
W,o4,w4=gweights();g=GLB();S=int(sys.argv[2]) if len(sys.argv)>2 else 2048
rd=lambda n,f=1:(lambda i:i if i.shape[0]==S else cv2.resize(i,(S,S),interpolation=cv2.INTER_AREA))(cv2.imread(n,f))
c=g.tex(rd('gho_col.png',-1),86);n=g.tex(rd('gho_nrm.png'),84);o=g.tex(cv2.resize(rd('gho_orm.png'),(S//2,S//2),interpolation=cv2.INTER_AREA),82);mat=g.material('shroud',c,n,o,alphaMode='MASK',alphaCutoff=.5,doubleSided=True)
PG=yup(P)*GS;NG=yup(N);M1=g.mesh('body',PG,NG,U,T,mat,o4,w4);u,tf=simplify(PG,U,NG,T,5000,.05);M2=g.mesh('body_far',PG[u],NG[u],U[u],tf,mat,o4[u],w4[u])
ids,jj=g.skeleton(names,PAR,J,GS);k=[g.node(name='body',mesh=M1,skin=0),g.node(name='body_far',mesh=M2,skin=0)];r=g.node(name='Standing',children=[ids['pelvis']]+k);g.j['scenes'][0]['nodes']=[r]
for nm,(fn,L_,loop) in CLIPS.items():
    K=int(round(L_*(30 if nm=='laugh' else 20 if nm in('lift','reach') else 10)));ts=np.linspace(0,L_,K+1);rot={b:[] for b in names};pos=[]
    for t in ts:
        l,tr=pose(fn(0. if loop and t==L_ else t));pos.append(yup(J['pelvis']+tr)*GS)
        for b in names:rot[b].append(yq(l[b]))
    if nm=='laugh':# cloth has no steps: even its turns out over a few frames
        w_=np.exp(-(np.arange(-4,5)/2.2)**2);w_/=w_.sum()
        for b in chains['front']:
            q=np.array(rot[b])
            for i in range(1,len(q)):
                if q[i]@q[i-1]<0:q[i]*=-1
            pd=np.pad(q,((4,4),(0,0)),'edge');q=np.stack([np.convolve(pd[:,k],w_,'valid') for k in range(4)],1);rot[b]=list(q/np.linalg.norm(q,axis=1,keepdims=True))
    g.anim(nm,ts,rot,{'pelvis':pos},ids,dict(loop=bool(loop)))
print('bytes',g.save(sys.argv[1]),'tris',len(T),len(tf),'bones',len(names),'height',round(float(PG[:,1].max()),2))
