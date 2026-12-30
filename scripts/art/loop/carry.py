"""What he carries: the camera, the telephone with the institute's sensor on it, the cross, the tarpaulin they are laid out on.
blender -b -P scripts/art/loop/carry.py -- cam|scanner|cross|tarp [picture dir]
cam: the lens looks at -Y, it stands on z = 0. scanner and cross: upright, the front looks at -Y, the origin is where the hand holds them. tarp lies on z = 0."""
import sys,os,math,random
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
from mathutils import noise as pn
PI=math.pi;a=sys.argv[sys.argv.index('--')+1:];what=a[0];shots=a[1] if len(a)>1 else None
def rounded(w,h,r,n):
    """a rectangle with round corners, points in the XZ plane"""
    return [(sx*(w/2-r)+r*math.cos(q),sz*(h/2-r)+r*math.sin(q)) for sx,sz,q0 in((1,1,0),(-1,1,PI/2),(-1,-1,PI),(1,-1,PI*1.5)) for q in(q0+PI/2*i/n for i in range(n+1))]

def oldwood(name,along,seed):
    """a slat split off with a knife years ago: the grain stands out, brown and shiny where hands have held it, dirt in the cuts"""
    k=N(name);g=k.noise(230,6,.68,along,seed);f=k.noise(900,3,.6,along,seed+1);big=k.noise(16,5,.6,seed=seed+2);e=k.edge(.0016);cav=k.cavity(.006)
    col=k.mix(k.step(g,.34,.66),lin(0x2a1b10),lin(0x6b4c30));col=k.mix(k.math('MULTIPLY',k.step(f,.50,.70),.55),col,lin(0x170e08));col=k.mix(k.math('MULTIPLY',k.step(big,.44,.68),.55),col,lin(0x2c1c11))
    col=k.mix(k.math('MULTIPLY',e,.45),col,lin(0x8a6a48));col=k.mix(k.math('MULTIPLY',k.step(cav,.10,.7),.8,clamp=True),col,lin(0x0d0805));return k.done(col,k.math('ADD',.40,k.math('MULTIPLY',g,.28)),0,k.math('ADD',k.math('MULTIPLY',g,.8),k.math('MULTIPLY',f,.3)),.00035)
def cross():
    """two slats hacked out with a knife, let into one another and tied with twine; 22 cm, darkened by hands"""
    wd=oldwood('wd',(1,1,.05),4);wx=oldwood('wx',(.05,1,1),9);tw=cloth('tw',0x8a744c,3,.12);P=[];r=random.Random(5)
    def slat(L,w,d,seed,seg,lie=False):
        """cut flats, never quite the same width twice"""
        def f():
            q=random.Random(seed);b=bmesh.new();rings=[]
            for i in range(seg+1):
                t=i/seg;z=(t-.5)*L;k=1 if 0<i<seg else .90;ww=w/2*k*(1+q.uniform(-.09,.09));dd=d/2*k*(1+q.uniform(-.10,.10));ox=q.uniform(-.0006,.0006);c=.0032*q.uniform(.6,1.5)
                pts=[(ww,dd-c),(ww-c,dd),(-ww+c,dd),(-ww,dd-c),(-ww,-dd+c),(-ww+c,-dd),(ww-c,-dd),(ww,-dd+c)]
                rings.append([b.verts.new((x+ox,y,z) if not lie else (z,y,x+ox)) for x,y in pts])
            for u,v in zip(rings,rings[1:]):
                for i in range(8):b.faces.new((u[i],u[(i+1)%8],v[(i+1)%8],v[i]))
            b.faces.new(rings[0]);b.faces.new(rings[-1]);bmesh.ops.recalc_face_normals(b,faces=b.faces);return b
        return f
    P.append(solid('cross',slat(.220,.0250,.0150,3,11),wd,(0,0,0),r=.0008,lo_r=0));P.append(solid('cross',slat(.128,.0235,.0142,8,7,True),wx,(0,-.0006,.034),r=.0008,lo_r=0))
    J=(0,0,.034);R=.0010
    def loop(d,off,A,B,n,ax):
        o=[]
        for i in range(n+1):
            q=math.tau*i/n;c,s=math.cos(q),math.sin(q);u=A*math.copysign(abs(c)**.55,c);v=B*math.copysign(abs(s)**.55,s)
            o.append((J[0]+d[0]*u+ax[0]*off,v,J[2]+d[1]*u+ax[1]*off))
        return o
    h=math.sqrt(.5);turns=[]
    for sg in(1,-1):
        for k in range(4):turns.append(loop((h,sg*h),(k-1.5)*.0021+r.uniform(-.0003,.0003),.0186+.0009*(sg<0),.0092+.0014*(sg<0),40,(-sg*h,h)))
    for k in range(4):turns.append([(x*1,y,z-.0205-k*.0021-J[2]+J[2]) for x,y,z in loop((1,0),0,.0141,.0091,40,(0,1))])
    for t in turns:P.append(solid('cross',lambda:tube_bm(t,R,10),tw,r=0,lo_make=lambda:tube_bm(t[::4]+[t[0]],R,4)))
    end=[(.0125,-.0088,.0060),(.0150,-.0098,.0020),(.0148,-.0104,-.0060),(.0162,-.0100,-.0150),(.0150,-.0098,-.0230)];P.append(solid('cross',lambda:tube_bm(end,.0010,8),tw,r=0,lo_make=lambda:tube_bm(end,.0010,4)))
    f=build('cross',P,1024,cage=.0012,ray=.004);return f,f,(.5,-2,.5)

def scanner():
    """an ordinary telephone, scuffed, one corner of the glass cracked; on a steel clamp over its top sits the sensor of the institute: a painted box with a dial, a grille, a short aerial and a lead that goes down into the socket.
    sensor: what is clamped to it, he finds it on the table of the guard; glass: the lit part, its picture is drawn by the game"""
    W,H,D=.0740,.1540,.0086;body=plastic('body',0x17191a,.36,3,.5,0x6a6252,.9);gl=plastic('gl',0x07090a,.10,5,.6,0x55504a,.2);rim=metal('rim',0x6d6f6e,.34,.7,0x2a2118,4,.4);box=paint('box',0x5b6a5e,1.05,1.,.5,.0022,6,.16);st=metal('st',0x86837a,.38,.9,0x33231a,8,.4);dial=plastic('dial',0xc9bfa0,.5,2,.4,0x6a5a3a);blk=plastic('blk',0x101211,.5,7,.4);ic=ink('ic',0xc9c0a2,.6,.4,0x4d5a50,3);ib=ink('ib',0x1b1a17,.6,.2,0xc9bfa0,3);red=ink('red',0x8c2f1c,.6,.3,0xc9bfa0,4);white=ink('white',0x9fa39f,.35,.1,0x07090a,1);P=[]
    add=lambda *p,**k:P.append(solid(*p,**k));FR=(PI/2,0,0)
    slab=lambda w,h,d,r,n:lambda:outline(rounded(w,h,r,n),d)
    add('scanner',slab(W,H,D,.0095,8),body,(0,.0004,0),r=.0016,lo_r=.0012,lo_make=slab(W,H,D,.0095,3),hi=[extra(slab(W+.0004,H+.0004,.0030,.0097,10)(),rim,(0,.0004,0)),extra(box_bm(.0010,.0030,.0180),rim,(W/2+.0003,.0004,.030)),extra(box_bm(.0010,.0030,.0090),rim,(W/2+.0003,.0004,.008))])
    r=random.Random(3);cr=[]
    for q in(-2.9,-2.55,-2.2,-1.85,-1.62):
        x,z=.0318,.0655;p=[(x,z)];L=r.uniform(.016,.042)
        for i in range(5):q+=r.uniform(-.28,.28);x+=math.cos(q)*L/5;z+=math.sin(q)*L/5;p.append((x,z))
        cr+=[extra(box_bm(math.dist(u,v),.0002,.00022),white,((u[0]+v[0])/2,-.0051,(u[1]+v[1])/2),(0,-math.atan2(v[1]-u[1],v[0]-u[0]),0)) for u,v in zip(p,p[1:])]
    add('scanner',slab(W-.0030,H-.0030,.0010,.0082,6),gl,(0,-.0041,0),r=.0002,lo_r=0,lo_make=slab(W-.0030,H-.0030,.0010,.0082,3))
    add('glass',lambda:box_bm(.0660,.0003,.1370),gl,(0,-.0049,-.0010),r=0,hi=cr)
    add('scanner',slab(.0230,.0230,.0016,.0050,5),body,(-.0205,.0052,.0560),r=.0005,lo_r=0,lo_make=slab(.0230,.0230,.0016,.0050,2),hi=[extra(cyl_bm(.0042,.0010,24),gl,(-.0205+x,.0062,.0560+z),FR) for x,z in((-.005,.005),(.005,-.005))])
    # the clamp: a strip over the back and two claws on the sides
    add('sensor',lambda:box_bm(W+.0050,.0014,.0130),st,(0,.0062,.0600-.034),r=.0004,lo_r=0)
    for s in(-1,1):add('sensor',lambda:box_bm(.0014,.0130,.0130),st,(s*(W/2+.0018),.0004,.0260),r=.0004,lo_r=0);add('sensor',lambda:box_bm(.0042,.0012,.0130),st,(s*(W/2-.0004),-.0056,.0260),r=.0004,lo_r=0)
    add('sensor',lambda:box_bm(.0130,.0014,.0760),st,(0,.0070,.0600),r=.0004,lo_r=0,hi=[screw(st,(0,.0078,z),.0026,(-PI/2,0,0),z*90) for z in(.026,.040)])
    # the box on top
    bz=H/2+.0225;add('sensor',lambda:box_bm(.0640,.0270,.0380),box,(0,.0040,bz),r=.0028,lo_r=.0020,hi=[screw(st,(x*.0275,-.0098,bz+z*.0148),.0019,slot=x*2+z) for x in(-1,1) for z in(-1,1)]+[extra(text_bm('ГОРИЗОНТ',.0050,.0002),ic,(.0125,-.00965,bz+.0128),FR),extra(text_bm('ДП-1',.0042,.0002),ic,(-.0150,-.00965,bz-.0150),FR)])
    dt=[extra(box_bm(.0004,.0003,.0024 if i%3 else .0036),ib,(-.0150+.0082*math.sin(q),-.01035,bz-.0010+.0082*math.cos(q)),(0,q,0)) for i,q in enumerate(-1.1+2.2*i/9 for i in range(10))]+[extra(box_bm(.0005,.0004,.0088),red,(-.0150-.0024,-.0106,bz+.0014),(0,-.55,0))]
    add('sensor',lambda:cyl_bm(.0125,.0026,40),st,(-.0150,-.0100,bz-.0010),FR,r=.0008,lo_r=0,lo_make=lambda:cyl_bm(.0125,.0026,18));add('sensor',lambda:cyl_bm(.0108,.0006,36),dial,(-.0150,-.0115,bz-.0010),FR,r=0,lo_make=lambda:cyl_bm(.0108,.0006,18),hi=[place(o,(0,-.0014,0)) for o in dt])
    add('sensor',lambda:box_bm(.0250,.0008,.0170),blk,(.0135,-.0098,bz-.0020),r=0,hi=[extra(box_bm(.0240,.0016,.0012),box,(.0135,-.0102,bz-.0020+z*.0027)) for z in range(-3,4)])
    add('sensor',lambda:cyl_bm(.0036,.0070,20),st,(.0255,.0060,bz+.0215),r=.0006,lo_r=0,lo_make=lambda:cyl_bm(.0036,.0070,10));add('sensor',lambda:lathe_bm([(.0001,.0420),(.0018,.0410),(.0021,.0390),(.0019,.0360),(.0014,.0340),(.0015,0),(.0001,0)],16),blk,(.0255,.0060,bz+.0240),(0,.10,0),r=0,lo_make=lambda:lathe_bm([(.0001,.0420),(.0020,.0390),(.0014,.0340),(.0015,0)],8))
    k=[(.0320,.0040,bz-.004),(.0400,.0040,bz-.007),(.0452,.0035,bz-.022),(.0445,.0030,.040),(.0462,.0032,0),(.0440,.0030,-.050),(.0420,.0020,-.076),(.0330,.0010,-.0900),(.0160,.0006,-.0930),(.0040,.0004,-.0895),(0,.0004,-.0800)]
    def smooth(p,n):
        o=[]
        for i in range(len(p)-1):
            a,b,c,d=(Vector(p[max(0,min(len(p)-1,j))]) for j in(i-1,i,i+1,i+2))
            for t in(j/n for j in range(n)):o.append(tuple(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3)))
        return o+[p[-1]]
    add('sensor',lambda:tube_bm(smooth(k,6),.0016,12),blk,r=0,lo_make=lambda:tube_bm(smooth(k,2),.0016,5));add('sensor',lambda:box_bm(.0110,.0062,.0140),blk,(0,.0004,-.0835),r=.0010,lo_r=.0008)
    add('sensor',lambda:cyl_bm(.0042,.0060,20),st,(.0345,.0040,bz-.004),(0,PI/2,0),r=.0006,lo_r=0,lo_make=lambda:cyl_bm(.0042,.0060,10))
    f=build('scanner',P,1024,cage=.0010,ray=.003,weights={'glass':.8});return f,f,(.75,-2,.55)

def cam():
    """a home video camera of the time: a grey body with a carrying hand strap, the lens in front, an eyepiece behind.
    He looks along -Y, so his right hand is at -X: the strap is there; at +X the screen is folded out and looks back at him (lcd: frame and hinge, the glass itself is drawn by the game)"""
    body=plastic('body',0x33373a,.44,3,1.,0x6a6252,.8);dk=plastic('dk',0x121415,.46,5,1.,0x6a6252,.6);gl=plastic('gl',0x0a0d12,.06,8,1.,0x202428,.1);st=metal('st',0x8d8b84,.34,.7,0x2a2118,6,.6);lea=cloth('lea',0x1d1712,4,.3);ic=ink('ic',0xb9b6a6,.6,.4,0x33373a,3);red=ink('red',0x9a2f1c,.5,.3,0x33373a,4);P=[]
    add=lambda *p,**k:P.append(solid(*p,**k));FR=(PI/2,0,0);Z=.052
    prof=[(-.080,.004),(-.072,0),(.070,0),(.080,.008),(.080,.066),(.066,.086),(-.050,.092),(-.068,.084),(-.080,.060)]
    def hull():
        b=outline(prof,.066);bmesh.ops.transform(b,matrix=Matrix.Rotation(PI/2,4,'Z'),verts=b.verts);return b
    side=[extra(box_bm(.0010,.100,.0010),dk,(.0332,.004,z)) for z in(.012,.080)]+[extra(box_bm(.0010,.0010,.069),dk,(.0332,y,.046)) for y in(-.046,.054)]+[extra(text_bm('ГОРИЗОНТ',.0082,.0004),ic,(-.006,.0802,.0300),(PI/2,0,PI)),extra(text_bm('ВК-12',.0062,.0004),ic,(-.006,.0802,.0195),(PI/2,0,PI)),extra(text_bm('ВИДЕО 8',.0075,.0004),ic,(.0332,-.058,.0300),(PI/2,0,PI/2))]
    add('cam',hull,body,r=.0052,seg=4,lo_r=.0036,hi=side)
    # the lens: a stepped barrel with rings for the fingers
    B=[(.0001,.060),(.0215,.060),(.0268,.0600),(.0290,.0575),(.0290,.040),(.0270,.0385),(.0270,.030),(.0300,.0285),(.0300,.012),(.0275,.010),(.0275,-.004),(.0001,-.004)];Bl=[(.0215,.0560),(.0268,.0600),(.0290,.0575),(.0290,.040),(.0270,.0385),(.0270,.030),(.0300,.0285),(.0300,.012),(.0275,.010),(.0275,-.004)]
    rib=[extra(box_bm(.0011,.0011,.0150),dk,(.0302*math.cos(q),-.0790-.0202,Z+.0302*math.sin(q)),(PI/2,0,0)) for q in(math.tau*i/56 for i in range(56))]
    add('cam',lambda:lathe_bm(Bl,56),dk,(0,-.079,Z),FR,r=0,lo_make=lambda:lathe_bm(Bl,24),hi=rib);add('cam',lambda:lathe_bm([(.0001,.0520),(.0080,.0512),(.0150,.0488),(.0200,.0450),(.0216,.0560)],48),gl,(0,-.079,Z),FR,r=0,lo_make=lambda:lathe_bm([(.0001,.0520),(.0130,.0496),(.0200,.0450),(.0216,.0560)],20))
    add('cam',lambda:lathe_bm([(.0216,.0562),(.0240,.0606),(.0262,.0606),(.0268,.0598)],48),st,(0,-.079,Z),FR,r=0,lo_make=lambda:lathe_bm([(.0216,.0562),(.0240,.0606),(.0268,.0598)],20))
    # the eyepiece on top at the back, the microphone in front, the record button
    add('cam',lambda:box_bm(.030,.078,.026),dk,(-.012,.040,.101),r=.0050,lo_r=.0036);add('cam',lambda:lathe_bm([(.0001,-.010),(.0130,-.010),(.0140,0),(.0175,.016),(.0185,.020),(.0165,.020),(.0110,.008),(.0001,.008)],36),dk,(-.012,.084,.101),(-PI/2,0,0),r=0,lo_make=lambda:lathe_bm([(.0130,-.010),(.0140,0),(.0185,.020),(.0110,.008),(.0001,.008)],16))
    add('cam',lambda:cyl_bm(.0095,.050,32),dk,(.016,-.040,.099),FR,r=.0040,lo_r=.0030,lo_make=lambda:cyl_bm(.0095,.050,14),hi=[extra(lathe_bm([(.0098,-.0006),(.0101,0),(.0098,.0006)],32),st,(.016,-.040+y*.005,.099),FR) for y in range(-3,2)])
    add('cam',lambda:cyl_bm(.0070,.0050,28),red,(-.020,.074,.0800),(-.9,0,0),r=.0012,lo_r=.0008,lo_make=lambda:cyl_bm(.0070,.0050,14));add('cam',lambda:cyl_bm(.0022,.0022,14),red,(.024,-.0795,.074),FR,r=.0006,lo_r=0,lo_make=lambda:cyl_bm(.0022,.0022,8))
    for i,z in enumerate((.024,.036,.048,.060)):add('cam',lambda:box_bm(.0090,.0020,.0050),dk,(.021,.0805,z),r=.0008,lo_r=0)
    # the strap on the right side
    path=lambda n:[(-.0335-.0230*math.sin(PI*t),-.052+.104*t,.047+.006*math.sin(PI*t)) for t in(i/n for i in range(n+1))]
    def strap(n):
        def f():
            b=bmesh.new();R=[]
            for x,y,z in path(n):R.append([b.verts.new((x+dx,y,z+dz)) for dx,dz in((0,-.017),(-.0032,-.0165),(-.0032,.0165),(0,.017))])
            for u,v in zip(R,R[1:]):
                for i in range(4):b.faces.new((u[i],v[i],v[(i+1)%4],u[(i+1)%4]))
            b.faces.new(R[0]);b.faces.new(R[-1]);bmesh.ops.recalc_face_normals(b,faces=b.faces);return b
        return f
    add('cam',strap(24),lea,r=.0010,lo_r=0,lo_make=strap(10));
    for y in(-.053,.053):add('cam',lambda:box_bm(.0050,.0060,.0380),st,(-.0345,y,.047),r=.0012,lo_r=.0008)
    # the screen: a thin case with a sunk window 88 x 50 mm, on a barrel hinge at the front edge of the left side
    W,H,X,Yb,Zc=.106,.068,.0335+.0065+.053,-.040,.050;w,h=.090,.052
    frame=lambda n:lambda:cut(moved(outline(rounded(W,H,.0050,n),.0090),(0,0,0)),[moved(box_bm(w,.0050,h),(0,.0045,.0040))])
    add('lcd',frame(8),dk,(X,Yb,Zc),r=.0009,lo_r=0,lo_make=frame(3))
    for x,z in((.030,-.0282),(.017,-.0282),(.004,-.0282)):add('lcd',lambda:box_bm(.0090,.0016,.0030),st,(X-x,Yb+.0048,Zc+z),r=.0006,lo_r=0)
    add('lcd',lambda:cyl_bm(.0050,.060,28),dk,(.0335+.0030,Yb,Zc),r=.0008,lo_r=0,lo_make=lambda:cyl_bm(.0050,.060,12));add('lcd',lambda:box_bm(.0100,.0060,.030),dk,(.0335+.0080,Yb,Zc),r=.0008,lo_r=0)
    f=build('cam',P,1024,cage=.0030,ray=.008);return f,f,(.75,1.7,.7)

def tarp():
    """a piece of tent cloth, 120 x 75 cm, hemmed, with brass eyes; it has been folded for years and does not lie flat"""
    cl=cloth('cl',0x4e5140,4,1.);hem=cloth('hem',0x44473a,7,1.);br=metal('br',0x8a6f3c,.42,.9,0x2a2412,3,.5);P=[];W,L=1.2,.75
    def z(x,y):
        v=0
        for c,k in((0,.0065),(-.3,.0045),(.3,.0050)):v+=k*math.exp(-((x-c-.004*math.sin(y*9))/.010)**2)
        v+=.0055*math.exp(-((y-.01-.004*math.sin(x*7))/.010)**2);e=min(W/2-abs(x),L/2-abs(y));n=pn.noise((x*3.1,y*3.1,3.)) ;m=pn.noise((x*9,y*9,8.));v+=.0045*(n+.5)+.0022*(m+.5);v+=max(0,1-e/.07)*.012*max(0,pn.noise((x*5,y*5,1.))+.12);return .0012+max(0,v)
    def sheet(nx,ny,up=0.,b0=None):
        def f():
            b=bmesh.new();V=[[b.verts.new(((i/nx-.5)*W,(j/ny-.5)*L,0)) for i in range(nx+1)] for j in range(ny+1)]
            for r in V:
                for v in r:v.co.x+=.006*pn.noise((v.co.x*4,v.co.y*4,5.));v.co.z=z(v.co.x,v.co.y)+up
            for j in range(ny):
                for i in range(nx):b.faces.new((V[j][i],V[j][i+1],V[j+1][i+1],V[j+1][i]))
            return b
        return f
    hi=[]
    for s in(-1,1):
        for lng in(0,1):
            b=bmesh.new();n=120;R=[]
            for i in range(n+1):
                t=i/n-.5;R.append([b.verts.new(((x,y,z(x,y)+h))) for d,h in((.0,.0004),(.002,.0018),(.018,.0018),(.0195,.0004)) for x,y in(((t*W,s*(L/2-d)) if lng else (s*(W/2-d),t*L)),)])
            for u,v in zip(R,R[1:]):
                for i in range(3):b.faces.new((u[i],u[i+1],v[i+1],v[i]))
            bmesh.ops.recalc_face_normals(b,faces=b.faces);hi.append(extra(b,hem))
    P.append(solid('tarp',sheet(240,150),cl,r=0,lo_make=sheet(52,32),hi=hi))
    eye=[(.0050,.0010),(.0062,.0026),(.0085,.0026),(.0100,.0012)]
    for x in(-.585,0,.585):
        for y in(-.360,.360):P.append(solid('tarp',lambda:lathe_bm(eye,32),br,(x,y,z(x,y)+.0006),r=0,lo_make=lambda:lathe_bm(eye,12)))
    f=build('tarp',P,2048,cage=.004,ray=.012);return f,f,(.4,-1.4,1.6)

def roll():
    """the tarpaulin turned into a tool roll by hand: six numbered pockets for cassettes, loops for three batteries, a leather strap for the fuse, two straps with buckles to tie it up, the number of the gate through a stencil"""
    cl=cloth('cl',0x4b4c38,4,.8);pk=cloth('pk',0x3f4131,12,.7);hem=cloth('hem',0x3a3c2d,7,1.);th=cloth('th',0x9a9068,2,.2);le=plastic('le',0x4a2f1c,.62,5,1.,0x5c4a34,1.);br=metal('br',0x8a6f3c,.42,.9,0x2a2412,3,.5);wh=ink('wh',0xb9b08c,.85,.75,0x4b4c38,3);bk=ink('bk',0x14140f,.8,.35,0x3f4131,6);P=[];W,L=1.2,.75
    def z(x,y):
        v=0
        for c,k in((0,.0060),(-.3,.0040),(.3,.0045)):v+=k*math.exp(-((x-c-.004*math.sin(y*9))/.012)**2)
        v+=.0045*math.exp(-((y-.05-.004*math.sin(x*7))/.012)**2);e=min(W/2-abs(x),L/2-abs(y));n=pn.noise((x*3.1,y*3.1,3.));m=pn.noise((x*9,y*9,8.));v+=.0045*(n+.5)+.0022*(m+.5);v+=max(0,1-e/.07)*.014*max(0,pn.noise((x*5,y*5,1.))+.12)
        return .0012+max(0,v)
    def drape(f,x0,x1,y0,y1,nx,ny,turn=None):
        """a piece of cloth over the roll: f(u,v) is how high it stands above it"""
        def g():
            b=bmesh.new();V=[]
            for j in range(ny+1):
                r=[]
                for i in range(nx+1):
                    u,v=i/nx,j/ny;x,y=x0+(x1-x0)*u,y0+(y1-y0)*v
                    if turn:x,y=turn(x,y)
                    r.append(b.verts.new((x,y,z(x,y)+f(u,v))))
                V.append(r)
            for j in range(ny):
                for i in range(nx):b.faces.new((V[j][i],V[j][i+1],V[j+1][i+1],V[j+1][i]))
            return b
        return g
    def seam(a,b,up,n=None,back=None):
        """a row of stitches from a to b"""
        d=math.dist(a,b);n=n or int(d/.0062);l=[]
        for i in range(n):
            t0,t1=(i+.16)/n,(i+.80)/n;p=[]
            for t in(t0,(t0+t1)/2,t1):x,y=a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t;p.append((x,y,z(x,y)+(up(t) if callable(up) else up)+(.0005 if t!=t0 and t!=t1 else 0)))
            l.append(tube_bm(p,.00042,4))
        return extra(join(l),th)
    def sheet(nx,ny):
        def f():
            b=bmesh.new();V=[[b.verts.new(((i/nx-.5)*W,(j/ny-.5)*L,0)) for i in range(nx+1)] for j in range(ny+1)]
            for r in V:
                for v in r:v.co.x+=.006*pn.noise((v.co.x*4,v.co.y*4,5.));v.co.z=z(v.co.x,v.co.y)
            for j in range(ny):
                for i in range(nx):b.faces.new((V[j][i],V[j][i+1],V[j+1][i+1],V[j+1][i]))
            return b
        return f
    hi=[]
    for s in(-1,1):
        for lng in(0,1):
            b=bmesh.new();n=120;R=[]
            for i in range(n+1):
                t=i/n-.5;R.append([b.verts.new(((x,y,z(x,y)+h))) for d,h in((.0,.0004),(.002,.0018),(.018,.0018),(.0195,.0004)) for x,y in(((t*W,s*(L/2-d)) if lng else (s*(W/2-d),t*L)),)])
            for u,v in zip(R,R[1:]):
                for i in range(3):b.faces.new((u[i],u[i+1],v[i+1],v[i]))
            bmesh.ops.recalc_face_normals(b,faces=b.faces);hi.append(extra(b,hem));c=.0165
            hi.append(seam((-W/2+c,s*(L/2-c)),(W/2-c,s*(L/2-c)),.0019) if lng else seam((s*(W/2-c),-L/2+c),(s*(W/2-c),L/2-c),.0019))
    # the number through a stencil, in the corner
    t=text_bm('100',.105,.0);bmesh.ops.triangulate(t,faces=t.faces)
    bmesh.ops.subdivide_edges(t,edges=[e for e in t.edges if e.calc_length()>.012],cuts=3,use_grid_fill=True);cx=(-.043,0,.043)
    bad=[f for f in t.faces if any(abs(f.calc_center_median().x-c)<.0026 for c in cx[1:])];bmesh.ops.delete(t,geom=bad,context='FACES')
    for v in t.verts:x,y=v.co.x+.475,v.co.y-.205;v.co=(x,y,z(x,y)+.00035)
    hi.append(extra(t,wh,smooth=False));P.append(solid('roll',sheet(240,150),cl,r=0,lo_make=sheet(48,30),hi=hi))
    # six pockets: sewn at three sides, open towards him who lays the cassette in from above
    pw,x0=.148,-.4125
    for i in range(6):
        c=x0+i*.165;a,b_=c-pw/2,c+pw/2;y0,y1=-.352,-.268;q=i*1.7
        def f(u,v,q=q):
            s=max(0.,1-abs(2*u-1)**5);o=min(1.,v/.35);o=o*o*(3-2*o);return .0012+.0185*s*o*(.86+.14*v)+.0009*math.sin(u*19+q)*s*o
        E=[seam((a+.004,y0+.003),(a+.004,y1),.0024),seam((b_-.004,y0+.003),(b_-.004,y1),.0024),seam((a+.003,y0+.004),(b_-.003,y0+.004),.0022)]
        lip=drape(lambda u,v,f=f:f(u,1-(1-v)*.13)+.0011,a,b_,y1-.011,y1+.0004,60,4);E.append(extra(lip(),hem));E.append(seam((a+.008,y1-.009),(b_-.008,y1-.009),lambda t,f=f:f(t,.89)+.0014))
        n=text_bm(str(i+1),.044+.003*math.sin(q),.0);bmesh.ops.triangulate(n,faces=n.faces);bmesh.ops.subdivide_edges(n,edges=n.edges[:],cuts=2)
        for v in n.verts:
            w=.10*math.sin(q*3);x,y=c+v.co.x*math.cos(w)-v.co.y*math.sin(w)+.003*math.sin(q*5),-.313+v.co.x*math.sin(w)+v.co.y*math.cos(w);v.co=(x,y,z(x,y)+f((x-a)/pw,(y-y0)/(y1-y0))+.0006)
        E.append(extra(n,bk,smooth=False));P.append(solid('roll',drape(f,a,b_,y0,y1,60,34),pk,r=0,lo_make=drape(f,a,b_,y0,y1,12,6),hi=E))
    # a band with three loops for the batteries
    bx,bw=-.545,.205;by=.245
    def lo(u,v):
        x=u*3%1 if u<1 else 1;k=max(0,1-abs((x-.5)/.36)**2.6);return .0016+.0225*k
    P.append(solid('roll',drape(lo,bx,bx+bw,by-.011,by+.011,150,6),hem,r=0,lo_make=drape(lo,bx,bx+bw,by-.011,by+.011,36,1),hi=[seam((bx+bw*i/3+(.004 if i<3 else -.004),by-.010),(bx+bw*i/3+(.004 if i<3 else -.004),by+.010),.0022,4) for i in range(4)]))
    # leather: under the fuse, and two straps that tie the roll, each with its buckle
    def strap(x,y0,y1,w,holes,buckle):
        g=lambda u,v:.0014+.0016*min(1,min(u,1-u)*9)+.0010*math.sin(v*7+x*20);h=[seam((x-w/2+.003,y0+.004),(x-w/2+.003,y1-.004),.0036),seam((x+w/2-.003,y0+.004),(x+w/2-.003,y1-.004),.0036)]
        for i in range(holes):yy=y0+.02+i*.016;h.append(extra(lathe_bm([(.0010,.0002),(.0022,.0008),(.0030,.0002)],16),br,(x,yy,z(x,yy)+.0030)))
        P.append(solid('roll',drape(g,x-w/2,x+w/2,y0,y1,14,60),le,r=0,lo_make=drape(g,x-w/2,x+w/2,y0,y1,2,8),hi=h))
        if buckle:
            yy=y1-.012;q=z(x,yy)+.0052;fr=[(x-w/2-.004,yy-.011,q),(x+w/2+.004,yy-.011,q),(x+w/2+.004,yy+.011,q),(x-w/2-.004,yy+.011,q),(x-w/2-.004,yy-.011,q)]
            P.append(solid('roll',lambda:join([tube_bm(fr,.0017,12),tube_bm([(x,yy+.011,q),(x,yy-.013,q+.0012)],.0013,10)]),br,r=0,lo_make=lambda:join([tube_bm(fr,.0017,4),tube_bm([(x,yy+.011,q),(x,yy-.013,q+.0012)],.0013,4)])))
    for x in(-.185,.185):strap(x,.225,.368,.026,3,True)
    strap(-.475,.030,.150,.022,0,False);strap(-.335,.030,.150,.022,0,False)
    eye=[(.0050,.0010),(.0062,.0026),(.0085,.0026),(.0100,.0012)]
    for x in(-.583,0,.583):P.append(solid('roll',lambda:lathe_bm(eye,32),br,(x,.358,z(x,.358)+.0014),r=0,lo_make=lambda:lathe_bm(eye,10)))
    # open pieces of cloth know their upper side: the kit would guess it, and guess wrong
    for p in P:
        p.keep=sum(q.normal.z*q.area for q in p.lo.data.polygons)>.2*sum(q.area for q in p.lo.data.polygons)
    f=build('roll',P,2048,cage=.0035,ray=.010);return f,f,(.15,-1.0,1.9)

def notebook():
    """his notebook: a cover of oilcloth, swollen pages, an elastic band, a pencil under it; it lies on z = 0"""
    co=plastic('co',0x23262a,.55,3,1.,0x5a5142,1.2);pg=cloth('pg',0xb7ab88,5,.25);el=cloth('el',0x5a1e18,2,.2);wd=wood('wd',0x8a5a2c);gr=metal('gr',0x2b2b2b,.5,.3);P=[];w,d,h=.105,.148,.013
    def cover(up):
        def f():
            b=box_bm(w,d,.0014);bmesh.ops.subdivide_edges(b,edges=b.edges[:],cuts=7,use_grid_fill=True)
            for v in b.verts:v.co.z+=(.0022*((v.co.x/w+.5)**3)*(1+.5*math.sin(v.co.y*40)) if up else 0)
            return b
        return f
    def pages():
        b=box_bm(w-.005,d-.006,h-.0028);bmesh.ops.subdivide_edges(b,edges=b.edges[:],cuts=9,use_grid_fill=True)
        for v in b.verts:
            if abs(v.co.x-(w-.005)/2)<.0005 or abs(abs(v.co.y)-(d-.006)/2)<.0005:k=.0007*math.sin(v.co.z*3600+v.co.y*30);v.co.x+=k;v.co.y+=k
            v.co.z*=1+.12*max(0,v.co.x/w+.2)
        return b
    P+=[solid('notebook',cover(0),co,(0,0,.0007),r=.0004,seg=2),solid('notebook',pages,pg,(0,0,h/2),r=0),solid('notebook',cover(1),co,(0,0,h-.0004),r=.0004,seg=2),solid('notebook',lambda:tube_bm([(-w/2,y,h/2) for y in(-d/2+.0005,d/2-.0005)],h/2,24),co,r=0,lo_make=lambda:tube_bm([(-w/2,y,h/2) for y in(-d/2+.0005,d/2-.0005)],h/2,8))]
    x=.034;band=[(x,-d/2-.0006,.0012),(x,-d/2-.0008,h+.0010),(x,0,h+.0032),(x,d/2+.0008,h+.0012),(x,d/2+.0006,.0012)]
    def strip(n):
        def f():
            b=bmesh.new();R=[[b.verts.new((p[0]+q,p[1],p[2]+.0004)) for q in(-.003,.003)] for p in band]
            for u,v in zip(R,R[1:]):b.faces.new((u[0],u[1],v[1],v[0]))
            return b
        return f
    P.append(solid('notebook',strip(1),el,r=0))
    pen=(.006,.0,h+.0064)
    P+=[solid('notebook',lambda:cyl_bm(.0035,.128,6),wd,(pen[0],-.004,pen[2]),(PI/2,0,.05),r=.0003),solid('notebook',lambda:cyl_bm(.0035,.014,16,.0006),gr,(pen[0]+.0035,-.075,pen[2]),(PI/2,0,.05),r=0)]
    f=build('notebook',P,1024,cage=.0014,ray=.004,shadows=[('shadow',['notebook'],(0,0,.0003),(.17,.22),False,.05)]);return f,f,(.5,-1.2,1.3)

reset();r=globals()[what]();show,view=r[0],r[-1]
if shots:os.makedirs(shots,exist_ok=True);picture(show,f'{shots}/{what}-1.jpg',view=view)
