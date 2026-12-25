"""Textures of the desks. python scripts/art/loop/desk_texture.py <folder with walnut_veneer_02_{diff,nor_gl,rough}_2k.jpg from Poly Haven, CC0>
veneer_{d,n,arm}: one metre in 2048 px (and _1k for the light engine), with the fine scratches of the varnish; arm: scratches, roughness, 0.
tops_wear: the unique wear of every top (tops_layout.py): red - rubbed edges, green - dark stains and mug rings, blue - pale water rings."""
import sys,os,math;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from tops_layout import *
src=sys.argv[1];out=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../public/assets/loop/tex');os.makedirs(out,exist_ok=True)
rd=lambda k:np.asarray(Image.open(os.path.join(src,f'walnut_veneer_02_{k}_2k.jpg')).convert('RGB'),np.float32)/255
R=np.random.default_rng(7);n=2048
# --- scratches: drawn twice as large, repeated past the borders, so the tile has no seam
s=Image.new('L',(n*2,n*2));d=ImageDraw.Draw(s)
for i in range(900):
    big=i<70;L=(R.uniform(.05,.22) if big else R.uniform(.006,.07))*n*2;a=R.normal(0,.55) if R.random()<.7 else R.uniform(0,math.pi);x,y=R.uniform(0,n*2,2);bend=R.normal(0,.12);p=[]
    for t in np.linspace(0,1,9):p.append((x+math.cos(a+bend*t)*L*t,y+math.sin(a+bend*t)*L*t))
    v=int(R.uniform(110,255) if big else R.uniform(40,170));w=int(R.choice([2,3,4]) if big else R.choice([1,2,2]))
    for ox in(-n*2,0,n*2):
        for oy in(-n*2,0,n*2):d.line([(q+ox,r+oy) for q,r in p],fill=v,width=w)
sc=np.asarray(s.resize((n,n),Image.BOX),np.float32)/255
c,nor,ro=rd('diff'),rd('nor_gl'),rd('rough')[:,:,1]
c=c*(1-sc[...,None]*.45)+np.array([.86,.74,.60])*sc[...,None]*.45
g=lambda ax:(np.roll(sc,-1,ax)-np.roll(sc,1,ax))*.9
v=nor*2-1;v[...,0]+=g(1);v[...,1]-=g(0);v/=np.linalg.norm(v,axis=2,keepdims=True)
arm=np.stack([sc,np.clip(ro+sc*.25,0,1),sc*0],2)
for k,a in(('d',c),('n',v*.5+.5),('arm',arm)):
    im=Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8));im.save(f'{out}/veneer_{k}.webp',quality=86 if k!='arm' else 80,method=6);im.resize((1024,1024),Image.BOX).save(f'{out}/veneer_{k}_1k.webp',quality=86 if k!='arm' else 80,method=6)
# --- the wear of each top
def noise(w,h,cell,seed,oct=4):
    r=np.random.default_rng(seed);o=np.zeros((h,w),np.float32);amp=1;tot=0
    for _ in range(oct):
        a=r.random((max(2,int(h/cell)+2),max(2,int(w/cell)+2)),np.float32);o+=amp*np.asarray(Image.fromarray(a).resize((w,h),Image.BICUBIC));tot+=amp;amp*=.55;cell=max(2,cell/2.1)
    return o/tot
W=np.zeros((SIZE,SIZE,3),np.float32);pl=places()
for k,(x0,y0,w,h) in pl.items():
    worn,seed=(TOPS[k][3],TOPS[k][4]) if k in TOPS else (.8,9);r=np.random.default_rng(seed);Y,X=np.mgrid[0:h,0:w].astype(np.float32)
    e=np.minimum(np.minimum(X,w-1-X),np.minimum(Y,h-1-Y))/PPM;big,mid=noise(w,h,90,seed),noise(w,h,22,seed+50)
    red=np.exp(-e/.007)*(.45+.65*mid)+np.exp(-e/.035)*np.clip(mid*1.5-.45,0,1)*.55
    # where the arms lie: the varnish is thin along the front edge (y grows to the front)
    red+=.42*worn*np.exp(-((h-1-Y)/PPM/.13)**2)*np.exp(-((X/w-.5)/.32)**2)*np.clip(mid*1.8-.45,0,1)+.5*worn*np.clip(big*1.6-.98,0,1)
    green=np.clip((big-.60)*3.2,0,1)*.5*worn;blue=np.zeros((h,w),np.float32)
    if k in TOPS and k!='notice':
        for i in range(int(3+worn*6)):
            cx,cy=r.uniform(.06,.94)*w,r.uniform(.12,.88)*h;q=r.uniform(.034,.043);dx,dy=(X-cx)/PPM,(Y-cy)/PPM;rr=np.hypot(dx,dy);an=np.arctan2(dy,dx);a0=r.uniform(-3,3)
            arc=np.clip(.62+.55*np.cos(an-a0)+(mid-.5)*1.3,0,1);ring=np.exp(-((rr-q)/.0019)**2)*arc+np.exp(-((rr-q+.0035)/.0045)**2)*.22*arc;l=r.uniform(.5,1)
            if r.random()<.6:green=np.maximum(green,ring*l)
            else:blue=np.maximum(blue,ring*l+(rr<q)*.10*l)
        for i in range(int(2+worn*4)):
            cx,cy,q=r.uniform(.05,.95)*w,r.uniform(.1,.9)*h,r.uniform(.008,.05);rr=np.hypot((X-cx)/PPM,(Y-cy)/PPM/r.uniform(.6,1))/q+(mid-.5)*1.5;green=np.maximum(green,np.clip((1-rr)*5,0,1)*(.35+.65*np.clip(rr,0,1)**3)*r.uniform(.4,.85))
    W[y0:y0+h,x0:x0+w]=np.stack([red,green,blue],2)
Image.fromarray((np.clip(W,0,1)*255).astype(np.uint8)).save(f'{out}/tops_wear.webp',quality=82,method=6)
print(pl,{f:os.path.getsize(f'{out}/{f}')//1024 for f in sorted(os.listdir(out))})
