# ---- trousers: wide legs, torn below the knee
S=Shape()
for s,x in(('l',1),('r',-1)):
    a,b,c=J[f'thigh_{s}'],J[f'calf_{s}'],J[f'foot_{s}'];S.chain([a+[0,.01,-.06],b+[0,.01,0],c+[0,.012,.05]],[.098,.112,.136],k=.03,m=0)
V,T_=F_n.mesh(S.arr(),P.min(0)-.08,P.max(0)+.05,.012,disp=lambda X:np.full(len(X),-.012,np.float32));V,F=remesh(V,T_,15000);an=np.arctan2(V[:,1],V[:,0]-np.sign(V[:,0])*.11)
V,F,_=cut(V,F,(V[:,2]<pz+.045)&(V[:,2]>edge(an+np.sign(V[:,0]),.20,.03)));V,F=one(V,F);top=np.clip((V[:,2]-(pz+.02))/.02,0,1)
V2=sim(V,F,75,shrink=-.02,pin=top,bend=.35,name='trousers');out['trousers']=(V2,F);tro=obj('tro',V2,F);collider(tro,.003)
