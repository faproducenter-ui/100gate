"""Surfaces of the opening film, drawn from scratch: asphalt, forest floor, a spruce branch and a tuft of grass.
python tools/film/textures.py  ->  public/assets/iso/film/*.webp   (seamless; *-d1.webp = normal x, normal y, height)
Lines are drawn here with Pillow. The filtering needs numpy: Blender's own Python does it (set BLENDER_PYTHON if it is not found), through raw files."""
import math, os, sys, random, subprocess, glob
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(HERE,'..','..','public','assets','iso','film'); TMP=os.environ.get('TMPDIR_FILM') or os.path.join(HERE,'tmp')
N=1024
def raw(name): return os.path.join(TMP,name+'.raw')

def filters():
    import numpy as np
    rng=np.random.default_rng(7); n=N
    def blur(a,s):
        f=np.fft.rfft2(a); y=np.fft.fftfreq(a.shape[0])[:,None]; x=np.fft.rfftfreq(a.shape[1])[None]
        return np.fft.irfft2(f*np.exp(-2*(math.pi*s)**2*(x*x+y*y)),a.shape)
    def norm(a): return (a-a.min())/(a.max()-a.min())
    def noise(s): return norm(blur(rng.standard_normal((n,n)),s))
    def load(name,w,c): return np.fromfile(raw(name),np.uint8).reshape(w,w,c).astype(float)
    def dump(name,a): np.clip(a,0,255).astype(np.uint8).tofile(raw(name))
    def stones(count,r0,r1,power=2.0):
        """crushed rock scattered without a seam: height 0..1 and an own shade for each chip"""
        h=np.zeros((n,n)); shade=np.full((n,n),.5); r=np.sort(r0+(r1-r0)*rng.random(count)**power)[::-1]
        for R in r:
            cx,cy=rng.random(2)*n; m=int(R*1.5)+2; ang=rng.random()*math.pi; e=.65+.35*rng.random(); s=rng.random()
            ys,xs=np.mgrid[-m:m+1,-m:m+1]; u=(xs*math.cos(ang)+ys*math.sin(ang))/R; v=(-xs*math.sin(ang)+ys*math.cos(ang))/(R*e)
            d=np.maximum(np.hypot(u,v),np.maximum(abs(u*.8+v*.55),abs(u*.5-v*.8))*1.12); z=np.clip(1-d**3,0,1)*(.45+.55*R/r1)
            iy=(int(cy)+ys)%n; ix=(int(cx)+xs)%n; a=h[iy,ix]; b=shade[iy,ix]; top=z>a; a[top]=z[top]; b[top]=s; h[iy,ix]=a; shade[iy,ix]=b
        return h,shade
    def save(name,col,height,strength):
        gx=(np.roll(height,-1,1)-np.roll(height,1,1))*strength; gy=(np.roll(height,-1,0)-np.roll(height,1,0))*strength; l=np.sqrt(gx*gx+gy*gy+1)
        dump(name+'-1',col*255); dump(name+'-d1',np.stack([-gx/l*.5+.5,gy/l*.5+.5,norm(height)],-1)*255)
    # asphalt, 2.4 m across: chips of 4-14 mm in bitumen
    h,s=stones(26000,1.7,6.2); fine=noise(.8); big=noise(60); mid=noise(14); chip=np.clip(h*1.6,0,1)
    g=.115+.05*(mid-.5)+.05*(big-.5)+.045*(fine-.5)+chip*(.035+.17*(s**2.2)); tint=np.stack([1.0+.05*(s-.5),np.ones_like(s),1.0-.06*(s-.5)],-1)
    save('asphalt',np.clip(g,0,1)[...,None]*tint,blur(h,.7)*.8+fine*.18+mid*.3,2.3)
    # forest floor: earth, stones, brown needles
    h,s=stones(3800,2,13,3.2); earth=noise(5)*.5+noise(1.2)*.3+noise(30)*.4; m=load('needles',n,3)/255; need,tone=m[...,0],m[...,1]; on=need>0
    k=np.clip(h*3-.6,0,1)[...,None]; col=np.stack([.17+.12*earth,.135+.10*earth,.095+.075*earth],-1)*(1-k)+np.stack([.30+.2*s]*3,-1)*np.array([1,.98,.93])*k
    nd=np.stack([.20+.36*tone,.13+.23*tone,.07+.11*tone],-1); col=np.where(on[...,None],col*.15+nd*.85,col); save('ground',col,blur(h,1)*.9+earth*.8+blur(need,.6)*.35,2.0)
    # cut-outs: the colour bleeds under the edge, so that it has no dark or pale rim when the texture shrinks
    for name,w in (('spruce',512),('grass',256)):
        a=load(name,w,4); k=a[...,3]/255; acc=np.stack([blur(a[...,i]*k,6) for i in range(3)],-1)/np.maximum(blur(k,6),1e-3)[...,None]
        dump(name+'-1',np.dstack([np.where(k[...,None]>.5,a[...,:3],np.clip(acc,0,255)),a[...,3]]))

def draw():
    from PIL import Image, ImageDraw
    R=random.Random(7); rnd=R.random; n=N
    im=Image.new('RGB',(n,n)); d=ImageDraw.Draw(im)
    for _ in range(15000):
        x,y=rnd()*n,rnd()*n; a=rnd()*math.tau; L=8+rnd()*15; c=(int(150+rnd()*105),int(60+rnd()*195),0); w=2 if rnd()<.35 else 1; dx,dy=math.cos(a)*L,math.sin(a)*L
        for ox in (-n,0,n):
            for oy in (-n,0,n):
                if -30<x+ox<n+30 and -30<y+oy<n+30: d.line([x+ox,y+oy,x+ox+dx,y+oy+dy],fill=c,width=w)
    open(raw('needles'),'wb').write(im.tobytes())
    # a spruce branch seen flat: a stem, side twigs, needles on all of them
    S=1024; b=Image.new('RGBA',(S,S),(24,34,24,0)); d=ImageDraw.Draw(b)
    def twig(x,y,a,L,depth):
        cnt=int(L/3); px,py=x,y
        for i in range(cnt):
            t=i/cnt; a2=a+.0010*L*(t-.3)*(1 if depth else .2); qx,qy=px+math.cos(a2)*3,py+math.sin(a2)*3
            d.line([px,py,qx,qy],fill=(58,44,32,255),width=max(1,int((5 if depth==0 else 2)*(1-t)+1)))
            for sgn in (-1,1):
                for _ in range(2 if depth else 1):
                    na=a2+sgn*(.75+.35*rnd()); nl=(17+13*rnd())*(1-.45*t)*1.24; v=rnd()
                    d.line([qx,qy,qx+math.cos(na)*nl,qy+math.sin(na)*nl],fill=(int(22+36*v),int(40+50*v),int(26+28*v),255),width=2)
            if depth==0 and i%7==3 and t<.93:
                for sgn in (-1,1): twig(qx,qy,a2+sgn*(.80-.2*t+.12*(rnd()-.5)),L*(.50*(1-t*.85))*(.85+.3*rnd()),1)
            px,py=qx,qy
    twig(S*.5,S*.995,-math.pi/2,S*.93,0); open(raw('spruce'),'wb').write(b.resize((512,512),Image.LANCZOS).tobytes())
    b=Image.new('RGBA',(512,512),(60,62,38,0)); d=ImageDraw.Draw(b)
    for _ in range(95):
        x=256+R.gauss(0,95); a=-math.pi/2+(x-256)/420+R.gauss(0,.16); L=180+rnd()*280; bend=R.gauss(0,.9); v=rnd(); c=(int(66+70*v),int(68+58*v),int(36+30*v),255); px,py=x,512
        for i in range(16):
            a+=bend/16*(i/16)*1.6; qx,qy=px+math.cos(a)*L/16,py+math.sin(a)*L/16; d.line([px,py,qx,qy],fill=c,width=max(1,int(7*(1-i/16)+1))); px,py=qx,qy
    open(raw('grass'),'wb').write(b.resize((256,256),Image.LANCZOS).tobytes())

def main():
    from PIL import Image
    os.makedirs(TMP,exist_ok=True); os.makedirs(OUT,exist_ok=True); draw()
    py=os.environ.get('BLENDER_PYTHON') or sorted(glob.glob('C:/Program Files/Blender Foundation/Blender*/*/python/bin/python.exe'))[-1]
    subprocess.run([py,os.path.abspath(__file__),'np'],check=True)
    sheet=Image.new('RGB',(2048,1024),(90,90,90))
    for i,(name,w,mode,q) in enumerate([('asphalt-1',N,'RGB',86),('asphalt-d1',N,'RGB',88),('ground-1',N,'RGB',84),('ground-d1',N,'RGB',84),('spruce-1',512,'RGBA',88),('grass-1',256,'RGBA',88)]):
        im=Image.frombytes(mode,(w,w),open(raw(name),'rb').read()); f=f'{OUT}/{name}.webp'; im.save(f,quality=q,method=6,exact=True); print(name,os.path.getsize(f)//1024,'KB')
        t=im.crop((0,0,512,512)) if w==N else im.resize((512,512)); sheet.paste(t,(i%4*512,i//4*512),t if mode=='RGBA' else None)
    sheet.save(os.environ.get('SHEET') or os.path.join(TMP,'sheet.jpg'))
if __name__=='__main__': filters() if sys.argv[1:]==['np'] else main()
