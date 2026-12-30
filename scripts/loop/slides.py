"""The slides of the story out of the shots of slides.mjs: python scripts/loop/slides.py <shots> <public/assets/loop/start>
s1.webp .. s6.webp: the slide; s1h.webp ..: what hides in it, cut out with a soft edge. Writes the places of the hidden things into src/loop/slides.ts."""
import sys,os,re
import numpy as np
from PIL import Image,ImageFilter
src,out=sys.argv[1:3];W,H=1920,1080;total=0
# where the hidden thing may be, in parts of the picture: lamps blink in the rest of it
AREA={3:(.35,.485,.415,.71),4:(.25,.05,.75,.62),5:(.405,.44,.448,.70)}
# the tarpaulin is pale: darker and harder than the rest, and the light falls off to the corners
MOOD={6:(1.15,1.75)}
def grade(p):
    a=np.asarray(Image.open(p).convert('RGB').resize((W,H),Image.LANCZOS),float)/255;l=(a@[.3,.59,.11])[...,None]
    a=.55*a+.45*l*np.array([.86,1.,.93]);return a
def curve(a,k):return np.clip(np.clip(a-.02,0,1)*k,0,1)**1.12
def blur(m,r):return np.asarray(Image.fromarray((np.clip(m,0,1)*255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)),float)/255
def save(im,name,limit):
    for q in range(84,40,-4):
        im.save(f'{out}/{name}.webp',quality=q,method=6,alpha_quality=80);n=os.path.getsize(f'{out}/{name}.webp')
        if n<=limit*1024:break
    return n
text=open('src/loop/slides.ts',encoding='utf-8').read();rows=text.split('\n');at=[i for i,r in enumerate(rows) if r.startswith('  {title:')]
for n in range(1,7):
    if not os.path.exists(f'{src}/s{n}a.png'):continue
    a,b=grade(f'{src}/s{n}a.png'),grade(f'{src}/s{n}b.png');k=min(3.2,max(1,.62/np.percentile(a.max(2),97)));a,b=curve(a,k),curve(b,k)
    if n in MOOD:
        g,q=MOOD[n];yy,xx=np.mgrid[0:H,0:W];v=np.clip(1.12-1.5*((xx/W-.52)**2+(yy/H-.36)**2),.25,1)[...,None];a,b=[np.clip(z*g,0,1)**q*v for z in(a,b)]
    # the grain of the film changes from shot to shot: only what differs over a patch counts
    d=np.abs(blur(b.mean(2),5)-blur(a.mean(2),5));x0,y0,x1,y1=[int(v*s) for v,s in zip(AREA.get(n,(0,0,1,1)),(W,H,W,H))];m=np.zeros_like(d);m[y0:y1,x0:x1]=d[y0:y1,x0:x1]
    core=m>max(.012,m.max()*.16);Y,X=np.mgrid[0:H,0:W];py,px=np.unravel_index(np.argmax(m),m.shape);near=blur(((np.abs(X-px)<W*.18)&(np.abs(Y-py)<H*.40)&core).astype(float),14)>.05
    al=np.clip(blur((core&near).astype(float),5)*3,0,1);ys,xs=np.where(al>.02);x0,y0,x1,y1=max(0,xs.min()-4),max(0,ys.min()-4),min(W,xs.max()+5),min(H,ys.max()+5)
    A=save(Image.fromarray((a*255+.5).astype('uint8')),f's{n}',118);h=np.dstack([b,al])[y0:y1,x0:x1];B=save(Image.fromarray((h*255+.5).astype('uint8'),'RGBA'),f's{n}h',22);total+=A+B
    place='[%.2f,%.2f,%.2f,%.2f]'%(x0/W*100,y0/H*100,(x1-x0)/W*100,(y1-y0)/H*100);rows[at[n-1]]=re.sub(r'at:\[[^\]]*\]','at:'+place,rows[at[n-1]]);print(n,'gain %.2f'%k,place,A//1024,'+',B//1024,'KB')
open('src/loop/slides.ts','w',encoding='utf-8',newline='\n').write('\n'.join(rows));print('all',total//1024,'KB')
