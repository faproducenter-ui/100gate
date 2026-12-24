"""Small things that are taken in the hand. blender -b -P scripts/art/loop/handheld.py -- fuse|key|battery|tape [picture dir]
The middle of each thing is at the origin; the key hangs from it. Sizes are real, except that key and battery are a quarter larger, to be found."""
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
def outline(pts,d):
    """a flat shape in the XZ plane, d thick along Y"""
    b=bmesh.new();f=b.faces.new([b.verts.new((x,-d/2,z)) for x,z in pts]);r=bmesh.ops.extrude_face_region(b,geom=[f]);bmesh.ops.translate(b,verts=[v for v in r['geom'] if isinstance(v,bmesh.types.BMVert)],vec=(0,d,0));bmesh.ops.recalc_face_normals(b,faces=b.faces);return b

def fuse():
    """a cartridge fuse for a switchboard: a porcelain block, steel end plates on screws, copper blades along X, 29 cm over the blades"""
    por=plastic('por',0xb7ae98,.22,3,.6,0x4a4030,.25);steel=metal('steel',0x85857e,.42,1.,0x3a2614,4,.5);cop=metal('cop',0x9a5c38,.40,1.1,0x2b1d12,6,.5);inkb=ink('inkb',0x2a2723,.5,.5,0xb7ae98,2);P=[];add=P.append
    marks=[extra(text_bm('ПН-2',.021,.0003),inkb,(-.030,-.0291,.008),(PI/2,0,0)),extra(text_bm('100 А  380 В',.0125,.0003),inkb,(-.018,-.0291,-.011),(PI/2,0,0)),extra(text_bm('1984',.0095,.0003),inkb,(.045,-.0291,-.0165),(PI/2,0,0))]
    top=[extra(text_bm('ПН-2',.021,.0003),inkb,(-.030,-.006,.0291)),extra(text_bm('100 А',.0125,.0003),inkb,(.036,-.006,.0291))]
    add(solid('fuse',lambda:box_bm(.146,.058,.058),por,r=.0085,seg=4,hi=marks+top))
    for s in(-1,1):
        add(solid('fuse',lambda:box_bm(.0045,.060,.060),steel,(s*.0750,0,0),r=.0012,lo_r=0,hi=[screw(steel,(s*.0772,y*.0215,z*.0215),.0042,(0,s*PI/2,0),y+z*2) for y in(-1,1) for z in(-1,1)]))
        add(solid('fuse',lambda:box_bm(.010,.030,.012),cop,(s*.0815,0,0),r=.0012,lo_r=0))
        add(solid('fuse',lambda:outline([(-.032,-.013),(.026,-.013),(.032,-.007),(.032,.007),(.026,.013),(-.032,.013)],.0055),cop,(s*.113,0,0),(PI/2,0,0 if s>0 else PI),r=.0009,lo_r=0))
    return build('fuse',P,1024,cage=.0035,ray=.010),(1.1,-1.7,1.2)

def key():
    """the key of the switchroom: a bow, a stem, a bit with notches, a wire ring and a stamped tin tag; it hangs from the origin down"""
    st=metal('st',0x8b867a,.36,.9,0x35230f,3,.4);tin=metal('tin',0xa39c85,.42,.9,0x40301c,8,.6);inkb=ink('inkb',0x241c12,.6,.45,0x8f8a74,2);P=[];add=P.append
    add(solid('key',lambda:torus(.0165,.0011,40,8),st,(0,0,-.0165),(PI/2,0,1.1),r=0,lo_make=lambda:torus(.0165,.0011,16,4)))
    add(solid('key',lambda:torus(.0190,.0042,40,14),st,(0,0,-.0500),(PI/2,0,0),r=0,lo_make=lambda:torus(.0190,.0042,18,6)))
    prof=[(.0001,.0375),(.0058,.0375),(.0066,.034),(.0058,.0305),(.0043,.029),(.0043,-.0365),(.0030,-.0385),(.0001,-.0385)]
    add(solid('key',lambda:lathe_bm(prof,28),st,(0,0,-.1060),r=0,lo_make=lambda:lathe_bm(prof,10)))
    bit=[(0,-.012),(.0205,-.012),(.0205,-.0065),(.0140,-.0065),(.0140,-.0035),(.0205,-.0035),(.0205,.0035),(.0110,.0035),(.0110,.0062),(.0205,.0062),(.0205,.012),(0,.012)]
    add(solid('key',lambda:outline(bit,.0042),st,(.0025,0,-.1260),r=.0005,lo_r=0))
    add(solid('key',lambda:box_bm(.066,.0018,.040),tin,(-.034,-.0085,-.050),(0,.5,0),r=.0007,lo_r=0,hi=[extra(text_bm('ЩИТ.',.0215,.0002),inkb,(-.0365,-.0095,-.0515),(PI/2,.5,0)),extra(torus(.0040,.0009,24,8),st,(-.0085,-.0094,-.0365),(PI/2,0,0))]))
    return build('key',P,1024,cage=.0012,ray=.004),(.7,-2.2,.5)

def battery():
    """a nine volt battery of the time, standing on its end: a printed steel can, two snaps"""
    dark=paint('dark',0x243038,.55,.6,.42,.0012,4,.12);red=paint('red',0xa2472a,.55,.6,.42,.0012,6,.12);cream=ink('cream',0xcfc6aa,.5,.4,0x3a3a38,1);tin=metal('tin',0xa8a498,.34,.8,0x3a2c1a,5,.3);card=plastic('card',0x2a2119,.7,7,.4);P=[];add=P.append;hi=[]
    # the red band is a sleeve a hair wider than the can
    hi.append(extra((lambda b:(bev(b,.0026,3),b)[1])(box_bm(.03285,.02160,.0195)),red,(0,0,.0185)))
    for s,rz in((-1,0),(1,PI)):
        y=s*.01095;hi+=[extra(text_bm('КРОНА',.0092,.0002),cream,(0,y,.0185),(PI/2,0,rz)),extra(text_bm('9 В',.0145,.0002),cream,(0,s*.01075,-.0035),(PI/2,0,rz)),extra(text_bm('ГОСТ 12.87',.0040,.0002),cream,(0,s*.01075,-.0205),(PI/2,0,rz)),extra(box_bm(.024,.0004,.0006),cream,(0,s*.01075,-.0155))]
    add(solid('battery',lambda:box_bm(.0325,.0213,.0600),dark,r=.0026,seg=4,hi=hi))
    add(solid('battery',lambda:box_bm(.0285,.0173,.0012),card,(0,0,.0303),r=.0004,lo_r=0))
    stud=[(.0001,.0046),(.0030,.0046),(.0037,.0040),(.0037,.0030),(.0031,.0022),(.0031,.0006),(.0044,.0002),(.0044,-.0006),(.0001,-.0006)];cup=[(.0001,.0010),(.0034,.0010),(.0034,.0038),(.0044,.0044),(.0052,.0038),(.0052,-.0006),(.0001,-.0006)]
    for x,p in((-.0078,stud),(.0078,cup)):add(solid('battery',lambda:lathe_bm(p,28),tin,(x,0,.0312),r=0,lo_make=lambda:lathe_bm(p,10)))
    return build('battery',P,512,cage=.0018,ray=.005),(.9,-2.1,1.0)

def tape():
    """a small video cassette lying label up, its top looks at -Y from above: shell, window with two reels, the tape's lid; n1..n6 are the numbers on the label"""
    sh=plastic('sh',0x1d2022,.50,3,.5,0x6a6252,.7);lid=plastic('lid',0x141617,.38,5,.5,0x6a6252,.7);glass=plastic('glass',0x0b0c0d,.12,7,.6,0x5a5244,.3);reel=plastic('reel',0xb9b3a0,.45,9,.4);film=plastic('film',0x2a1a12,.3,11,.5);paper=plastic('paper',0xb8ae92,.82,8,.35,0x6b5f48,.2);red=ink('red',0x86301f,.7,.5,0xb8ae92,2);pen=ink('pen',0x22303f,.7,.25,0xb8ae92,4);st=metal('st',0x8b867a,.36,.9,0x35230f,3,.3);P=[];add=P.append
    hi=[]
    for x in(-.0205,.0205):
        hi+=[extra(cyl_bm(.0115 if x<0 else .0085,.0006,48),film,(x,-.0135,.00755)),extra(cyl_bm(.0058,.0008,32),reel,(x,-.0135,.00765)),extra(cyl_bm(.0032,.0010,24),lid,(x,-.0135,.00770))]
        hi+=[extra(box_bm(.0012,.0028,.0011),reel,(x+.0030*math.cos(t),-.0135+.0030*math.sin(t),.00772),(0,0,t+PI/2)) for t in(.3,.3+PI*2/3,.3+PI*4/3)]
    hi+=[extra(box_bm(.0935,.0616,.0005),lid,(0,0,.0004))]+[screw(st,(x*.0430,y,.0076),.0014,(0,0,0),x*3+y*90) for x in(-1,1) for y in(-.0265,.0020)]
    add(solid('tape',lambda:box_bm(.095,.0625,.015),sh,r=.0016,seg=3,hi=hi))
    # the window is a shallow step in the shell; the label is glued above it, the lid covers the tape at the front edge
    add(solid('tape',lambda:box_bm(.0935,.0085,.0156),lid,(0,-.0278,0),r=.0022,hi=[extra(box_bm(.020,.0006,.0010),sh,(0,-.0318,.0060))]))
    lines=[extra(box_bm(.080,.0030,.0003),red,(0,.0262,.00790)),extra(text_bm('ЗАПИСЬ',.0100,.0002),pen,(-.0145,.0160,.00790)),extra(box_bm(.076,.0003,.0002),pen,(0,.0095,.00785))]
    add(solid('tape',lambda:box_bm(.084,.0235,.0005),paper,(0,.0172,.00760),r=0,hi=lines))
    for i in range(6):add(solid(f'n{i+1}',lambda:box_bm(.0130,.0120,.0003),paper,(.0215,.0162,.00812),r=0,hi=[extra(text_bm(str(i+1),.0120,.0002),pen,(.0215,.0162,.00830),(0,0,.06*(i-2)))]))
    f=build('tape',P,1024,cage=.0008,ray=.003,weights={f'n{i+1}':1.3 for i in range(6)});return [o for o in f if o.name in('tape','n3')],f,(.35,-1.3,1.9)

reset();r=globals()[what]();show,every=(r[0],r[0]) if len(r)==2 else r[:2];view=r[-1]
if shots:
    for o in every:o.hide_render=o not in show
    os.makedirs(shots,exist_ok=True);picture(show,f'{shots}/{what}-1.jpg',view=view)
