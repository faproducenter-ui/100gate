# ---- robe with wide short sleeves, to above the knees
S=Shape();S.chain([[.03,.0,pz+.14],[.078,.012,pz-.05],[.085,.02,kn+.12],[.09,.03,kn-.02]],[.098,.142,.190,.235],k=.05,m=1)
for s,x in(('l',1),('r',-1)):
    a,b,c=J[f'upperarm_{s}'],J[f'lowerarm_{s}'],J[f'hand_{s}'];S.chain([a,b,b*.35+c*.65],[.050,.064,.076],k=.02,m=0)
V,T_=F_n.mesh(S.arr(),P.min(0)-.12,P.max(0)+.05,.012,disp=lambda X:np.full(len(X),-.016,np.float32));V,F=remesh(V,T_,24000)
nk=J['neck_01'];hd=J['head'];ax=nrm(hd-nk);keep=((V-nk)@ax<.030)|(V[:,2]<nk[2]-.05);an=np.arctan2(V[:,1],V[:,0]);keep&=(V[:,2]>edge(an,kn+.06,.05))
keep&=~((V[:,2]>nk[2]-.06)&(V[:,1]<nk[1]-.085))
Sk=Shape();Sk.chain([[.03,.0,pz+.14],[.078,.012,pz-.05],[.085,.02,kn+.12],[.09,.03,kn-.02]],[.098,.142,.190,.235],k=.05,m=1)
trunk=(ev(V,F_n.base(V.astype(np.float32)),Sk.arr())-.016)<.014
for s in'lr':
    x=1 if s=='l' else -1;b,c=J[f'lowerarm_{s}'],J[f'hand_{s}'];d=nrm(c-b);tt=(V-b)@d;keep&=~((V[:,0]*x>0)&~trunk&(tt>np.linalg.norm(c-b)*.56+.014*np.sin(np.arctan2(V[:,1]-c[1],V[:,0]-c[0])*5)))
V,F,_=cut(V,F,keep);V,F=one(V,F);pn=np.clip(1-np.linalg.norm(V-(nk+[0,.03,0]),axis=1)/.10,0,1)*.0
V2=sim(V,F,95,shrink=-.03,bend=.30,name='robe');out['robe']=(V2,F);rob=obj('rob',V2,F);collider(rob,.003)
