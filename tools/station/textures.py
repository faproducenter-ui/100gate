"""Surfaces of the station, drawn from scratch: painted lap boards, bare wood, stucco, shingles, floor tiles, ceiling tiles, rock.
python tools/station/textures.py  ->  public/assets/iso/station-tex/*.webp   (seamless; *-d1.webp = normal x, normal y, and a third channel:
paint for the siding, height for the rest).  numpy comes from Blender's own Python (BLENDER_PYTHON if it is not found)."""
import math, os, sys, subprocess, glob
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(HERE,'..','..','public','assets','iso','station-tex'); TMP=os.environ.get('TMPDIR_TEX') or os.path.join(HERE,'tmp')
NAMES={'siding':1024,'wood':1024,'stucco':1024,'shingle':1024,'tile':1024,'ceiling':512,'rock':1024}
def raw(n): return os.path.join(TMP,n+'.raw')

def make():
    import numpy as np
    rng=np.random.default_rng(11)
    def blur(a,sx,sy=None):
        sy=sx if sy is None else sy; f=np.fft.rfft2(a); y=np.fft.fftfreq(a.shape[0])[:,None]; x=np.fft.rfftfreq(a.shape[1])[None]
        return np.fft.irfft2(f*np.exp(-2*math.pi**2*((sx*x)**2+(sy*y)**2)),a.shape)
    def norm(a): return (a-a.min())/(a.max()-a.min())
    def even(a):
        """the same share of every value: thresholds then mean a share of the surface"""
        r=np.empty(a.size); r[np.argsort(a,axis=None)]=np.linspace(0,1,a.size); return r.reshape(a.shape)
    def noise(n,sx,sy=None): return even(blur(rng.standard_normal((n,n)),sx,sy))
    def step(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
    def mix(a,b,k): return a*(1-k)+b*k
    def rgb(c,s): return np.asarray(c,float)*s[...,None]
    def srgb(l): l=np.clip(l,0,1); return np.where(l<.0031308,l*12.92,1.055*l**(1/2.4)-.055)
    def save(name,lin,height,strength,third=None):
        gx=(np.roll(height,-1,1)-np.roll(height,1,1))*strength; gy=(np.roll(height,-1,0)-np.roll(height,1,0))*strength; l=np.sqrt(gx*gx+gy*gy+1)
        (srgb(lin)*255).astype(np.uint8).tofile(raw(name)); d=np.stack([-gx/l*.5+.5,gy/l*.5+.5,norm(height) if third is None else third],-1)
        (np.clip(d,0,1)*255).astype(np.uint8).tofile(raw(name+'-d')); print(name,'mean',lin.mean((0,1)).round(3))
    def grain(n):
        """fibres along x"""
        return noise(n,60,.8)*.45+noise(n,26,1.7)*.30+noise(n,120,5)*.25
    n=1024; Y,X=np.mgrid[0:n,0:n]
    def boards(rows,joints):
        """rows of boards, each with its own grain: shifted copies of one grain picture, cut at the joints"""
        h=n//rows; row=Y//h; v=(Y%h)/h; g=grain(n); out=np.empty((n,n)); tone=np.empty((n,n)); gap=np.zeros((n,n))
        for r in range(rows):
            cuts=np.sort((rng.random()+np.arange(joints)/joints+rng.random(joints)*.25/joints)%1*n).astype(int) if joints else np.array([0])
            for i,c in enumerate(cuts):
                e=cuts[(i+1)%len(cuts)]; w=(e-c)%n or n; xs=(c+np.arange(w))%n; ys=r*h+np.arange(h)
                out[np.ix_(ys,xs)]=g[np.ix_((ys+rng.integers(n))%n,(xs+rng.integers(n))%n)]; tone[np.ix_(ys,xs)]=rng.random()
                if joints: gap[np.ix_(ys,(c+np.arange(-1,2))%n)]=1
        return v,out,tone,gap
    def knots(count):
        k=np.zeros((n,n))
        for _ in range(count):
            cx,cy=rng.random(2)*n; a=5+rng.random()*7; dx=(X-cx+n/2)%n-n/2; dy=(Y-cy+n/2)%n-n/2; d=np.hypot(dx/1.7,dy)/a; k=np.maximum(k,np.exp(-d**2*1.2)*(.75+.25*np.cos(d*9)))
        return k
    # painted lap boards, 1.6 m: eight rows; paint flakes off along the grain, first of all at the lower edges and the joints
    v,g,tone,gap=boards(8,1); k=knots(9); flake=noise(n,9,3)*.45+noise(n,30,14)*.55; fine=noise(n,3,1.2)
    lack=flake*.72+fine*.16+g*.12+.20*step(.70,1.,v)+.10*step(.10,0,v)+.25*blur(gap,3); paint=1-step(.835,.850,lack); edge=np.clip(blur(paint,2.2)-paint,0,1)*(1-paint)+0
    wood=rgb([.205,.185,.160],.55+.75*g+.25*(tone-.5))*(1-.55*k[...,None]); streak=noise(n,3,90); dirt=noise(n,50)
    coat=.60*(1+.10*(tone-.5))*(.93+.10*g)*(1-.16*step(.55,1,streak))*(1-.14*dirt)*(1-.10*step(.80,1,v)); crack=step(.955,.99,noise(n,20,1.1))*.35
    col=mix(wood*(1-.55*edge[...,None]*1.6),rgb([1,.985,.95],coat*(1-crack)),paint[...,None]); shade=1-.80*step(.035,.0,v)-.35*step(.14,.03,v); col*=shade[...,None]*(1-.75*gap[...,None])
    save('siding',col,blur(v*2.2-6.*(v<.03)+paint*.42+g*.35*(1-paint)-gap*1.2-k*.2,.8),1.1,paint)
    # bare boards, 1.6 m: floors, posts, trim
    v,g,tone,gap=boards(12,2); k=knots(16); seam=step(.045,0,v)+step(.955,1,v); nails=np.zeros((n,n)); wear=noise(n,60)
    col=mix(rgb([.36,.25,.155],np.ones((n,n))),rgb([.17,.112,.068],np.ones((n,n))),(np.clip(g*.85+.35*(tone-.5)+.1,0,1))[...,None])*(1-.6*k[...,None])*(.8+.35*wear[...,None])
    col*=(1-.85*np.clip(seam+gap,0,1))[...,None]; save('wood',col,blur(g*.55-2.2*np.clip(seam+gap,0,1)+.4*tone,.7),1.0)
    # stucco, 2 m, neutral (mean near .5): sand grains, trowel marks, hair cracks, water stains
    sand=noise(n,1.1)*.6+noise(n,2.6)*.4; trowel=noise(n,26,9); big=noise(n,70); w=blur(rng.standard_normal((n,n)),34); w/=w.std(); w2=blur(rng.standard_normal((n,n)),6); w2/=w2.std()
    f=w+.13*w2; gx=np.hypot(np.roll(f,-1,1)-f,np.roll(f,-1,0)-f)+1e-4; crack=step(1.6,.5,abs(f)/gx)*step(.45,.75,noise(n,55)); run=noise(n,5,120)
    t=.50*(1+.22*(sand-.5)+.16*(trowel-.5)+.24*(big-.5))*(1-.16*step(.7,1,run))*(1-.6*crack); chip=step(.955,.965,noise(n,11)*.7+noise(n,3)*.3+.03*crack)
    col=mix(rgb([1,.985,.955],t),rgb([.72,.70,.66],t*.75),chip[...,None]); save('stucco',col,blur(sand*.55+trowel*.6-chip*1.3-crack*.8,.6),1.25)
    # shingles, 1.2 m: eight courses of three-tab felt with mineral grit
    h=n//8; row=Y//h; v=(Y%h)/h; tab=n//4; xo=(X+(row%2)*tab//2+(row*37)%19)%n; u=(xo%tab)/tab; rnd=rng.random((8,4)); tone=rnd[row,xo//tab]; slot=step(.022,.008,np.minimum(u,1-u))*step(.08,.10,v); grit=noise(n,.9)*.6+noise(n,2)*.4
    curl=noise(n,30); t=.105*(.72+.5*tone)*(.6+.8*grit)*(1-.9*step(.055,0,v+.03*(curl-.5)))*(1-.25*step(.75,1.,v))*(1-.8*slot); moss=step(.80,.93,noise(n,18)*.6+noise(n,4)*.2+.25*step(.75,1,v))
    col=mix(rgb([1,.98,.95],t),rgb([.055,.075,.030],.6+.8*grit),(moss*.8)[...,None]); save('shingle',col,blur(v*2.6-4*(v<.02)+grit*.7-slot*2+curl*.4+moss*.8,.7),1.0)
    # floor tiles, 1.6 m: 4 x 4 of two tones, worn and scuffed, some cracked
    q=n//4; a,b=X//q,Y//q; u,v=(X%q)/q,(Y%q)/q; e=np.minimum(np.minimum(u,1-u),np.minimum(v,1-v)); grout=step(.013,.006,e); dark=(a+b)%2; tone=rng.random((4,4))[b,a]; fleck=noise(n,1.6); marble=noise(n,14)
    scuff=step(.93,1,noise(n,40,1.2))*.5+step(.95,1,noise(n,1.4,28))*.4; grime=noise(n,48)*.6+noise(n,8)*.4
    t=mix(.46*(.93+.12*tone),.060*(.85+.4*tone),dark)*(1+.12*(fleck-.5)+.16*(marble-.5)); t=mix(t,.22,scuff*.35)*(1-.42*step(.45,1,grime))*(1-.35*step(.05,.0,e)); chip=step(.972,.98,noise(n,7)*.6+noise(n,22)*.4+.02*step(.03,0,e)); t=mix(t,.15,chip)
    col=mix(rgb([1,.985,.93],t),rgb([.055,.050,.043],np.ones((n,n))),grout[...,None]); save('tile',col,blur(-grout*1.6-chip*1.1+.12*marble+(tone-.5)*.1,.8),1.0,np.clip(.30+.5*grime+.5*np.maximum(grout,chip),0,1))
    # ceiling, 1.2 m: 2 x 2 mineral tiles in a steel grid, pin holes, a brown water stain
    m=512; Y2,X2=np.mgrid[0:m,0:m]; q=m//2; u,v=(X2%q)/q,(Y2%q)/q; e=np.minimum(np.minimum(u,1-u),np.minimum(v,1-v)); bar=step(.022,.018,e); lip=step(.045,.022,e)*(1-bar); holes=blur((rng.random((m,m))>.988)*1.,.8); holes=np.clip(holes/holes.max()*1.6,0,1)*(1-bar)
    s=noise(m,34)*.75+noise(m,7)*.25; ring=step(.80,.84,s)*(1-.55*step(.86,.93,s)); t=.52*(1+.06*(noise(m,1)-.5))*(1-.6*holes)*(1-.55*lip); col=mix(rgb([1,.985,.94],t),rgb([.36,.25,.13],np.ones((m,m))),(ring*.5*(1-bar))[...,None]); col=mix(col,rgb([.40,.40,.38],np.ones((m,m))),bar[...,None])
    save('ceiling',col,blur(bar*1.5-holes*1.2,.6),1.0)
    # rock, 6 m, neutral: folded ridges with cracks
    def ridge(s): a=blur(rng.standard_normal((n,n)),s); a/=a.std(); return 1-np.minimum(abs(a),1.6)/1.6
    hgt=ridge(70)*1.0+ridge(32)*.6+ridge(14)*.34+ridge(6)*.18+noise(n,1.5)*.08; hgt=norm(hgt); deep=step(.45,.12,hgt); lich=step(.72,.9,noise(n,16)*.7+noise(n,3)*.3)
    t=.50*(.45+.95*hgt)*(1+.25*(noise(n,2)-.5))*(1-.35*deep); col=mix(rgb([1,.99,.97],t),rgb([.80,.86,.66],t*1.15),(lich*.5)[...,None]); save('rock',col,blur(hgt,.8)*9,1.5)

def main():
    from PIL import Image
    os.makedirs(TMP,exist_ok=True); os.makedirs(OUT,exist_ok=True)
    py=os.environ.get('BLENDER_PYTHON') or sorted(glob.glob('C:/Program Files/Blender Foundation/Blender*/*/python/bin/python.exe'))[-1]
    subprocess.run([py,os.path.abspath(__file__),'np'],check=True); sheet=Image.new('RGB',(512*4,512*4)); total=0
    for i,(name,w) in enumerate(NAMES.items()):
        for j,(src,out,q) in enumerate(((name,name+'-1',82),(name+'-d',name+'-d1',80))):
            im=Image.frombytes('RGB',(w,w),open(raw(src),'rb').read()); f=f'{OUT}/{out}.webp'; im.save(f,quality=q,method=6); total+=os.path.getsize(f)//1024
            if w>700 and j and name in('tile','rock'): im=im.resize((768,768),Image.LANCZOS); im.save(f,quality=q,method=6)
            if not j: sheet.paste(im.resize((512,512),Image.LANCZOS),(i%4*512,i//4*512))
            else: sheet.paste(im.resize((512,512),Image.LANCZOS),(i%4*512,(i//4+2)*512))
    sheet.save(os.path.join(TMP,'sheet.jpg')); print(total,'KB')
if __name__=='__main__': make() if sys.argv[1:]==['np'] else main()
