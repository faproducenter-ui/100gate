# ---- the shroud: a square sheet thrown over the head corner first
htop=P[np.argmax(P[:,2])];n=112;L=1.40;u=np.linspace(-.5,.5,n)*L;gx,gy=np.meshgrid(u,u,indexing='ij');r=np.radians(43);X=gx*np.cos(r)-gy*np.sin(r);Y=gx*np.sin(r)+gy*np.cos(r)
V=np.stack([X+htop[0]+.02,Y+htop[1]-.13,np.full_like(X,htop[2]+.012)],-1).reshape(-1,3);V+=rng.normal(size=V.shape)*.0009
F=[(i*n+j,(i+1)*n+j,(i+1)*n+j+1,i*n+j+1) for i in range(n-1) for j in range(n-1)];d=np.linalg.norm(V[:,:2]-htop[:2]-[0,-.01],axis=1);pn=np.clip(1-d/.075,0,1)**.5
V2=sim(V,F,115,shrink=0.,pin=pn,bend=.06,mass=.25,name='shroud',selfd=.005);out['shroud']=(V2,F)
