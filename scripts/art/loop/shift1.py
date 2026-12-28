"""Things of the first shift (docs/specs/GATE-100-HORROR.md, sections 4, 5, 7, 8). blender -b -P scripts/art/loop/shift1.py -- porch|keybox|thermos|counter [picture dir]
The wall is y = 0, the player looks from -Y, Z is up, metres."""
import sys,os,math
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
PI=math.pi;a=sys.argv[sys.argv.index('--')+1:];what=a[0];shots=a[1] if len(a)>1 else None;FR=(PI/2,0,0)
def torus(R,r,seg,cs):
    b=bmesh.new();v=[[b.verts.new(((R+r*math.cos(q))*math.cos(p),(R+r*math.cos(q))*math.sin(p),r*math.sin(q))) for q in(math.tau*j/cs for j in range(cs))] for p in(math.tau*i/seg for i in range(seg))]
    for i in range(seg):
        for j in range(cs):b.faces.new((v[i][j],v[(i+1)%seg][j],v[(i+1)%seg][(j+1)%cs],v[i][(j+1)%cs]))
    return b
def bend(p,n):
    o=[];p=[Vector(x) for x in p]
    for i in range(len(p)-1):
        a,b,c,d=(p[max(0,min(len(p)-1,j))] for j in(i-1,i,i+1,i+2))
        for t in(j/n for j in range(n)):o.append(tuple(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3)))
    return o+[tuple(p[-1])]
def frame(w,h,t,d):
    """a flat frame in the XZ plane: outer w x h, t wide, d thick"""
    return cut(box_bm(w,d,h),[box_bm(w-2*t,d*3,h-2*t)])

def porch():
    """beside the entrance: nodes shelf (z 0 = its upper face; the box the leads come out of above it), off0/off1 and on0/on1 (the same clamp hanging, and sitting on the
    accumulator of carengine.glb that stands on the shelf with its middle at (0,-.150)), bell (origin: the middle of its plate) and press (its button), lamp (over the door) and glass"""
    cream=paint('cream',0x9d957b,1.05,1.2,.55,.008,1);dark=paint('dark',0x33372f,1.,1.4,.6,.007,7);steel=metal('steel',0x8c8d88,.42,1.,0x3a2a1c,3);black=plastic('black',0x191817,.5,5);bake_=plastic('bake',0x2a1812,.34,8,.6,0x5a4a3a,.7);red=plastic('red',0x7c1a12,.38,2,.5,0x5a4a3a,.9)
    lead=metal('lead',0x6f7072,.55,.8,0x2b2a28,6);wr=plastic('wr',0x6e1d14,.55,3,.5);wk=plastic('wk',0x1a1a19,.55,4,.5);white=ink('white',0xc4bc9e,.65,.7,0x33372f,1);inkd=ink('inkd',0x1f1a14,.6,.6,0x9c937a,2);milk=plastic('milk',0xc9c2a6,.30,9,1.,0x7a6c4c,.2)
    P=[];add=lambda *p,**k:P.append(solid(*p,**k))
    # a shelf of angle iron and sheet, wide enough for the accumulator; it is stencilled what stands there
    add('shelf',lambda:box_bm(.40,.31,.006),dark,(0,-.157,-.003),r=.0015,lo_r=0,hi=[screw(steel,(x,-.03,.0005),.004,(0,0,0),x*9) for x in(-.17,.17)]);add('shelf',lambda:box_bm(.404,.005,.034),dark,(0,-.3125,-.012),r=.0014,lo_r=0,hi=[extra(text_bm('ЗВОНОК  12 В',.020,.0003),white,(0,-.3154,-.012),FR)])
    for x in(-.16,.16):
        add('shelf',lambda:box_bm(.030,.005,.235),dark,(x,-.0025,-.125),r=.001,lo_r=0,hi=[screw(steel,(x,-.0052,z),.0048,slot=z*40+x) for z in(-.035,-.215)]);add('shelf',lambda:outline([(0,0),(.012,0),(.262,.196),(.262,.214),(.250,.214),(0,.018)],.005),dark,(x,-.005,-.222),(0,0,-PI/2),r=.0008,lo_r=0)
    # the junction box and the pipe with the wires going up to the lamp
    add('shelf',lambda:box_bm(.130,.052,.100),cream,(.075,-.026,.330),r=.006,dent=.0006,hi=[screw(steel,(.075+sx*.052,-.0525,.330+sz*.038),.0036,slot=sx+sz*2) for sx in(-1,1) for sz in(-1,1)]+[extra(text_bm('+     –',.026,.0003),inkd,(.075,-.0524,.318),FR)])
    for x in(.045,.105):add('shelf',lambda:cyl_bm(.0085,.018,20),black,(x,-.026,.272),r=.002,lo_make=lambda:cyl_bm(.0085,.018,8),lo_r=0)
    add('shelf',lambda:cyl_bm(.009,.64,20),steel,(.075,-.014,.70),r=0,lo_make=lambda:cyl_bm(.009,.64,8),hi=[extra(cyl_bm(.0125,.022,18),steel,(.075,-.014,z)) for z in(.395,.72)]);add('shelf',lambda:box_bm(.040,.004,.014),steel,(.075,-.0235,.60),r=.001,lo_r=0)
    # the clamps: posts of the accumulator are at (.050,-+.088,.188) from its middle; plus is the near one
    AY=-.150
    for i,(y,m,x0) in enumerate(((-.088,wr,.045),(.088,wk,.105))):
        def clamp(n,c,rx,ry):
            P.append(solid(n,lambda:torus(.0135,.0055,24,8),lead,c,(rx,ry,0),r=0,lo_make=lambda:torus(.0135,.0055,12,4)))
            v=Matrix.Rotation(ry,3,'Y')@Matrix.Rotation(rx,3,'X')@Vector((.024,0,0));P.append(solid(n,lambda:box_bm(.030,.014,.012),lead,tuple(Vector(c)+v),(rx,ry,0),r=.002,lo_r=.001,hi=[screw(steel,tuple(Vector(c)+v*1.1+Vector((0,-.0075,0))),.0030)]));return Vector(c)+v*1.6
        on=clamp(f'on{i}',(.050,AY+y,.190),0,0);P.append(solid(f'on{i}',lambda:tube_bm(bend([(x0,-.026,.264),(x0+.012,-.036,.236),(.128,AY+y*.9+.02*(1-i),.235),tuple(on)],7),.0055,12),m,r=0,lo_make=lambda:tube_bm(bend([(x0,-.026,.264),(x0+.012,-.036,.236),(.128,AY+y*.9+.02*(1-i),.235),tuple(on)],3),.0055,6)))
        # hanging: down along the wall beside the place of the accumulator
        hx=.140+.034*i;hz=.075-.030*i;off=clamp(f'off{i}',(hx,-.012,hz),PI/2,-PI/2+.10);T=[(x0,-.026,.264),(x0+.006,-.030,.236),(hx-.006,-.030,.190),(hx+.002,-.020,.140),tuple(off)];P.append(solid(f'off{i}',lambda:tube_bm(bend(T,7),.0055,12),m,r=0,lo_make=lambda:tube_bm(bend(T,3),.0055,6)))
    # the bell push: a turned bakelite rose on a tin plate, the word enamelled above
    add('bell',lambda:box_bm(.110,.004,.150),cream,(0,-.002,0),r=.0012,lo_r=0,hi=[screw(steel,(x,-.0045,z),.0036,slot=x*30+z*9) for x in(-.044,.044) for z in(-.064,.064)]+[extra(text_bm('ДЕЖУРНЫЙ',.0165,.0003),inkd,(0,-.0042,.044),FR),extra(text_bm('ДЕРЖАТЬ',.0120,.0003),inkd,(0,-.0042,-.060),FR)])
    ro=[(.0001,.004),(.0130,.004),(.0135,.012),(.0165,.0145),(.0255,.0130),(.0330,.0070),(.0345,.001),(.0345,0)];add('bell',lambda:lathe_bm(ro,56),bake_,(0,-.004,-.008),FR,r=0,lo_make=lambda:lathe_bm(ro,20))
    pr=[(.0001,.0195),(.0070,.0190),(.0105,.0165),(.0112,.0130),(.0112,.003)];add('press',lambda:lathe_bm(pr,40),red,(0,-.004,-.008),FR,r=0,lo_make=lambda:lathe_bm(pr,16))
    # the lamp over the door: a cast base, a milky glass, a wire basket
    ba=[(.0001,0),(.082,0),(.084,.010),(.076,.026),(.066,.030),(.060,.030),(.060,.022),(.0001,.022)];add('lamp',lambda:lathe_bm(ba,56),dark,(0,0,0),FR,r=0,lo_make=lambda:lathe_bm(ba,20),hi=[screw(steel,(.0735*math.cos(q),-.022,.0735*math.sin(q)),.0040,slot=q) for q in(.6,2.7,4.8)])
    gl=[(.056,.024),(.058,.050),(.052,.078),(.036,.098),(.016,.106),(.0001,.107)];add('glass',lambda:lathe_bm(gl,48),milk,(0,0,0),FR,r=0,lo_make=lambda:lathe_bm(gl,18))
    for k in range(4):
        q=PI*k/4;c,s=math.cos(q),math.sin(q);w=[(r*c,-z,r*s) for r,z in((.066,.028),(.067,.060),(.058,.094),(.030,.117),(0,.121),(-.030,.117),(-.058,.094),(-.067,.060),(-.066,.028))];add('lamp',lambda:tube_bm(bend(w,4),.0021,10),steel,r=0,lo_make=lambda:tube_bm(w,.0021,4))
    add('lamp',lambda:torus(.0672,.0021,48,10),steel,(0,-.060,0),FR,r=0,lo_make=lambda:torus(.0672,.0021,20,4))
    f=build('porch',P,1024,cage=.0025,ray=.010,shade=.12,weights={'bell':1.6,'press':1.6,'on0':1.2,'on1':1.2,'off0':1.2,'off1':1.2});d={o.name:o for o in f};d['bell'].location=d['press'].location=(-.34,0,.25);d['lamp'].location=d['glass'].location=(-.34,0,.52);return [o for o in f if o.name not in('on0','on1')],f,(.5,-1.6,.5)

def keybox():
    """a key cabinet in the duty room. Nodes: box (z 0 = its middle, the lid stands open to the left), tag (cardboard on the empty third hook), and key3, which lies flat (lowest face z = 0) elsewhere"""
    grey=paint('grey',0x6f7a70,1.05,1.1,.5,.007,3);inn=paint('inn',0x8f8f80,-.6,.35,.55,.004,4);steel=metal('steel',0x8c8d88,.40,.9,0x3a2a1c,5,.5);brass=metal('brass',0x9a7b42,.38,1.,0x2a2414,6,.5);inkd=ink('inkd',0x1f1a14,.6,.35,0xb9b092,2);white=ink('white',0xc9c2a4,.6,.5,0x6f7a70,3);card=plastic('card',0xa58a5e,.85,7,.4,0x5a4a30,.6);pen=ink('pen',0x1b2238,.6,.1,0xa58a5e,8);string=plastic('string',0x8f8468,.9,9,.3);plate=paint('plate',0xb9b092,.6,.8,.5,.002,9,.3);redp=paint('redp',0x74241b,.8,1.,.45,.002,11,.4)
    P=[];add=lambda *p,**k:P.append(solid(*p,**k));W,H,D=.36,.44,.075
    add('box',lambda:box_bm(W,.004,H),inn,(0,-.002,0),r=0)
    for s in(-1,1):add('box',lambda:box_bm(.004,D,H),grey,(s*(W/2-.002),-D/2,0),r=.0012,lo_r=0);add('box',lambda:box_bm(W,D,.004),grey,(0,-D/2,s*(H/2-.002)),r=.0012,lo_r=0)
    # the lid, thrown wide open on its hinges
    an=-1.98;c=(-W/2-.002,-D,0);R=Matrix.Rotation(an,3,'Z');lid=lambda x,y,z:tuple(Vector(c)+R@Vector((x,y,z)));add('box',lambda:box_bm(W,.005,H),grey,lid(W/2,0,0),(0,0,an),r=.0014,lo_r=0,dent=.0005,hi=[extra(text_bm('КЛЮЧИ',.050,.0004),white,lid(W/2,-.0028,.10),(PI/2,0,an)),extra(cyl_bm(.012,.004,24),steel,lid(W-.03,-.004,0),(PI/2,0,an)),extra(box_bm(.24,.0008,.16),card,lid(W/2,.0032,.06),(0,0,an))]+[extra(text_bm(t,.0125,.0002),inkd,lid(W/2,.0038,.115-i*.021),(PI/2,0,an+PI)) for i,t in enumerate(('1  проходная','2  щитовая','3  ВОРОТА','4  мастерская','5  архив'))])
    for z in(-.15,.15):add('box',lambda:cyl_bm(.0045,.05,16),steel,(-W/2-.002,-D-.001,z),r=0,lo_make=lambda:cyl_bm(.0045,.05,6))
    def hook(x,z):
        w=[(x,-.004,z),(x,-.018,z-.001),(x,-.026,z-.004),(x,-.030,z+.004),(x,-.030,z+.012)];add('box',lambda:tube_bm(bend(w,4),.0017,10),brass,r=0,lo_make=lambda:tube_bm(w,.0017,4))
    hx=[-.125,-.042,.042,.125];hz=[.145,.010,-.125];n=0
    for r_,z in enumerate(hz):
        for x in hx:
            n+=1;hook(x,z);add('box',lambda:cyl_bm(.0125,.0016,28),plate if n!=3 else redp,(x,-.0052,z+.034),FR,r=0,lo_make=lambda:cyl_bm(.0125,.0016,12),hi=[extra(text_bm(str(n),.0150,.0002),inkd if n!=3 else white,(x,-.0062,z+.034),FR)])
    # the keys that nobody has fetched for years
    def keyat(node,at,rz,L=.050,head=.0125,tw=0,flat=False,m=steel):
        """a door key: hanging in the XZ plane by its bow, or lying flat along Y"""
        o=[];o.append((lambda:torus(head,.0021,36,10),lambda:torus(head,.0021,16,5),(0,0,-head),FR));o.append((lambda:cyl_bm(.0031,L,18),lambda:cyl_bm(.0031,L,7),(0,0,-2*head-L/2),(0,0,0)));bit=[(0,0),(.0145,0),(.0145,.0045),(.0095,.0045),(.0095,.0070),(.0145,.0070),(.0145,.0145),(0,.0145)];o.append((lambda:outline(bit,.0026),lambda:outline(bit,.0026),(.0020,0,-2*head-L+.001),(0,0,0)));o.append((lambda:cyl_bm(.0045,.006,18),lambda:cyl_bm(.0045,.006,8),(0,0,-2*head-.002),(0,0,0)))
        for hi_,lo_,p,rt in o:
            M=Matrix.Translation(at)@(Matrix.Rotation(rz,4,'Z') if flat else Matrix.Identity(4))@(Matrix.Rotation(-PI/2,4,'X') if flat else Matrix.Rotation(tw,4,'Y')@Matrix.Rotation(rz,4,'Z'));q=solid(node,hi_,m,p,rt,r=0,lo_make=lo_)
            for x in(q.lo,*q.hi):x.data.transform(M)
            P.append(q)
    for i,(k,l) in enumerate(((0,.050),(1,.058),(4,.046),(6,.054),(9,.050),(11,.060))):keyat('box',(hx[k%4],-.0225,hz[k//4]-.0010),.25*(-1)**i,l,.0125,.05*(-1)**i)
    # on the third hook only a cardboard tag on a string, written by hand
    x,z=hx[2],hz[0];lp=[(x,-.0235,z-.0025),(x-.006,-.024,z-.020),(x-.001,-.025,z-.036),(x+.006,-.024,z-.020),(x,-.0235,z-.0025)];add('tag',lambda:tube_bm(bend(lp,5),.0008,8),string,r=0,lo_make=lambda:tube_bm(bend(lp,2),.0009,4))
    sh=[(-.030,-.036),(.030,-.036),(.030,.026),(.020,.036),(-.020,.036),(-.030,.026)];add('tag',lambda:outline(sh,.0012),card,(x,-.0255,z-.068),(0,.07,0),r=0,hi=[extra(text_bm(t,s,.0002),pen,(x+dx,-.0263,z-.068+dz),(PI/2,.07,0)) for t,s,dx,dz in(('в столо-',.0150,0,.012),('вой',.0150,-.004,-.006),('№ 3',.0110,.012,-.024))])
    # the key itself with its own tin tag on a ring, lying on a table
    keyat('key3',(0,.012,.0052),.0,.064,.0155,flat=True,m=brass);add('key3',lambda:torus(.0125,.0012,40,10),steel,(-.004,.018,.0040),(.10,-.12,0),r=0,lo_make=lambda:torus(.0125,.0012,18,5));add('key3',lambda:cyl_bm(.0185,.0014,40),plate,(-.026,.036,.0012),(.0,-.04,0),r=.0003,lo_r=0,lo_make=lambda:cyl_bm(.0185,.0014,18),hi=[extra(text_bm('3',.026,.0002),redp,(-.026,.0355,.0022),(0,-.04,0))])
    f=build('keybox',P,1024,cage=.0016,ray=.006,shade=.06,weights={'tag':2.,'key3':2.2},shadows=[('key3shadow',('key3',),(-.008,.0,.0003),(.12,.17),False,.03)]);d={o.name:o for o in f};d['key3'].location=(.30,-.05,-.1);return [o for o in f if 'shadow' not in o.name],f,(.35,-1.9,.35)

def thermos():
    """a steel thermos with a cup for a lid, standing; the lowest face is z = 0. Nodes: thermos, cup (its origin is the middle of its lower rim)"""
    blue=paint('blue',0x3c5560,.75,.12,.42,.0030,4,.35);steel=metal('steel',0xa3a49e,.28,.8,0x3a3026,5,.5,(1,1,.05));black=plastic('black',0x1b1b19,.5,5,.6);cream=ink('cream',0xcfc6aa,.5,.6,0x3c5560,1);P=[]
    add=lambda *p,**k:P.append(solid(*p,**k))
    bo=[(.0001,0),(.0360,0),(.0385,.0025),(.0385,.0100),(.0375,.0110),(.0375,.1880),(.0360,.1960),(.0300,.2060),(.0290,.2085),(.0290,.2140),(.0001,.2140)];add('thermos',lambda:lathe_bm(bo,64),blue,r=0,lo_make=lambda:lathe_bm(bo,24),hi=[extra(torus(.0383,.0012,64,8),steel,(0,0,.0108)),extra(torus(.0372,.0012,64,8),steel,(0,0,.1885))]+[extra(text_bm(t,s,.0004),cream,(0,-.0374,z),FR) for t,s,z in(('ЧАЙ',.022,.118),('1 л',.012,.095))])
    st=[(.0001,.2140),(.0215,.2140),(.0225,.2160),(.0225,.2300),(.0205,.2320),(.0001,.2320)];add('thermos',lambda:lathe_bm(st,40),black,r=0,lo_make=lambda:lathe_bm(st,16))
    cu=[(.0320,0),(.0335,.0008),(.0345,.0100),(.0345,.0480),(.0325,.0530),(.0001,.0545)];ci=[(.0320,0),(.0330,.0100),(.0330,.0470),(.0310,.0510),(.0001,.0520)];add('cup',lambda:lathe_bm(cu+ci[::-1],64),steel,(0,0,.2062),r=0,lo_make=lambda:lathe_bm(cu+ci[::-1],24))
    f=build('thermos',P,1024,cage=.0012,ray=.005,shade=.06,pivots={'cup':(0,0,.2062)},shadows=[('shadow',('thermos',),(0,0,.0003),(.17,.17),False,.05)]);return f,f,(.8,-2.0,.7)

def counter():
    """the number of the gate on the wall of the lock: a flap counter behind three windows. Nodes: case (z 0 = its middle; the windows are .086 x .118 at x -.105, 0, .105, their floor at y = -.020), glass stays with the game"""
    dark=paint('dark',0x2c302b,1.,1.2,.55,.008,7);grey=paint('grey',0x596058,1.,1.,.5,.006,3);steel=metal('steel',0x8c8d88,.42,1.,0x3a2a1c,3);black=plastic('black',0x10100f,.6,5);white=ink('white',0xc4bc9e,.65,.6,0x2c302b,1);P=[];add=lambda *p,**k:P.append(solid(*p,**k))
    X=(-.105,0,.105)
    add('case',lambda:cut(box_bm(.400,.080,.230),[moved(box_bm(.086,.070,.118),(x,-.032,-.010)) for x in X]),dark,(0,-.040,0),r=.004,lo_r=0,dent=0,hi=[screw(steel,(sx*.186,-.0805,sz*.100),.0048,slot=sx*2+sz) for sx in(-1,1) for sz in(-1,1)]+[extra(text_bm('ВОРОТА',.026,.0004),white,(0,-.0802,.082),FR)])
    for x in X:add('case',lambda:frame(.100,.132,.007,.007),grey,(x,-.0825,-.010),r=.0014,lo_r=0);add('case',lambda:cyl_bm(.0026,.086,14),steel,(x,-.0290,-.010),(0,PI/2,0),r=0,lo_make=lambda:cyl_bm(.0026,.086,6))
    add('case',lambda:cyl_bm(.010,.30,18),steel,(.12,-.018,.262),r=0,lo_make=lambda:cyl_bm(.010,.30,8))
    f=build('counter',P,1024,cage=.003,ray=.012,shade=.06);return f,f,(.4,-2.0,.4)

reset();r=globals()[what]();show,every=(r[0],r[0]) if len(r)==2 else r[:2];view=r[-1]
if shots:
    for o in every:o.hide_render=o not in show
    os.makedirs(shots,exist_ok=True);picture(show,f'{shots}/{what}-1.jpg',view=view)
