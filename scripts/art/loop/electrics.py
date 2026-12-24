"""Line box, and the small electrical things that are taken in the hand. blender -b -P scripts/art/loop/electrics.py -- linebox [picture dir]"""
import sys,os,math
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
PI=math.pi;a=sys.argv[sys.argv.index('--')+1:];what=a[0];shots=a[1] if len(a)>1 else None

def linebox():
    """a street switch cabinet, 54 x 26 x 76 cm on an angle-iron stand; the door faces -Y. Nodes: body, arm (pivot on its axle), lamp1, lamp2, plate1..3"""
    cream=paint('cream',0x9d957b,1.05,1.1,.55,.014,1);blue=paint('blue',0x4b6a70,1.1,1.,.5,.014,4);dark=paint('dark',0x2c2f2a,.9,1.3,.6,.010,7);red=plastic('red',0x7c1a12,.38,2,1.,0x5a4a3a,.8);steel=metal('steel',0x8c8d88,.42,.9,0x3a2a1c,3);black=plastic('black',0x1b1b19,.5,5);
    brass=metal('brass',0x9a7b42,.36,1.,0x2a2414,6);white=ink('white',0xc4bc9e,.65,.85,0x4b5a5a,1);inkd=ink('inkd',0x1f1a14,.6,.7,0x9c937a,2);plate=paint('plate',0xb9b092,.8,1.2,.45,.007,9);redp=paint('redp',0x74241b,.8,1.,.45,.004,11)
    P=[];add=P.append;F=-.13                           # the front of the case
    # stand: four legs of angle iron with feet, a cross brace, bolted to a slab
    for x in(-.235,.235):
        for y in(-.10,.10):
            def leg():
                b=box_bm(.038,.005,.46);bmesh.ops.translate(b,verts=b.verts,vec=(0,.0165,0));c=box_bm(.005,.033,.46);bmesh.ops.translate(c,verts=c.verts,vec=(.0165,-.0025,0));me=bpy.data.meshes.new('t');c.to_mesh(me);b.from_mesh(me);c.free();return b
            sx,sy=(1 if x>0 else -1),(1 if y>0 else -1);add(solid('body',leg,dark,(x,y,.29),(0,0,0 if sx>0 and sy>0 else PI/2 if sx<0 and sy>0 else PI if sx<0 else -PI/2),r=.0012,lo_r=0,seg=2))
            add(solid('body',lambda:box_bm(.09,.075,.007),dark,(x,y,.0615),r=.002,lo_r=0,hi=[screw(steel,(x-sx*.026,y,.066),.0075,(0,0,0),.4+x*9)]))
    for y in(-.115,.115):add(solid('body',lambda:box_bm(.45,.005,.036),dark,(0,y,.36),r=.0012,lo_r=0))
    add(solid('body',lambda:box_bm(.66,.40,.058),paint('slab',0x6a675d,.2,.2,.9,.01,14),(0,0,.029),r=.008,dent=.002))
    # the case: sheet steel with rolled edges and dents, a hood with a drip edge, louvres on the sides
    add(solid('body',lambda:box_bm(.54,.26,.76),cream,(0,0,.89),r=.010,dent=.0016,hi=[screw(steel,(x,F-.0005,z),.0055,slot=x*7+z) for x in(-.255,.255) for z in(.53,1.25)]))
    def hood():
        b=box_bm(.62,.35,.03);
        for v in b.verts:
            if v.co.z>0:v.co.x*=.90;v.co.y*=.80;v.co.z+=.012
        return b
    add(solid('body',hood,cream,(0,-.012,1.287),r=.005,dent=.0012));add(solid('body',lambda:box_bm(.625,.006,.026),cream,(0,-.186,1.262),r=.002,lo_r=0));
    for s in(-1,1):add(solid('body',lambda:box_bm(.006,.35,.026),cream,(s*.3095,-.012,1.262),r=.002,lo_r=0))
    for s in(-1,1):
        for i in range(5):
            def lou():
                b=box_bm(.014,.15,.020)
                for v in b.verts:
                    if v.co.z>0:v.co.x*=.12
                return b
            add(solid('body',lou,cream,(s*.272,0,1.12-i*.030),r=.0018,lo_r=0))
    # the door: a pressed panel with a fold round it, hinges, a lock, the place of the switch
    door=[extra(text_bm('ЛИНИЯ',.034,.0004),white,(0,F-.0165,.985),(PI/2,0,0)),extra(text_bm('380 В',.050,.0004),white,(0,F-.0165,.675),(PI/2,0,0))]
    door+=[extra(text_bm('ВКЛ',.022,.0004),white,(.108,F-.0165,.945),(PI/2,0,0)),extra(text_bm('ОТКЛ',.022,.0004),white,(.112,F-.0165,.775),(PI/2,0,0))]
    # a lightning bolt in a triangle: the sign of high voltage, painted through a stencil
    def tri(k):
        b=bmesh.new();v=[b.verts.new((math.sin(t)*.050*k,math.cos(t)*.050*k-.008,0)) for t in(0,PI*2/3,PI*4/3)];f=b.faces.new(v[::-1]);bmesh.ops.solidify(b,geom=[f],thickness=.0005);bmesh.ops.triangulate(b,faces=b.faces);bmesh.ops.recalc_face_normals(b,faces=b.faces);return b
    def bolt():
        b=bmesh.new();v=[b.verts.new((x*.001,y*.001,0)) for x,y in((4,22),(-9,-2),(-1,-2),(-5,-24),(10,4),(2,4))];f=b.faces.new(v[::-1]);bmesh.ops.solidify(b,geom=[f],thickness=.0005);bmesh.ops.triangulate(b,faces=b.faces);bmesh.ops.recalc_face_normals(b,faces=b.faces);return b
    door+=[extra(tri(1),redp,(-.165,F-.0170,.70),(PI/2,0,0),False),extra(tri(.80),plate,(-.165,F-.0180,.70),(PI/2,0,0),False),extra(bolt(),redp,(-.165,F-.0190,.70),(PI/2,0,0),False)]
    add(solid('body',lambda:box_bm(.475,.016,.69),blue,(0,F-.008,.88),r=.005,dent=.0011,hi=door))
    for z in(.64,.88,1.12):add(solid('body',lambda:cyl_bm(.0085,.075,24),steel,(-.2455,F-.012,z),r=.0012,lo_r=0,lo_make=lambda:cyl_bm(.0085,.075,8),hi=[extra(cyl_bm(.0052,.092,16),steel,(-.2455,F-.012,z))]))
    add(solid('body',lambda:cyl_bm(.015,.012,32),steel,(.205,F-.021,.88),(PI/2,0,0),r=.002,lo_make=lambda:cyl_bm(.015,.012,12),lo_r=0,hi=[extra(cyl_bm(.0052,.004,3),black,(.205,F-.0275,.88),(PI/2,0,0)),screw(steel,(.205,F-.0165,.915),.004)]))
    # the switch: a cast frame on four screws, a slot the handle travels in, stops
    add(solid('body',lambda:box_bm(.130,.012,.235),dark,(0,F-.021,.86),r=.005,hi=[screw(steel,(x*.052,F-.0275,.86+z*.102),.0048,slot=x+z*2) for x in(-1,1) for z in(-1,1)]))
    add(solid('body',lambda:box_bm(.040,.0022,.185),black,(0,F-.0280,.86),r=.0008,lo_r=0))
    add(solid('body',lambda:cyl_bm(.024,.014,32),steel,(0,F-.033,.86),(PI/2,0,0),r=.003,lo_make=lambda:cyl_bm(.024,.014,14),lo_r=.002))
    # lamp seats
    for i,x in enumerate((-.055,.055)):
        add(solid('body',lambda:lathe_bm([(.0001,-.004),(.021,-.004),(.021,.003),(.017,.007),(.0145,.007),(.0145,.002),(.0001,.002)],32),brass,(x,F-.0205,1.035),(PI/2,0,0),r=0,lo_make=lambda:lathe_bm([(.0001,-.004),(.021,-.004),(.021,.003),(.017,.007),(.0145,.007),(.0145,.002),(.0001,.002)],14)))
        glass=lambda n:(lambda:lathe_bm([(.0143,0),(.0143,.004),(.0120,.0105),(.0072,.0150),(.0001,.0168)],n))
        add(solid(f'lamp{i+1}',glass(24),plastic(f'glass{i}',0x3a0c08 if i==0 else 0x0e2a14,.16,8+i,1.,0x2a2a22,.1),(x,F-.0205-.002,1.035),(PI/2,0,0),r=0,lo_make=glass(12)))
    # the cable comes up out of the ground through a gland
    add(solid('body',lambda:tube_bm([(.12,.02,.05),(.12,.02,.30),(.125,.018,.44),(.125,.018,.52)],.017,16),black,r=0,lo_make=lambda:tube_bm([(.12,.02,.05),(.12,.02,.44),(.125,.018,.52)],.017,8)))
    add(solid('body',lambda:cyl_bm(.028,.030,6),steel,(.125,.018,.497),r=.002,lo_r=0))
    # the handle: a flat forged arm and a turned grip across it
    def arm():
        b=box_bm(.024,.010,.135)
        for v in b.verts:
            if v.co.z>0:v.co.x*=.68
        return b
    A=(0,F-.045,.86);add(solid('arm',arm,steel,(0,F-.045,.917),r=.003,hi=[screw(steel,(0,F-.0505,.868),.007)]));add(solid('arm',lambda:cyl_bm(.0165,.014,24),steel,(0,F-.045,.86),(PI/2,0,0),r=.002,lo_make=lambda:cyl_bm(.0165,.014,10),lo_r=0))
    g=[(.0001,-.050),(.008,-.050),(.0135,-.045),(.0165,-.030),(.0150,-.010),(.0150,.010),(.0165,.030),(.0135,.045),(.008,.050),(.0001,.050)]
    add(solid('arm',lambda:lathe_bm(g,40),red,(0,F-.047,.985),(0,PI/2,0),r=0,lo_make=lambda:lathe_bm(g,14)))
    # number and address: enamel plates on two rivets; the game shows the one that belongs here
    for i,t in enumerate(('КОЛЕСО','КИОСК','ТРАМВАЙ')):
        z=1.155;hi=[extra(text_bm(f'ЛИНЕЙНЫЙ ЯЩИК {i+1}',.0255,.0005),inkd,(0,F-.0205,z+.020),(PI/2,0,0)),extra(text_bm(t,.034,.0005),redp,(0,F-.0205,z-.019),(PI/2,0,0)),*[screw(brass,(x*.150,F-.0202,z),.0036) for x in(-1,1)]]
        add(solid(f'plate{i+1}',lambda:box_bm(.330,.0035,.094),plate,(0,F-.0182,z),r=.0012,hi=hi))
    f=build('linebox',P,2048,weights={'arm':1.5,'lamp1':1.4,'lamp2':1.4,'plate1':1.35,'plate2':1.35,'plate3':1.35},pivots={'arm':A,'lamp1':(-.055,F-.0225,1.035),'lamp2':(.055,F-.0225,1.035)})
    return [o for o in f if o.name not in('plate2','plate3')],f

reset();show,every=globals()[what]()
if shots:
    for o in every:o.hide_render=o not in show
    os.makedirs(shots,exist_ok=True);picture(show,f'{shots}/{what}-1.jpg');s=bpy.context.scene
    c=s.camera;c.location=(.35,-1.0,1.15);c.rotation_euler=(Vector((0,-.13,.93))-c.location).to_track_quat('-Z','Y').to_euler();c.data.lens=48;s.render.filepath=f'{shots}/{what}-2.jpg';bpy.ops.render.render(write_still=True)
