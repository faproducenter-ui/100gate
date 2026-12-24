"""Furniture of the institute. blender -b -P scripts/art/loop/rooms.py -- desk|ctable|shelf|folders|cabinet|cot|lamp [picture dir]
Each stands on z = 0 with its middle at the origin (the lamp hangs from it), the front looks at -Y."""
import sys,os,math
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
PI=math.pi;a=sys.argv[sys.argv.index('--')+1:];what=a[0];shots=a[1] if len(a)>1 else None;FR=(PI/2,0,0)

def desk():
    """an office desk 150 x 72 cm: a drawer pedestal on the right, one drawer not quite shut"""
    top=veneer('top',0x2c1a0e,0x6b4527,.30,1);side=veneer('side',0x2a180d,0x5f3d22,.36,5,(1,1,.045));front=veneer('front',0x2e1b0f,0x6e4829,.34,9);st=metal('st',0x8c8d88,.36,.9,0x3a2a1c,3);black=plastic('black',0x1b1b19,.6,5);P=[];add=lambda *p,**k:P.append(solid('desk',*p,**k))
    add(lambda:box_bm(1.50,.72,.030),top,(0,0,.7475),r=.004,seg=3);add(lambda:box_bm(.42,.60,.64),side,(.50,.01,.40),r=.003,lo_r=0);add(lambda:box_bm(.40,.58,.082),black,(.50,.01,.041),r=.003,lo_r=0)
    add(lambda:box_bm(.026,.66,.732),side,(-.70,0,.366),r=.003,lo_r=0);add(lambda:box_bm(.98,.018,.42),side,(-.20,.29,.52),r=.002,lo_r=0)
    for i,(o,h) in enumerate(((0,.245),(.028,.185),(0,.165))):
        z=.092+h/2+(0,.253,.446)[i];hz=z+h*.18
        add(lambda:box_bm(.404,.018+o,h-.006),front,(.50,-.299-o/2,z),r=.002,lo_r=0)
        hp=[(.44,-.306-o,hz),(.44,-.326-o,hz),(.56,-.326-o,hz),(.56,-.306-o,hz)];add(lambda:tube_bm(hp,.0045,12),st,r=0,lo_make=lambda:tube_bm(hp,.0045,4))
    P[-2].hi.append(extra(cyl_bm(.0085,.004,24),st,(.50,-.3095,.700),FR));P[-2].hi.append(extra(box_bm(.0016,.002,.007),black,(.50,-.3118,.700)))
    return build('desk',P,2048),(-.9,-1.9,1.0)

def ctable():
    """a canteen table 220 x 75 cm: laminate with a tin edge on steel tubes"""
    lam=plastic('lam',0x8d9285,.30,3,3.,0x5d5442,.2);tin=metal('tin',0x9b9c96,.36,1.,0x3a2a1c,3);leg=paint('leg',0x3d4743,1.,1.2,.5,.004,7,.4);rub=plastic('rub',0x181816,.8,5);P=[];add=lambda *p,**k:P.append(solid('ctable',*p,**k))
    add(lambda:box_bm(2.19,.74,.026),lam,(0,0,.747),r=.002,lo_r=0)
    for s in(-1,1):add(lambda:box_bm(2.20,.006,.030),tin,(0,s*.372,.7465),r=.0018,lo_r=0);add(lambda:box_bm(.006,.75,.030),tin,(s*1.097,0,.7465),r=.0018,lo_r=0)
    for s in(-1,1):
        add(lambda:box_bm(1.96,.022,.040),leg,(0,s*.29,.712),r=.002,lo_r=0);add(lambda:box_bm(.022,.58,.040),leg,(s*.98,0,.712),r=.002,lo_r=0)
        for k in(-1,1):
            q=[(s*.96,k*.28,.725),(s*1.03,k*.325,.018)];add(lambda:tube_bm(q,.0155,20),leg,r=0,lo_make=lambda:tube_bm(q,.0155,8));add(lambda:cyl_bm(.0195,.032,24),rub,(s*1.031,k*.3255,.016),r=.003,lo_r=0,lo_make=lambda:cyl_bm(.0195,.032,8))
        q=[(s*1.006,-.31,.26),(s*1.006,.31,.26)];add(lambda:tube_bm(q,.009,16),leg,r=0,lo_make=lambda:tube_bm(q,.009,6))
    return build('ctable',P,2048),(.8,-1.9,1.1)

def shelf():
    """steel shelving 170 x 40 x 205 cm of perforated angle"""
    st=paint('st',0x6d736c,1.,1.2,.5,.005,3,.6);bolt=metal('bolt',0x8c8d88,.42,1.,0x3a2614,5);hole=plastic('hole',0x0c0c0b,.9,7);P=[];add=lambda *p,**k:P.append(solid('shelf',*p,**k))
    for x in(-1,1):
        for y in(-1,1):
            def ang():return join([(lambda b:(bmesh.ops.translate(b,verts=b.verts,vec=(x*.835,y*.198,1.025)),b)[1])(box_bm(.034,.004,2.05)),(lambda b:(bmesh.ops.translate(b,verts=b.verts,vec=(x*.850,y*.183,1.025)),b)[1])(box_bm(.004,.034,2.05))])
            add(ang,st,r=.0008,lo_r=0,hi=[extra(cyl_bm(.0042,.0052,10),hole,(x*.832,y*.198,.06+i*.075),FR) for i in range(27)])
    for i in range(5):
        def tray():return join([box_bm(1.692,.392,.003)]+[(lambda b:(bmesh.ops.translate(b,verts=b.verts,vec=(0,s*.1945,-.015)),b)[1])(box_bm(1.692,.003,.030)) for s in(-1,1)])
        z=.1085+i*.47;add(tray,st,(0,0,z),r=.0008,lo_r=0,hi=[screw(bolt,(x*.832,-.2005,z-.016),.0055,slot=i+x) for x in(-1,1)])
    for s in(-1,1):
        L=math.hypot(1.66,.94);add(lambda:box_bm(L,.003,.022),st,(0,.2015,1.52),(0,s*math.atan2(.94,1.66),0),r=.0006,lo_r=0)
    return build('shelf',P,2048),(.8,-2.,.7)

def folders():
    """archive files 6.5 x 25 x 30 cm in four colours, nodes f1..f4: a cloth spine, a pasted label, a finger hole"""
    P=[];paper=plastic('paper',0xb0a585,.85,8,.5,0x6b5f48,.2);inkd=ink('inkd',0x1f1a14,.7,.35,0xb0a585,2,.4);hole=plastic('hole',0x0c0c0b,.9,7);ring=metal('ring',0x9b9c96,.4,1.,0x3a2a1c,3,.4);edge=plastic('edge',0xa39a80,.9,4,.4)
    for i,(c,t) in enumerate(((0x66543a,'ДЕЛО № 14'),(0x46543f,'СМЕНЫ 1987'),(0x4a3a2c,'ДЕЛО № 100'),(0x6b3a2c,'ЖУРНАЛ 03'))):
        m=cloth(f'c{i}',c,i*3,.6);x=i*.0;P.append(solid(f'f{i+1}',lambda:box_bm(.065,.25,.30),m,r=.004,lo_r=0,hi=[extra(box_bm(.044,.0012,.100),paper,(0,-.1252,.052)),extra(text_bm(t,.0135,.0002),inkd,(.006,-.1262,.052),(PI/2,-PI/2,0)),extra(box_bm(.0008,.0012,.086),inkd,(-.010,-.1256,.052)),extra(cyl_bm(.0125,.0016,28),ring,(0,-.1250,-.085),FR),extra(cyl_bm(.0095,.0020,28),hole,(0,-.1252,-.085),FR),extra(box_bm(.054,.236,.0010),edge,(0,.006,.1502))]))
    f=build('folders',P,1024,cage=.002,ray=.006);return [f[0]],f,(.6,-2.,.6)

def cabinet():
    """a computer cabinet 84 x 68 x 195 cm: a lamp field under glass, louvres, a door with a handle"""
    body=paint('body',0x868d80,.7,.9,.5,.006,1,.8);dark=paint('dark',0x2a2d29,.7,1.,.5,.005,7,.8);black=plastic('black',0x121311,.35,5);st=metal('st',0x9b9c96,.36,.9,0x3a2a1c,3);white=ink('white',0xc4bc9e,.6,.5,0x2a2d29,2);plate=metal('plate',0x8b897e,.40,1.,0x35291a,6)
    lens=[plastic(f'l{i}',c,.25,i,.5,0x5a5244,.2) for i,c in enumerate((0x5d1a12,0x8f8150,0x2b2f28))];P=[];add=lambda *p,**k:P.append(solid('cabinet',*p,**k));r=random.Random(5);F=-.33
    add(lambda:box_bm(.80,.62,.070),dark,(0,0,.035),r=.003,lo_r=0);add(lambda:box_bm(.84,.66,1.88),body,(0,0,1.01),r=.006,dent=.0020)
    lamps=[extra(cyl_bm(.0062,.006,14),lens[0 if (q:=r.random())<.15 else 1 if q<.4 else 2],(-.3025+c*.055,F-.0155,1.845-w*.050),FR) for w in range(4) for c in range(12)]
    add(lambda:box_bm(.74,.014,.235),dark,(0,F-.006,1.770),r=.003,lo_r=0,hi=lamps+[extra(box_bm(.70,.0012,.0016),white,(0,F-.0136,1.820-w*.050)) for w in range(3)])
    add(lambda:box_bm(.76,.012,1.42),body,(0,F-.005,.905),r=.004,hi=[extra(box_bm(.60,.012,.010),black,(0,F-.0085,1.50-i*.030)) for i in range(12)]+[extra(box_bm(.60,.010,.010),body,(0,F-.0125,1.512-i*.030),(.5,0,0)) for i in range(12)]+[extra(text_bm('ЕС-1035',.030,.0004),white,(-.22,F-.0125,1.585),FR)])
    hp=[(.335,F-.010,.96),(.335,F-.045,.97),(.335,F-.045,1.10),(.335,F-.010,1.11)];add(lambda:tube_bm(hp,.0065,14),st,r=0,lo_make=lambda:tube_bm(hp,.0065,5))
    add(lambda:box_bm(.12,.002,.05),plate,(.20,F-.0125,1.585),r=.0006,lo_r=0,hi=[extra(text_bm('ИНВ. 0312',.017,.0003),black,(.20,F-.0140,1.585),FR)])
    return build('cabinet',P,2048),(.8,-2.,.5)

def cot():
    """an iron bed 82 x 192 cm with a thin striped mattress and a grey pillow; the head is at +Y"""
    pipe=paint('pipe',0x7c8078,1.1,1.3,.45,.004,3,.4);sp=metal('sp',0x6b665c,.5,1.2,0x3a2212,5);mat=cloth('mat',0x6e6751,3);pil=cloth('pil',0x86826f,8);P=[];add=lambda *p,**k:P.append(solid('cot',*p,**k))
    for s,h in((1,.95),(-1,.72)):
        q=[(-.40,s*.95,0),(-.40,s*.95,h-.06),(-.385,s*.95,h-.02),(-.34,s*.95,h),(.34,s*.95,h),(.385,s*.95,h-.02),(.40,s*.95,h-.06),(.40,s*.95,0)];add(lambda:tube_bm(q,.0185,20),pipe,r=0,lo_make=lambda:tube_bm(q,.0185,8))
        for x in(-.20,0,.20):
            w=[(x,s*.95,.37),(x,s*.95,h)];add(lambda:tube_bm(w,.008,14),pipe,r=0,lo_make=lambda:tube_bm(w,.008,5))
        w=[(-.40,s*.95,.37),(.40,s*.95,.37)];add(lambda:tube_bm(w,.012,14),pipe,r=0,lo_make=lambda:tube_bm(w,.012,6))
    for s in(-1,1):add(lambda:box_bm(.030,1.88,.036),pipe,(s*.395,0,.365),r=.003,lo_r=0)
    add(lambda:join([(lambda b:(bmesh.ops.translate(b,verts=b.verts,vec=(0,-.90+i*.075,0)),b)[1])(box_bm(.77,.006,.004)) for i in range(25)]),sp,(0,0,.368),r=0,lo_make=lambda:box_bm(.77,1.86,.006))
    def soft(w,l,h,n,m,sag,seed):
        def f():
            b=bmesh.new();bmesh.ops.create_cube(b,size=1);bmesh.ops.subdivide_edges(b,edges=b.edges,cuts=n,use_grid_fill=True);r=random.Random(seed);ph=[r.random()*6 for _ in range(4)]
            for v in b.verts:
                x,y,z=v.co*2;k=(1-abs(x)**5*.55)*(1-abs(y)**(5*m)*.55);v.co.x=x*w/2*(1-.03*abs(z));v.co.y=y*l/2*(1-.015*abs(z));v.co.z=z*h/2*k+(.012*math.sin(x*4+ph[0]+y*3)+.010*math.sin(y*9*m+ph[1]))*(z>0)-(sag*math.exp(-(y*2.2)**2-(x*1.4)**2) if z>0 else 0)
            return b
        return f
    add(soft(.80,1.86,.11,20,2,.030,3),mat,(0,0,.430),r=0,lo_make=soft(.80,1.86,.11,7,2,.030,3));add(soft(.56,.36,.12,18,1,.035,7),pil,(.03,.70,.535),(-.10,0,.07),r=0,lo_make=soft(.56,.36,.12,6,1,.035,7))
    return build('cot',P,2048,cage=.010,ray=.03),(-1.2,-1.8,1.2)

def lamp():
    """a ceiling lamp for two tubes, 124 cm, hanging down from z = 0; nodes lamp and tube (one tube with its caps, along X, its middle at its origin)"""
    tin=paint('tin',0x9a9c94,.8,1.1,.5,.004,3,.5);white=paint('white',0xb4b3a6,.4,.6,.45,.004,5,.5);sock=plastic('sock',0xa59f8a,.5,7,.4);glass=plastic('glass',0xb9bab4,.14,9,.6,0x4a4438,.1);cap=metal('cap',0x9b9c96,.34,1.,0x3a2a1c,4,.4);P=[]
    def tray():
        b=box_bm(1.24,.150,.055)
        for v in b.verts:
            if v.co.z>0:v.co.y*=.55
        return b
    P.append(solid('lamp',tray,tin,(0,0,-.0275),r=.002,lo_r=0,dent=.0006));P.append(solid('lamp',lambda:box_bm(1.20,.140,.004),white,(0,0,-.0560),r=.001,lo_r=0,hi=[screw(cap,(x*.42,0,-.0585),.006,(PI,0,0)) for x in(-1,1)]))
    for x in(-1,1):
        for y in(-.035,.035):P.append(solid('lamp',lambda:box_bm(.014,.030,.052),sock,(x*.596,y,-.082),r=.004,lo_r=0))
    P.append(solid('tube',lambda:cyl_bm(.0165,1.140,24),glass,(0,0,0),(0,PI/2,0),r=0,lo_make=lambda:cyl_bm(.0165,1.140,10)))
    for x in(-1,1):P.append(solid('tube',lambda:cyl_bm(.0172,.022,24),cap,(x*.576,0,0),(0,PI/2,0),r=.0015,lo_r=0,lo_make=lambda:cyl_bm(.0172,.022,10)))
    f=build('lamp',P,1024);return [o for o in f if o.name=='lamp'],f,(.6,-1.6,-.9)

reset();r=globals()[what]();show,every=(r[0],r[0]) if len(r)==2 else r[:2]
if shots:
    for o in every:o.hide_render=o not in show
    os.makedirs(shots,exist_ok=True);picture(show,f'{shots}/{what}-1.jpg',view=r[-1])
