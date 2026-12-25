"""Small things that are taken in the hand. blender -b -P scripts/art/loop/handheld.py -- fuse|key|battery|tape [picture dir]
A thing that lies has its lowest face at z = 0. Sizes are real, except that key and battery are a quarter larger, to be found."""
import sys,os,math
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
PI=math.pi;a=sys.argv[sys.argv.index('--')+1:];what=a[0];shots=a[1] if len(a)>1 else None

def torus(R,r,seg,cs):
    """a ring lying flat, its axis is Z"""
    b=bmesh.new();v=[[b.verts.new(((R+r*math.cos(q))*math.cos(p),(R+r*math.cos(q))*math.sin(p),r*math.sin(q))) for q in(math.tau*j/cs for j in range(cs))] for p in(math.tau*i/seg for i in range(seg))]
    for i in range(seg):
        for j in range(cs):b.faces.new((v[i][j],v[(i+1)%seg][j],v[(i+1)%seg][(j+1)%cs],v[i][(j+1)%cs]))
    return b
def fuse():
    """a cartridge fuse of a switchboard lying along X, its lowest line at z = 0: a glazed porcelain tube, copper caps, copper blades, 29 cm.
    clip: the spring contact it goes into (the blade stands along Z between its two leaves, the base is at y = 0); blade: the bar of a knife switch"""
    por=plastic('por',0xb9ae95,.24,3,.6,0x4a4030,.25);cop=copper('cop',3);inkb=ink('inkb',0x2a2723,.5,.45,0xb9ae95,2);st=metal('st',0x7c7b74,.42,1.,0x33231a,4,.4);P=[];H=.032
    add=lambda *p,**k:P.append(solid(*p,**k));AX=(0,PI/2,0)
    txt=[]
    for t in(0,PI):
        for s,size,x,q in(('ПН-2',.0150,-.022,.10),('100 А  380 В',.0085,-.018,-.30),('1984',.0070,.040,-.30)):
            for ch,dx in zip(s,range(len(s))):
                if ch==' ':continue
                b=text_bm(ch,size,.0003);w=size*.52;bmesh.ops.translate(b,verts=b.verts,vec=(x+(dx-(len(s)-1)/2)*w,0,.0302));g=t+q;txt.append(extra(b,inkb,(0,0,H),(g+(PI/4 if t==0 else PI/4),0,0)))
    glaze=[(.0001,.066),(.0292,.066),(.0300,.0645),(.0300,-.0645),(.0292,-.066),(.0001,-.066)]
    add('fuse',lambda:lathe_bm(glaze,64),por,(0,0,H),AX,r=0,lo_make=lambda:lathe_bm(glaze,28),hi=txt)
    cap=[(.0304,-.0165),(.0316,-.0165),(.0320,-.0158),(.0320,-.0112),(.0312,-.0104),(.0312,-.0090),(.0320,-.0082),(.0320,.0130),(.0305,.0150),(.0001,.0150)];low=[(.0302,-.0165),(.0320,-.0160),(.0320,.0130),(.0305,.0150),(.0001,.0150)]
    for s in(-1,1):
        rot=(0,s*PI/2,0);dents=[extra((lambda b:(bmesh.ops.create_uvsphere(b,u_segments=12,v_segments=8,radius=.0016),b)[1])(bmesh.new()),cop,(s*.0660,.0313*math.cos(q),H+.0313*math.sin(q))) for q in(.5+i*PI/3 for i in range(6))]
        add('fuse',lambda:lathe_bm(cap,64),cop,(s*.075,0,H),rot,r=0,lo_make=lambda:lathe_bm(low,28),hi=dents)
        # the blade is riveted on a foot; the end is chamfered and has a hole
        sh=[(-.031,-.0100),(.0255,-.0100),(.0300,-.0055),(.0300,.0055),(.0255,.0100),(-.031,.0100)]
        plate=lambda n:lambda:cut(outline(sh,.0060),[moved(cyl_bm(.0042,.03,n),(.0170,0,0),(PI/2,0,0))])
        add('fuse',plate(28),cop,(s*.115,0,H),(PI/2,0,0 if s>0 else PI),r=.0006,lo_r=0,lo_make=plate(12))
        add('fuse',lambda:cyl_bm(.0135,.0040,40),cop,(s*.0915,0,H),AX,r=.0010,lo_r=0,lo_make=lambda:cyl_bm(.0135,.0040,16))
    # two leaves bent out of a strip: the blade, 6 mm thick, goes in from the front (-Y)
    def spring():
        o=[]
        for s in(-1,1):
            q=[(.0030,-.0015),(.0044,-.0015),(.0044,-.0170),(.0074,-.0240),(.0062,-.0246),(.0030,-.0172)];b=bmesh.new();f=b.faces.new([b.verts.new((s*x,y,-.015)) for x,y in q]);r=bmesh.ops.extrude_face_region(b,geom=[f]);bmesh.ops.translate(b,verts=[v for v in r['geom'] if isinstance(v,bmesh.types.BMVert)],vec=(0,0,.030));bmesh.ops.recalc_face_normals(b,faces=b.faces);o.append(b)
        return join(o)
    add('clip',spring,cop,r=.0004,lo_r=0);add('clip',lambda:box_bm(.0300,.0020,.0400),cop,(0,-.0010,0),r=.0006,lo_r=0,hi=[screw(st,(x*.0110,-.0021,z*.0140),.0026,slot=x+z) for x in(-1,1) for z in(-1,1)])
    add('blade',lambda:box_bm(.022,.012,.340),cop,(0,0,0),r=.0016,lo_r=.0012)
    f=build('fuse',P,1024,cage=.0016,ray=.006,shadows=[('shadow',('fuse',),(0,0,.0004),(.40,.17),False,.05)]);d={o.name:o for o in f};d['clip'].location=(.20,0,.03);d['blade'].location=(.26,0,.17)
    return [d[k] for k in('fuse','clip','blade','shadow')],f,(1.1,-1.7,1.2)

def key():
    """the key of the switchroom on its hook. The wall is y = 0, the player looks from -Y; the origin is the middle of the hook's bend.
    hook: a steel plate on two screws and a bent rod; key: a ring that lies on the bend, on it the key and a tin tag, each hanging by its own hole"""
    st=metal('st',0x8b867a,.36,.9,0x35230f,3,.4);iron=metal('iron',0x77766f,.40,1.1,0x3a2413,6,.5);tin=paint('tin',0xb3aa8c,.8,1.,.5,.0010,8,.12);inkb=ink('inkb',0x1c150e,.6,.18,0x8f8a74,2);P=[]
    add=lambda *p,**k:P.append(solid(*p,**k));FR=(PI/2,0,0);Yh=-.026;Rh,rh=.0090,.0022;Rr,rr=.0155,.0013;gap=.00022
    # the rod: out of the plate, down, round the bend, up to a ball
    def rod(n):
        p=[(-Rh,-.0005,.0120)]+[(-Rh,-.0200-.0060*math.sin(q),.0060+.0060*math.cos(q)) for q in(PI/2*i/n for i in range(n+1))]+[(-Rh*math.cos(q),Yh,-Rh*math.sin(q)) for q in(PI*i/(n*3) for i in range(n*3+1))]+[(Rh,Yh,.0065)];return p
    add('hook',lambda:tube_bm(rod(8),rh,16),iron,r=0,lo_make=lambda:tube_bm(rod(4),rh,8))
    add('hook',lambda:lathe_bm([(.0001,.0031),(.0016,.0026),(.0028,.0012),(.0031,0),(.0027,-.0016),(.0020,-.0026)],24),iron,(Rh,Yh,.0078),r=0,lo_make=lambda:lathe_bm([(.0001,.0031),(.0028,.0012),(.0030,-.0006),(.0020,-.0026)],10))
    add('hook',lambda:box_bm(.0240,.0020,.0440),iron,(-Rh,-.0010,.0120),r=.0007,lo_r=.0005,hi=[extra(lathe_bm([(rh,.0016),(rh+.0008,.0008),(rh+.0018,0)],24),iron,(-Rh,-.0020,.0120),FR)])
    for z in(-1,1):add('hook',lambda:lathe_bm([(.0001,.0016),(.0020,.0015),(.0033,.0008),(.0038,0)],28),st,(-Rh,-.0020,.0120+z*.0150),FR,r=0,lo_make=lambda:lathe_bm([(.0001,.0016),(.0030,.0010),(.0038,0)],12),hi=[screw(st,(-Rh,-.0022,.0120+z*.0150),.0026,slot=.5+z)])
    # the ring lies on the bend with the inside of its upper part, across the wall
    zc=-Rh+rh+rr+gap-Rr;rot=(0,PI/2,0);add('key',lambda:torus(Rr,rr,64,14),st,(0,Yh,zc),rot,r=0,lo_make=lambda:torus(Rr,rr,40,8))
    wire=lambda y:zc-math.sqrt(Rr*Rr-(y-Yh)**2)                                   # the lower part of the ring at depth y
    yk=Yh+.0008;yt=yk-.0042;rb,Rb=.0030,.0165;zb=wire(yk)+rr+rb+gap-Rb            # the bow hangs on it, the tag in front
    add('key',lambda:torus(Rb,rb,56,16),st,(0,yk,zb),FR,r=0,lo_make=lambda:torus(Rb,rb,32,8))
    prof=[(.0001,.0360),(.0050,.0360),(.0062,.0335),(.0062,.0305),(.0050,.0285),(.0040,.0275),(.0040,-.0345),(.0028,-.0365),(.0001,-.0365)];zs=zb-Rb-rb-.0345
    add('key',lambda:lathe_bm(prof,28),st,(0,yk,zs),r=0,lo_make=lambda:lathe_bm(prof,12))
    bit=[(0,-.012),(.0205,-.012),(.0205,-.0065),(.0140,-.0065),(.0140,-.0035),(.0205,-.0035),(.0205,.0035),(.0110,.0035),(.0110,.0062),(.0205,.0062),(.0205,.012),(0,.012)];add('key',lambda:outline(bit,.0040),st,(.0025,yk,zs-.0200),r=.0004,lo_r=0)
    hole=.0032;tilt=(Yh-yt)/Rr;zt=wire(yt)+rr/math.sqrt(1-tilt*tilt)+tilt*.0007+gap-hole;W,T,B,C=.0165,.0062,-.0285,.0050
    shape=[(-W,B+.001),(-W+.001,B),(W-.001,B),(W,B+.001),(W,T-C),(W-C,T),(-W+C,T),(-W,T-C)];plate=lambda n:lambda:cut(outline(shape,.0012),[moved(cyl_bm(hole,.01,n),(0,0,0),FR)])
    add('key',plate(32),tin,(0,yt,zt),r=.00025,lo_r=0,lo_make=plate(14),hi=[extra(text_bm('ЩИТ.',.0150,.0002),inkb,(0,yt-.00062,zt-.0172),FR),extra(torus(hole+.0007,.0005,32,8),tin,(0,yt-.0006,zt),FR)])
    apart_({'крючок':P[:5],'кольцо':P[5:6],'ключ':P[6:9],'бирка':P[9:]},[('крючок','кольцо'),('кольцо','ключ'),('кольцо','бирка')])
    f=build('key',P,1024,cage=.0009,ray=.003,weights={'hook':.9},shadows=[('hookshadow',('hook',),(-.009,-.0004,.010),(.07,.09),True,.03),('shadow',('key',),(0,-.0004,-.075),(.13,.21),True,.05)])
    return f,f,(.9,-2.0,.35)

def apart_(groups,touch):
    """measures the very meshes of the game: nothing may go through anything, and what hangs must touch what it hangs on, within a millimetre"""
    from mathutils.bvhtree import BVHTree
    t={}
    for k,ps in groups.items():
        b=join([(lambda x:(x.from_mesh(p.lo.data),x)[1])(bmesh.new()) for p in ps]);bmesh.ops.triangulate(b,faces=b.faces);bmesh.ops.subdivide_edges(b,edges=[e for e in b.edges if e.calc_length()>.003],cuts=2);t[k]=(BVHTree.FromBMesh(b),[v.co.copy() for v in b.verts]);b.free()
    n=list(groups)
    for i,a in enumerate(n):
        for b in n[i+1:]:
            hit=len(t[a][0].overlap(t[b][0]));m=min(min(t[y][0].find_nearest(v)[3] for v in t[x][1]) for x,y in((a,b),(b,a)));print(f'GAP {a} - {b}: {m*1000:.2f} mm, crossing {hit}');assert not hit;assert (a,b) not in touch or m<.001

def battery():
    """a nine volt battery of the time lying on its back: a printed steel can, two snaps on the end that looks away from the player (+Y); the lowest face is z = 0"""
    dark=paint('dark',0x243038,1.15,.9,.42,.0016,4,.12);red=paint('red',0xa2472a,1.15,.9,.42,.0016,6,.12);cream=ink('cream',0xcfc6aa,.5,.75,0x4a4a44,1);tin=metal('tin',0xa8a498,.32,.8,0x3a2c1a,5,.3);card=plastic('card',0x2a2119,.7,7,.4);P=[];add=P.append;hi=[]
    hi.append(extra((lambda b:(bev(b,.0026,3),b)[1])(box_bm(.03285,.02160,.0195)),red,(0,0,.0185)))
    for s,rz in((-1,0),(1,PI)):
        y=s*.01095;hi+=[extra(text_bm('КРОНА',.0092,.0002),cream,(0,y,.0185),(PI/2,0,rz)),extra(text_bm('9 В',.0145,.0002),cream,(0,s*.01075,-.0035),(PI/2,0,rz)),extra(text_bm('ГОСТ 12.87',.0040,.0002),cream,(0,s*.01075,-.0205),(PI/2,0,rz)),extra(box_bm(.024,.0004,.0006),cream,(0,s*.01075,-.0155))]
    add(solid('battery',lambda:box_bm(.0325,.0213,.0600),dark,r=.0026,seg=4,hi=hi))
    add(solid('battery',lambda:box_bm(.0285,.0173,.0012),card,(0,0,.0303),r=.0004,lo_r=0))
    stud=[(.0001,.0046),(.0030,.0046),(.0037,.0040),(.0037,.0030),(.0031,.0022),(.0031,.0006),(.0044,.0002),(.0044,-.0006),(.0001,-.0006)];cup=[(.0001,.0010),(.0034,.0010),(.0034,.0038),(.0044,.0044),(.0052,.0038),(.0052,-.0006),(.0001,-.0006)]
    for x,p in((-.0078,stud),(.0078,cup)):add(solid('battery',lambda:lathe_bm(p,28),tin,(x,0,.0312),r=0,lo_make=lambda:lathe_bm(p,14)))
    for p in P:
        for o in(p.lo,*p.hi):place(o,(0,0,.01065),(-PI/2,0,0))
    f=build('battery',P,1024,cage=.0018,ray=.005,shadows=[('shadow',('battery',),(0,.0018,.0003),(.080,.110),False,.03)]);return f,f,(.9,1.9,1.5)

def tape():
    """a small video cassette lying label up on z = 0, its lid looks at -Y: two wells with toothed hubs sunk in the shell, wound tape seen in them; n1..n6 are the numbers on the label"""
    sh=plastic('sh',0x1d2022,.50,3,.5,0x6a6252,.7);lid=plastic('lid',0x141617,.38,5,.5,0x6a6252,.7);reel=plastic('reel',0xb9b3a0,.45,9,.4,0x4a4030);film=plastic('film',0x2a1a12,.28,11,.5);paper=plastic('paper',0xb8ae92,.82,8,.35,0x6b5f48,.2);red=ink('red',0x86301f,.7,.5,0xb8ae92,2);pen=ink('pen',0x22303f,.7,.25,0xb8ae92,4);st=metal('st',0x8b867a,.36,.9,0x35230f,3,.3);P=[];Z=.0078
    add=lambda *p,**k:P.append(solid(*p,**k));wells=(-.0210,.0210);WY=-.0105;RW=.0092
    # the shell: bevelled first, then the wells are cut 5 mm deep
    def shell(seg,n):
        def f():
            b=box_bm(.095,.0625,.015);bev(b,.0016,seg);return cut(b,[moved(cyl_bm(RW,.0100,n),(x,WY,.0075)) for x in wells])
        return f
    hi=[extra(box_bm(.0935,.0616,.0005),lid,(0,0,.0004+Z))]+[screw(st,(x*.0430,y,.0076+Z),.0014,(0,0,0),x*3+y*90) for x in(-1,1) for y in(-.0215,.0020)]+[extra(torus(RW+.0007,.0004,48,8),lid,(x,WY,.0075+Z)) for x in wells]+[extra(box_bm(.0130,.0009,.0004),lid,(0,WY+k*.0026,.0075+Z)) for k in range(-2,3)]
    add('tape',shell(3,48),sh,(0,0,Z),r=0,lo_make=shell(1,24),hi=hi)
    for x,wound in zip(wells,(.0086,.0070)):
        add('tape',lambda:cyl_bm(wound,.0008,40),film,(x,WY,Z+.0032),r=.0002,lo_r=0,lo_make=lambda:cyl_bm(wound,.0008,20))
        # the hub: a collar with six teeth looking inwards, 1.2 mm under the face of the shell
        def hub(n):
            def f():
                o=[(.0060,-.0018),(.0060,.0014),(.0056,.0018),(.0044,.0018),(.0042,.0014),(.0042,-.0018)] if n>30 else [(.0060,-.0018),(.0060,.0018),(.0042,.0018),(.0042,-.0018)];b=[lathe_bm(o,n)]
                for i in range(6):b.append(moved(box_bm(.0018,.0011,.0026),(.0035*math.cos(i*PI/3+x*20),.0035*math.sin(i*PI/3+x*20),-.0002),(0,0,i*PI/3+x*20)))
                return join(b)
            return f
        add('tape',hub(48),reel,(x,WY,Z+.0045),r=0,lo_make=hub(20));add('tape',lambda:cyl_bm(.0041,.0004,24),lid,(x,WY,Z+.0037),r=0,lo_make=lambda:cyl_bm(.0041,.0004,12))
    add('tape',lambda:box_bm(.0935,.0085,.0156),lid,(0,-.0278,Z),r=.0022,hi=[extra(box_bm(.020,.0006,.0010),sh,(0,-.0318,.0060+Z))])
    lines=[extra(box_bm(.080,.0030,.0003),red,(0,.0262,.00790+Z)),extra(text_bm('ЗАПИСЬ',.0100,.0002),pen,(-.0145,.0160,.00790+Z)),extra(box_bm(.076,.0003,.0002),pen,(0,.0095,.00785+Z))]
    add('tape',lambda:box_bm(.084,.0235,.0005),paper,(0,.0172,.00760+Z),r=0,hi=lines)
    for i in range(6):add(f'n{i+1}',lambda:box_bm(.0130,.0120,.0003),paper,(.0215,.0162,.00812+Z),r=0,hi=[extra(text_bm(str(i+1),.0120,.0002),pen,(.0215,.0162,.00830+Z),(0,0,.06*(i-2)))])
    f=build('tape',P,1024,cage=.0007,ray=.003,weights={f'n{i+1}':1.3 for i in range(6)},shadows=[('shadow',('tape',),(0,0,.0003),(.160,.128),False,.03)]);return [o for o in f if o.name in('tape','n3','shadow')],f,(.35,-1.3,1.9)

reset();r=globals()[what]();show,every=(r[0],r[0]) if len(r)==2 else r[:2];view=r[-1]
if shots:
    for o in every:o.hide_render=o not in show
    os.makedirs(shots,exist_ok=True);picture(show,f'{shots}/{what}-1.jpg',view=view)
