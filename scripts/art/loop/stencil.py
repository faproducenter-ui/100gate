"""The lettering of the menu: a stencil face drawn here (Cyrillic, Latin, figures), the logo, brush strokes and wear made from the scanned paint of rusty_metal_04 (Poly Haven, CC0).
   python scripts/art/loop/stencil.py <folder with fonttools, brotli, numpy, shapely>  -> the face alone, public/assets/loop/ui/stencil.woff2
   ... --all  -> the pictures too, public/assets/loop/menu/ (already published: a changed one needs a new name)"""
import sys,os,math
sys.path.insert(0,sys.argv[1])
import numpy as np
import random
from shapely.geometry import Polygon
from shapely.ops import unary_union
from PIL import Image,ImageDraw,ImageFilter,ImageFont
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
OUT='public/assets/loop/menu';UI='public/assets/loop/ui';os.makedirs(OUT,exist_ok=True);os.makedirs(UI,exist_ok=True)
W=110;A,B,T,O,M,C=55,345,645,55,350,64;G=17;K=A+W/2+32   # stem half in, right stem, top, bottom, middle, chamfer, half a bridge, where an arm starts beside a stem
def line(*p,w=W):
    """a stroke of even width along points, mitred, cut square"""
    n=len(p);L,R=[],[]
    for i in range(n):
        d=[]
        if i>0:a=np.subtract(p[i],p[i-1]);d.append(a/np.hypot(*a))
        if i<n-1:a=np.subtract(p[i+1],p[i]);d.append(a/np.hypot(*a))
        k=sum(d);k=k/np.hypot(*k);q=np.array([-k[1],k[0]]);m=w/2/max(.3,np.dot(q,[-d[0][1],d[0][0]]))
        L.append(np.add(p[i],q*m));R.append(np.subtract(p[i],q*m))
    return [tuple(x) for x in L+R[::-1]]
def rect(x0,y0,x1,y1):return [(x0,y0),(x1,y0),(x1,y1),(x0,y1)]
def mir(polys,w):return [[(w-x,y) for x,y in p] for p in polys]
def up(polys):return [[(x,700-y) for x,y in p] for p in polys]
def mv(polys,dx,dy=0):return [[(x+dx,y+dy) for x,y in p] for p in polys]
S=line((A,0),(A,700));S2=line((B,0),(B,700))
half=line((200-G,T),(A+C,T),(A,T-C),(A,O+C),(A+C,O),(200-G,O));o=[half]+mir([half],400)
c=[line((B,T-135),(B,T-C),(B-C,T),(A+C,T),(A,T-C),(A,O+C),(A+C,O),(B-C,O),(B,O+C),(B,O+135))]
soft=[line((A,700),(A,O),(B-C,O),(B,O+C),(B,M+20-C),(B-C,M+20),(K,M+20))]
r=[S,line((K,T),(B-C,T),(B,T-C),(B,M-20+C),(B-C,M-20),(K,M-20))]
arm=[(K-14,M),(270,700),(400,700),(K+104,M)];karms=[arm]+up([arm])
x=[[(0,0),(132,0),(400,700),(268,700)],[(268,0),(400,0),(132,700),(0,700)]]
em=[S,rect(370,0,480,700),[(128,700),(128,505),(240,235),(352,505),(352,700),(240,425)]]
i=[S,S2,[(128,75),(128,262),(272,625),(272,438)]]
z=[line((A,T-120),(A,T-C),(A+C,T),(B-C,T),(B,T-C),(B,M+C-8),(B-C+8,M),(140,M)),line((B-C+8,M),(B,M-C+8),(B,O+C),(B-C,O),(A+C,O),(A,O+C),(A,O+120))]
s=[line((B,T-120),(B,T-C),(B-C,T),(A+C,T),(A,T-C),(A,M+C),(A+C,M),(B-C,M),(B,M-C),(B,O+C),(B-C,O),(A+C,O),(A,O+C),(A,O+120))]
top=[line((A,0),(A,T-140),(A+118,T),(200-G,T)),line((200+G,T),(B,T),(B,0))]
sh=[line((A,700),(A,O),(505,O),(505,700)),line((280,700),(280,O+40))]
D={}
def g(ch,polys,w=400):
    for q in ch:D[q]=(polys,w)
g('АA',[line((A,0),(A,T-110),(A+92,T),(200-G,T)),line((200+G,T),(B-92,T),(B,T-110),(B,0)),rect(K,175,400-K,275)])
g('Б',[S,line((K-32,T),(385,T)),line((K-32,O),(B-C,O),(B,O+C),(B,M+30-C),(B-C,M+30),(K,M+30))])
g('ВB',[S,line((K-32,T),(B-C-18,T),(B-18,T-C),(B-18,M+C),(B-18-C,M),(K,M)),line((B-18-C,M),(B,M-C),(B,O+C),(B-C,O),(K-32,O))])
g('Г',[line((A,0),(A,T),(385,T))],385);g('Д',[line((104,60),(222,T),(B+50,T),(B+50,60)),rect(0,0,480,104),rect(0,-120,96,20),rect(384,-120,480,20)],480)
e=[line((385,T),(A,T),(A,O),(385,O)),rect(K-32,M-52,340,M+52)];g('ЕE',e,385);g('Ё',e+[rect(85,755,180,850),rect(235,755,330,850)],385)
g('Ж',[rect(240,0,350,700)]+[[(a+215,b) for a,b in p] for p in karms]+mir([[(a+215,b) for a,b in p] for p in karms],590),590)
g('З3',z);g('И',i);g('Й',i+[line((92,872),(140,792),(260,792),(308,872),w=66)]);g('КK',[S]+karms);g('Л',[line((52,0),(196,T),(B+30,T),(B+30,0))],430);g('МM',em,480);g('НH',[S,S2,rect(A,M-52,B,M+52)]);g('ОO0',o);g('П',[line((A,0),(A,T),(B,T),(B,0))]);g('РP',r);g('СC',c)
g('ТT',[rect(0,590,400,700),rect(145,0,255,592)]);g('У',[line((A,700),(A,M+C-30),(A+C,M-30),(B,M-30)),line((B,700),(B,O+C),(B-C,O),(A-10,O))])
f=[line((250-87,595),(A+C,595),(A,595-C),(A,205+C),(A+C,205),(250-87,205))];g('Ф',[rect(195,0,305,700)]+f+mir(f,500),500);g('ХX',x)
g('Ц',[line((A,700),(A,O),(452,O)),rect(290,20,400,700),rect(362,-120,452,20)],452);g('Ч4',[line((A,700),(A,M+C-30),(A+C,M-30),(B,M-30)),S2]);g('Ш',sh,560)
g('Щ',[line((A,700),(A,O),(612,O)),rect(225,20,335,700),rect(450,20,560,700),rect(522,-120,612,20)],612);g('Ь',soft);g('Ъ',[line((0,T),(A+80,T),(A+80,O),(B+80-C,O),(B+80,O+C),(B+80,M+20-C),(B+80-C,M+20),(K+80,M+20))],480);g('Ы',soft+[rect(440,0,550,700)],550)
g('Э',mir(c,400)+[rect(150,M-52,B,M+52)]);g('Ю',[S,rect(A,M-52,200,M+52)]+mv(o,180),580);g('Я',mir(r,400)+[[(0,0),(125,0),(225,275),(105,275)]])
g('D',[S,line((K,T),(B-C,T),(B,T-C),(B,O+C),(B-C,O),(K,O))]);g('F',[line((A,0),(A,T),(385,T)),rect(K-32,M-60,330,M+44)],385);g('G',[c[0],line((B,O+120),(B,M-20),(215,M-20))]);g('I',[S],110);g('J',[line((B,700),(B,O+C),(B-C,O),(A+C,O),(A,O+C),(A,O+130))]);g('L',[line((A,700),(A,O),(385,O))],385)
g('N',[S,S2,[(128,625),(128,438),(272,75),(272,262)]]);g('Q',o+[[(230,150),(340,150),(420,-40),(310,-40)]]);g('R',r+[[(175,275),(295,275),(400,0),(275,0)]]);g('S',s);g('5',[line((385,T),(A,T),(A,M+15),(B-C,M+15),(B,M+15-C),(B,O+C),(B-C,O),(A+C-20,O),(A,O+C-20),(A,O+95))]);g('U',[line((A,700),(A,O+C),(A+C,O),(B-C,O),(B,O+C),(B,700))]);g('V',[[(0,700),(118,700),(200,190),(282,700),(400,700),(262,0),(138,0)]]);g('W',up(em),480);g('Y',[rect(145,0,255,330),[(0,700),(124,700),(255,330),(145,330)],[(400,700),(276,700),(145,330),(255,330)]]);g('Z7',[rect(0,590,400,700),[(268,592),(400,592),(150,0),(18,0)]]);D['Z']=(D['Z'][0]+[rect(18,0,400,108)],400)
g('1',[rect(110,0,220,700),[(0,520),(0,640),(112,700),(112,580)]],220);g('2',[line((A,T-120),(A,T-C),(A+C,T),(B-C,T),(B,T-C),(B,M+30),(A+20,O+40)),rect(0,0,400,108)]);g('6',[line((B,T-110),(B,T-C),(B-C,T),(A+C,T),(A,T-C),(A,O+C),(A+C,O),(B-C,O),(B,O+C),(B,M+10-C),(B-C,M+10),(K,M+10))]);D['9']=(mir(up(D['6'][0]),400),400);g('8',[line((200-G,T),(A+C,T),(A,T-C),(A,M+C),(A+C-10,M),(A,M-C),(A,O+C),(A+C,O),(200-G,O))]);D['8']=(D['8'][0]+mir(D['8'][0],400)+[rect(A+C,M-50,400-A-C,M+50)],400)
g('-',[rect(20,300,280,400)],300);g('.,',[rect(0,0,110,110)],110);g(':',[rect(0,80,110,190),rect(0,400,110,510)],110);g('?',[line((A,T-110),(A,T-C),(A+C,T),(B-C,T),(B,T-C),(B,M+C),(200,M-40),(200,190)),rect(145,0,255,110)]);g('!',[rect(0,190,110,700),rect(0,0,110,110)],110);g('/',[[(0,0),(110,0),(300,700),(190,700)]],300);D[' ']=([],210)
def worn(ch,P):
    '''the pieces of a letter as one outline whose edges are rubbed: a fine roughness everywhere, small chips here and there, never a hole in the middle'''
    rnd=random.Random(ord(ch)*7919);u=unary_union([Polygon(p).buffer(1.2,join_style=2) for p in P]);out=[]
    for q in (u.geoms if hasattr(u,'geoms') else [u]):
        q=q.simplify(1.5)
        for ring,hole in [(q.exterior,False)]+[(h,True) for h in q.interiors]:
            p=list(ring.coords)[:-1];n=len(p);L=ring.length;ccw=ring.is_ccw;chips=[]
            for _ in range(int(L/230)):chips.append((rnd.uniform(0,L),rnd.uniform(9,24),rnd.uniform(5,13)))      # where, half width, how deep
            o=[];s0=0
            for i in range(n):
                a,b=p[i],p[(i+1)%n];l=math.hypot(b[0]-a[0],b[1]-a[1]);k=max(1,round(l/26));nx,ny=-(b[1]-a[1])/l,(b[0]-a[0])/l   # to the left of the way
                if ccw==hole:nx,ny=-nx,-ny
                for j in range(k):
                    t=j/k;s1=s0+l*t;d=rnd.uniform(0,3.6) if j else rnd.uniform(0,3)
                    for c,w,h in chips:d=max(d,h*max(0,1-abs(s1-c)/w)**.6)
                    o.append((a[0]+(b[0]-a[0])*t+nx*d,a[1]+(b[1]-a[1])*t+ny*d))
                s0+=l
            if (sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(o,o[1:]+o[:1]))>0)!=hole:o=o[::-1]      # outlines one way round, holes the other
            out.append(o)
    return out
def font():
    names=['.notdef']+[f'u{ord(q):04X}' for q in D];cm={ord(q):f'u{ord(q):04X}' for q in D};cm.update({ord(q.lower()):f'u{ord(q):04X}' for q in D if q.lower()!=q})
    gl,mt={'.notdef':TTGlyphPen(None).glyph()},{'.notdef':(400,0)}
    for q,(P,w) in D.items():
        pen=TTGlyphPen(None)
        for p in worn(q,P) if P else []:
            pen.moveTo(tuple(map(round,p[0])));[pen.lineTo(tuple(map(round,a))) for a in p[1:]];pen.closePath()
        n=f'u{ord(q):04X}';gl[n]=pen.glyph();mt[n]=(w+72,36)
        if P:gl[n].flags[0]|=0x40 if hasattr(gl[n],'flags') else 0
    fb=FontBuilder(1000,isTTF=True);fb.setupGlyphOrder(names);fb.setupCharacterMap(cm);fb.setupGlyf(gl)
    fb.setupHorizontalMetrics({n:(mt[n][0],getattr(gl[n],'xMin',0)+36 if n!='.notdef' else 0) for n in names});
    for n in names:
        if n!='.notdef' and gl[n].numberOfContours:gl[n].coordinates.translate((36,0));gl[n].recalcBounds(None)
    fb.setupHorizontalHeader(ascent=880,descent=-160);fb.setupNameTable({'familyName':'Gate Stencil','styleName':'Regular'});fb.setupOS2(sTypoAscender=880,sTypoDescender=-160,usWinAscent=880,usWinDescent=170,sCapHeight=700);fb.setupPost()
    fb.save(f'{UI}/stencil.ttf');fb.font.flavor='woff2';fb.save(f'{UI}/stencil.woff2')
font()
# ---- paint: 1 where the scanned coat still holds, 0 where it is rust
t=Image.open('public/assets/zone/tex/rusty_metal_04_d.webp').convert('RGB');a=np.asarray(t,float)/255
hold=a[...,2]-a[...,0]*.55;hold=(hold-hold.min())/(hold.max()-hold.min());lum=a.mean(2)
def field(f,w,h,k,ox=0,oy=0):
    im=Image.fromarray((np.roll(f,(oy,ox),(0,1))*255).astype('uint8'));n=max(1,round(1024*k));im=im.resize((n,n),Image.LANCZOS);r=Image.new('L',(w,h))
    for x0 in range(0,w,n):
        for y0 in range(0,h,n):r.paste(im,(x0,y0))
    return np.asarray(r,float)/255
step=lambda v,a,b:np.clip((v-a)/(b-a),0,1)
def save(rgb,al,n,q=88):Image.fromarray(np.dstack([np.clip(rgb,0,1)*255,np.clip(al,0,1)[...,None]*255]).astype('uint8'),'RGBA').save(f'{OUT}/{n}.webp',quality=q,alpha_quality=82,method=6)
def logo():
    w,h=1130,470;m=Image.new('L',(w*2,h*2));d=ImageDraw.Draw(m);f=ImageFont.truetype(f'{UI}/stencil.ttf',1120);d.text((20,int(-(.88-.70)*1120)+20),'100',font=f,fill=255);x=d.textlength('100',font=f)
    f2=ImageFont.truetype(f'{UI}/stencil.ttf',430);d.text((int(x)+60,20+784-301-int((.88-.70)*430)),'GATE',font=f2,fill=255)
    g=np.asarray(m.resize((w,h),Image.LANCZOS),float)/255;y=np.linspace(0,1,h)[:,None]
    n=field(hold,w,h,.72,0,300)*.52+field(hold,w,h,.31,200,80)*.34+.06+.05*(np.arange(w)[None,:]>690)                       # coarse flakes and fine ones
    rub=step(y,.52,.86)**1.6*.40                                                             # the lower edge is worn away
    keep=step(n-rub,.235,.265);b=np.asarray(Image.fromarray((g*255).astype('uint8')).filter(ImageFilter.GaussianBlur(3)),float)/255
    al=step(b+(field(hold,w,h,.2,50)-.4)*.5,.42,.58)*keep                                   # an edge sprayed through tin, not cut
    drip=np.zeros((h,w))
    rng=np.random.default_rng(7);base=int(20/2+392)
    for x0 in(118,206,400,474,664,772,1052):
        if g[base-6:base-1,x0-3:x0+4].mean()<.6 or keep[base-30:base-4,x0-3:x0+4].mean()<.25:continue
        l=int(rng.integers(26,74));wd=rng.uniform(2.2,4.2);yy=np.arange(h)[:,None];xx=np.arange(w)[None,:];c0=x0+np.sin(yy/23+x0)*1.2;drip=np.maximum(drip,step(wd*(1-.45*step(yy,base-20,base+l))-abs(xx-c0),0,1)*((yy>base-60)&(yy<base+l)))
    al=np.maximum(al,drip*.62*step(field(hold,w,h,.31,200,80),.12,.3));tone=.78+.30*field(lum,w,h,.31,200,80);c=np.array([0xd8,0xd0,0xb8])/255
    save(c*tone[...,None]*(1-.10*step(y,.4,1))[...,None],al,'logo')
def strokes():
    c=np.array([0x7a,0x21,0x17])/255
    for k in range(4):
        w,h=1000,150;fray=(1,1.5,.8,1.25)[k];rng=np.random.default_rng(20+k);yy,xx=np.mgrid[0:h,0:w].astype(float);u=xx/w
        mid=h*.5+(14*np.sin(u*2.2+k*1.7)+5*np.sin(u*7+k))*(1 if k%2 else -1)*.55;hw=(h*.36)*(1-.10*np.sin(u*3+k))*np.clip((u+.02)/.03,.55,1)
        v=(yy-mid)/hw                                                     # -1..1 across the brush
        br=np.interp(v.ravel()*60+60,np.arange(-20,141),np.convolve(rng.random(161+4),np.ones(3)/3,'valid')[:161]).reshape(v.shape)   # hairs of the brush
        end=.70+.26*br+.03*np.sin(k*2+v*4);start=.010+.028*np.interp(v.ravel()*20+20,np.arange(-10,51),rng.random(61)).reshape(v.shape)
        dry=step(u,(.42,.22,.55,.32)[k],.98);grain=field(hold,w,h,.40,137*k,211*k)*.6+field(lum,w,h,.22,90*k,40*k)*.4
        al=step(1-abs(v)+(br-.5)*.30*fray,0,.06)*step(end-u,0,.05)*step(u-start,0,.008)*step(br*.75+grain*.75-dry*.72,.10,.26)
        save(c*(.72+.42*br+.18*grain)[...,None],al*.96,f'stroke{k+1}',84)
    # one line under a word and a tick, the same brush but thin
    w,h=1000,70;im=Image.new('L',(w*2,h*2));d=ImageDraw.Draw(im)
    P=[(20+i*9.6*2,70+10*math.sin(i*.09)+5*math.sin(i*.31)-i*.12) for i in range(100)]
    for i in range(99):d.line([P[i],P[i+1]],fill=255,width=int(25-9*abs(math.sin(i*.05+.4))))
    P=[(1900-i*17,100+6*math.sin(i*.12)-i*.18) for i in range(92)]
    for i in range(91):d.line([P[i],P[i+1]],fill=235,width=int(17-7*abs(math.sin(i*.07))))
    m=np.asarray(im.resize((w,h),Image.LANCZOS),float)/255;save(np.ones((h,w,1))*c*1.25,m*step(field(lum,w,h,.3),.05,.22),'under',84)
    im=Image.new('L',(256,256));d=ImageDraw.Draw(im);P=[(38,128),(62,150),(92,206),(104,214),(128,160),(168,92),(226,26)]
    for i in range(6):
        for j in range(40):
            q=j/40;x0=P[i][0]*(1-q)+P[i+1][0]*q;y0=P[i][1]*(1-q)+P[i+1][1]*q;r0=11-1.1*(i+q)+(2 if i==2 else 0);d.ellipse([x0-r0,y0-r0*.9,x0+r0,y0+r0*.9],fill=255)
    m=np.asarray(im.filter(ImageFilter.GaussianBlur(1.2)),float)/255;save(np.ones((256,256,1))*np.array([0xd8,0xd0,0xb8])/255,step(m,.3,.7)*step(field(lum,256,256,.3,80,60),.08,.2),'tick',84)
    # wear for the letters of the list: a tile laid over them as a mask
    n=field(hold,512,512,.5)*.55+field(lum,512,512,.5)*.45;v=.45+.55*step(n,.17,.34);Image.fromarray(np.dstack([np.full((512,512,3),255.),v*255]).astype('uint8'),'RGBA').resize((384,384)).save(f'{OUT}/wear.webp',quality=40,alpha_quality=45,method=6)
def paper():
    # a leaf torn out of a squared pad: old paper, ruled in pencil grey, holes along the top, a brown ring
    w,h=900,1240;p=np.asarray(Image.open('public/assets/zone/tex/damaged_plaster_d.webp').convert('L'),float)/255;yy,xx=np.mgrid[0:h,0:w].astype(float);rng=np.random.default_rng(4)
    n=field(p,w,h,2.6,300,500);n=np.asarray(Image.fromarray((n*255).astype('uint8')).filter(ImageFilter.GaussianBlur(22)),float)/255;f=field(lum,w,h,.6)
    fib=np.asarray(Image.fromarray((rng.random((h,w))*255).astype('uint8')).filter(ImageFilter.GaussianBlur(1)),float)/255
    v=.80+.26*(n-n.mean())+.05*(f-f.mean())+.10*(fib-.5)
    e=np.minimum(np.minimum(xx,w-xx),np.minimum(yy,h-yy));v-=.20*np.exp(-e/46)*(.6+.8*n)
    for q in(.335,.668):v+=.030*np.exp(-((yy/h-q-.0012*np.sin(xx/160))*h/1.6)**2)-.055*np.exp(-((yy/h-q)*h-5)**2/50.)
    grid=np.maximum((xx%42<1.5)&(xx>30),(yy%42<1.5)&(yy>96));v-=.055*grid*(.5+fib*.6)
    r=np.hypot(xx-690,(yy-1010)*1.03);v-=.085*np.exp(-((r-92-3*np.sin(np.arctan2(yy-1010,xx-690)*3))/4.5)**2)*(.35+.9*n)+.018*(r<90)
    edge=lambda c,k:np.interp(np.arange(c),np.linspace(0,c,c//k),rng.random(c//k))
    top=16+11*edge(w,9)+5*edge(w,3);al=step(yy-top[None,:],0,1.6)*step(xx-2-2*edge(h,30)[:,None],0,1.5)*step(w-3-2*edge(h,26)[:,None]-xx,0,1.5)*step(h-3-2*edge(w,30)[None,:]-yy,0,1.5)
    for x0 in range(36,w,42):al*=step(np.hypot(xx-x0,yy-40)-8.5,0,1.5)
    save(np.array([0xd8,0xd0,0xb8])/255*v[...,None],al,'paper',72)
if '--all' in sys.argv:logo();strokes();paper()
if '--keep' not in sys.argv:os.remove(f'{UI}/stencil.ttf')
