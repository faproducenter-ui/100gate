"""Makes the loading picture's layers out of the shots of corridor.mjs:
  python scripts/loop/corridor.py <shots> <public/assets/loop/start>
dark.webp is the corridor with every lamp out; 1.webp (over the head) .. 10.webp (the far end) are the light each lamp adds,
so that `mix-blend-mode: screen` gives back exactly the picture with the nearest n lamps burning. Prints the places of the layers."""
import sys,json,os,base64,io
import numpy as np
from PIL import Image,ImageFilter
src,out=sys.argv[1:3];os.makedirs(out,exist_ok=True);W,H=1600,900
def grade(p):
    a=np.asarray(Image.open(p).convert('RGB').resize((W,H),Image.LANCZOS),float)/255;l=(a@[.3,.59,.11])[...,None]
    a=.42*a+.58*l*np.array([.80,1.,.92]);y,x=np.mgrid[0:H,0:W];r=((x/W-.5)**2+(y/H-.5)**2*1.2)[...,None]
    a=np.clip(a-.055,0,1)*1.06;return np.clip(a**1.18*(1-np.clip((r-.06)/.44,0,1)*.62),0,1)
def save(a,name,q,box=None):
    im=Image.fromarray((np.clip(a,0,1)*255+.5).astype('uint8'))
    if box:im=im.crop(box)
    im.save(f'{out}/{name}.webp',quality=q,method=6);return os.path.getsize(f'{out}/{name}.webp')
T=[grade(f'{src}/t{n:02d}.png') for n in range(11)];total=save(T[0],'dark',84);places={}
for n in range(1,11):
    L=1-(1-T[n])/np.clip(1-T[n-1],1e-3,1);L=np.clip(L-.002,0,1)
    m=np.asarray(Image.fromarray((L.max(2)*255).astype('uint8')).filter(ImageFilter.GaussianBlur(3)))>2
    ys,xs=np.where(m);b=[max(0,int(xs.min())//4*4-4),max(0,int(ys.min())//4*4-4),min(W,int(xs.max())//4*4+8),min(H,int(ys.max())//4*4+8)]
    total+=save(L,str(n),80 if n<4 else 86,b);places[n]=b
# the door on the right swung out: lit, and in the dark; the light on it goes with the second lamp from the end
D=[grade(f'{src}/wide{n}.png') for n in (0,2)]
b=[round(v) for v in(.5345*W,.4205*H,.5895*W,.678*H)]   # just the leaf
total+=save(D[0],'door-dark',86,b)+save(D[1],'door',88,b);places['door']=b
f=Image.open(f'{src}/figure.png').resize((540,900),Image.LANCZOS);f.save(f'{out}/he.webp',quality=70,method=6,alpha_quality=85);total+=os.path.getsize(f'{out}/he.webp')
tiny=io.BytesIO();Image.fromarray((T[10]*255).astype('uint8')).resize((32,18),Image.LANCZOS).save(tiny,'WEBP',quality=40)
print('KB',round(total/1024));print('tiny','data:image/webp;base64,'+base64.b64encode(tiny.getvalue()).decode())
for k,(x0,y0,x1,y1) in places.items():print(f'{k}: left:{x0/W*100:.3f}%;top:{y0/H*100:.3f}%;width:{(x1-x0)/W*100:.3f}%;height:{(y1-y0)/H*100:.3f}%')
# how true the layers are when they are laid together again
a=T[0]
for n in range(1,11):
    x0,y0,x1,y1=places[n];L=np.zeros((H,W,3));L[y0:y1,x0:x1]=np.asarray(Image.open(f'{out}/{n}.webp').convert('RGB'),float)/255;a=1-(1-a)*(1-L)
print('mean error',round(float(np.abs(a-T[10]).mean()*255),2));Image.fromarray((a*255).astype('uint8')).save(f'{src}/again.jpg')
