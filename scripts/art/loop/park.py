"""Things of the amusement park. blender -b -P scripts/art/loop/park.py -- pult|booth [picture dir]"""
import sys,os,math
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
PI=math.pi;a=sys.argv[sys.argv.index('--')+1:];what=a[0];shots=a[1] if len(a)>1 else None

def wood(name,hexc=None,wear=1.,along=(1,1,.05),seed=0):
    """boards: with hexc painted years ago, the paint has come off along the grain; without it bare and grey"""
    k=N(name);grain=k.noise(46,7,.7,along,seed);big=k.noise(2.4,5,.6,seed=seed+1);mid=k.noise(11,6,.65,tuple(max(x,.25) for x in along),seed+2);fine=k.noise(120,3,.6,along,seed+3);cav=k.cavity(.02)
    bare=k.mix(k.step(grain,.30,.70),lin(0x2f2820),lin(0x857a68));bare=k.mix(k.math('MULTIPLY',k.step(big,.45,.70),.5),bare,lin(0x4a4436));dirt=k.math('MULTIPLY',k.step(cav,.08,.65),.85,clamp=True)
    if hexc is None:return k.done(k.mix(dirt,bare,lin(0x14110c)),k.math('ADD',.62,k.math('MULTIPLY',grain,.25)),0,grain,.0012)
    c=lin(hexc);base=k.mix(k.step(big,.36,.64),tuple(x*.70 for x in c),tuple(min(1,x*1.12+.012) for x in c));base=k.mix(k.math('MULTIPLY',k.step(fine,.52,.66),.30),base,tuple(x*.45+.02 for x in c))
    e=k.edge(.010);w=k.math('ADD',k.math('MULTIPLY',e,.20*wear),k.math('ADD',k.math('MULTIPLY',mid,.55),k.math('ADD',k.math('MULTIPLY',grain,.32),k.math('MULTIPLY',big,.14))));t=.625-.035*wear;chip=k.step(w,t,t+.018)
    col=k.mix(chip,base,bare);col=k.mix(dirt,col,lin(0x15120d));h=k.math('SUBTRACT',k.math('MULTIPLY',grain,.45),k.math('MULTIPLY',chip,.6));return k.done(col,k.math('ADD',.50,k.math('MULTIPLY',chip,.32)),0,h,.0012)
def join(bs):
    b=bmesh.new()
    for x in bs:me=bpy.data.meshes.new('t');x.to_mesh(me);x.free();b.from_mesh(me);bpy.data.meshes.remove(me)
    return b
def boards(w,d,h,n,seed=1,flat=False):
    """a wall w x h made of n boards d thick, not one of them quite like the next; flat: they lie, w long"""
    r=random.Random(seed);l=[]
    for i in range(n):
        s=(h if flat else w)/n;b=box_bm(w,d,s-.004) if flat else box_bm(s-.004,d,h-r.random()*.006);o=-(h if flat else w)/2+s*(i+.5);bmesh.ops.translate(b,verts=b.verts,vec=(0,(r.random()-.5)*.004,o) if flat else (o,(r.random()-.5)*.004,0));l.append(b)
    return join(l)
def nails(m,pts,rot=(PI/2,0,0)):return [extra(cyl_bm(.0045,.003,12),m,p,rot) for p in pts]

def pult():
    """the wheel's control stand: a sheet steel pillar with a door and a sloping desk; the front looks at -Y; one node"""
    cream=paint('cream',0x9d957b,1.05,1.1,.55,.012,1);blue=paint('blue',0x5f7f86,1.1,1.,.5,.012,4);dark=paint('dark',0x2c2f2a,.9,1.3,.6,.010,7);steel=metal('steel',0x8c8d88,.42,.9,0x3a2a1c,3);black=plastic('black',0x1b1b19,.45,5);red=plastic('red',0x7c1a12,.38,2,1.,0x5a4a3a,.8);green=plastic('green',0x27482c,.38,9,1.,0x5a4a3a,.8)
    brass=metal('brass',0x9a7b42,.36,1.,0x2a2414,6);white=ink('white',0xc4bc9e,.65,.7,0x4b5a5a,1);sign=paint('sign',0x6b2018,.9,1.,.45,.006,11);card=paint('card',0xb9b092,.5,.8,.5,.004,9);inkd=ink('inkd',0x1f1a14,.6,.5,0x9c937a,2)
    P=[];add=lambda *p,**k:P.append(solid('pult',*p,**k));F=-.17;FR=(PI/2,0,0)
    add(lambda:box_bm(.62,.46,.05),paint('slab',0x6a675d,.2,.2,.9,.01,14),(0,0,.020),r=.008,dent=.0018)
    add(lambda:box_bm(.50,.34,.90),cream,(0,0,.49),r=.009,dent=.0014,hi=[screw(steel,(x*.232,F-.0005,z),.0055,slot=x+z*7) for x in(-1,1) for z in(.07,.90)])
    for i in range(5):
        for s in(-1,1):add(lambda:box_bm(.008,.16,.012),dark,(s*.2505,0,.80-i*.028),r=.002,lo_r=0)
    # a low door with a lock, hinges on the left
    add(lambda:box_bm(.40,.014,.36),cream,(0,F-.006,.265),r=.004,dent=.001)
    for z in(.15,.38):add(lambda:cyl_bm(.0075,.06,20),steel,(-.207,F-.010,z),r=.001,lo_r=0,lo_make=lambda:cyl_bm(.0075,.06,8))
    add(lambda:cyl_bm(.013,.010,28),steel,(.168,F-.017,.27),FR,r=.002,lo_r=0,lo_make=lambda:cyl_bm(.013,.010,10),hi=[extra(cyl_bm(.0046,.004,3),black,(.168,F-.0225,.27),FR)])
    # the sign, and the hook with the key under it
    add(lambda:box_bm(.36,.004,.100),sign,(0,F-.003,.745),r=.0012,lo_r=0,hi=[extra(text_bm('ПУСК КОЛЕСА',.052,.0005),white,(0,F-.0055,.745),FR),*[screw(brass,(x*.168,F-.005,.745),.0036) for x in(-1,1)]])
    hook=[(.17,F+.004,.640),(.17,F-.030,.6375),(.17,F-.043,.6365),(.17,F-.048,.6440)];add(lambda:tube_bm(hook,.0026,12),steel,r=0,lo_make=lambda:tube_bm(hook,.0026,4));add(lambda:cyl_bm(.010,.004,20),steel,(.17,F-.001,.640),FR,r=.001,lo_r=0,lo_make=lambda:cyl_bm(.010,.004,8))
    # the desk: a neck cut at the slope, a thick lid, everything on it sits square to the slope
    t=.38;C=Vector((0,0,.985));R=Matrix.Rotation(t,3,'X');on=lambda x,y,h=0:tuple(C+R@Vector((x,y,.025+h)))
    def neck():
        b=box_bm(.47,.31,.10)
        for v in b.verts:v.co.z=(.985+v.co.y*math.tan(t)-.022 if v.co.z>0 else .90)
        return b
    add(neck,dark,r=.002,lo_r=0)
    tx=lambda s,x,y,z,m=white:extra(text_bm(s,z,.0004),m,on(x,y,.0004),(t,0,0))
    add(lambda:box_bm(.60,.46,.05),blue,tuple(C),(t,0,0),r=.007,dent=.001,hi=[tx('ПУСК',-.17,-.045,.020),tx('СТОП',0,-.050,.020),tx('ЗВОНОК',.17,-.045,.020),tx('СВЕТ',-.17,-.178,.016),tx('ХОД',0,-.178,.016),tx('ТОРМОЗ',.17,-.178,.016),*[screw(steel,on(x*.275,y,.0),.0048,(t,0,0),x+y*9) for x in(-1,1) for y in(-.205,.205)]])
    for x,m,q in((-.17,green,.019),(0,red,.027),(.17,black,.019)):
        ring=[(.0001,-.002),(q+.009,-.002),(q+.009,.004),(q+.005,.008),(q+.001,.008),(q+.001,.002),(.0001,.002)];cap=[(q,.002),(q,.015),(q*.86,.0195),(.0001,.0212)] if q<.02 else [(.014,.002),(.014,.013),(q,.016),(q+.001,.022),(q*.80,.029),(.0001,.0325)]
        add(lambda:lathe_bm(ring,36),steel,on(x,.005),(t,0,0),r=0,lo_make=lambda:lathe_bm(ring,14));add(lambda:lathe_bm(cap,36),m,on(x,.005),(t,0,0),r=0,lo_make=lambda:lathe_bm(cap,14))
    for x,z in((-.17,.5),(0,-.7),(.17,.2)):
        add(lambda:cyl_bm(.021,.006,32),black,on(x,-.125,.003),(t,0,0),r=.0015,lo_r=0,lo_make=lambda:cyl_bm(.021,.006,12));add(lambda:box_bm(.010,.040,.017),black,on(x,-.125,.0135),(t,0,z),r=.003,lo_r=.002,hi=[extra(box_bm(.002,.014,.0006),white,tuple(Vector(on(x,-.125,.0222))+R@(Matrix.Rotation(z,3,'Z')@Vector((0,.011,0)))),(t,0,0))])
    # a voltmeter and two dead lamps at the top
    dial=[(.0001,.004),(.050,.004),(.050,.010),(.054,.014),(.059,.012),(.061,.004),(.061,-.002),(.0001,-.002)]
    def nd():b=box_bm(.0016,.040,.0008);bmesh.ops.translate(b,verts=b.verts,vec=(0,.018,0));return b
    ticks=[extra((lambda b:(bmesh.ops.translate(b,verts=b.verts,vec=(0,.040,0)),b)[1])(box_bm(.0012,.0075 if i%2 else .0110,.0004)),inkd,on(-.17,.110,.0050),(t,0,(i-4)*.26)) for i in range(9)]
    P.append(solid('pult',lambda:lathe_bm(dial,48),black,on(-.17,.125),(t,0,0),r=0,lo_make=lambda:lathe_bm(dial,18),hi=[extra(cyl_bm(.0498,.0010,48),card,on(-.17,.125,.0044),(t,0,0)),extra(text_bm('В',.018,.0002),inkd,on(-.17,.107,.0052),(t,0,0)),extra(nd(),red,on(-.17,.112,.0060),(t,0,1.0))]))
    for q in ticks:P[-1].hi.append(q)
    for x,m in((0,green),(.17,red)):
        seat=[(.0001,-.002),(.022,-.002),(.022,.004),(.018,.008),(.0145,.008),(.0140,.012),(.0110,.018),(.0001,.0215)];add(lambda:lathe_bm(seat,32),brass,on(x,.125),(t,0,0),r=0,lo_make=lambda:lathe_bm(seat,14),hi=[extra(lathe_bm([(.0144,.007),(.0142,.0125),(.0112,.0186),(.0001,.0222)],32),m,on(x,.125),(t,0,0))])
    return build('pult',P,2048),(.7,-1.9,1.0)

def booth():
    """the autodrome's ticket booth: painted boards on a frame, a counter, a felt roof, a sign; open window at the front (-Y); one node"""
    blue=wood('blue',0x55757c,1.,seed=2);blue2=wood('blue2',0x4c6b73,1.3,seed=9);cream=wood('cream',0x9c9478,1.1,(.05,1,1),5);bare=wood('bare',None,along=(.05,1,1),seed=4);floor=wood('floor',None,along=(1,.05,1),seed=12);frame=wood('frame',0x8d866d,1.2,seed=7);felt=paint('felt',0x2b2c28,.4,.3,.9,.01,13);tin=metal('tin',0x8c8d88,.5,1.1,0x3a2314,3);nail=metal('nail',0x5b4a3a,.6,1.2,0x2c180c,8)
    sign=paint('sign',0xb9b092,.9,1.2,.5,.012,9);red=paint('red',0x6f2118,1.0,1.,.5,.006,11);inkd=ink('inkd',0x1f1a14,.6,.5,0x9c937a,2);plate=paint('plate',0xb9b092,.8,1.2,.45,.007,15)
    P=[];add=lambda *p,**k:P.append(solid('booth',*p,**k));FR=(PI/2,0,0);SD=(0,0,PI/2)
    add(lambda:boards(1.60,1.30,.10,1),felt,(0,0,-.025),r=.004,lo_r=0,lo_make=lambda:box_bm(1.60,1.30,.10));add(lambda:boards(1.50,1.18,.012,11,3),floor,(0,0,.031),r=.0015,lo_r=0,lo_make=lambda:box_bm(1.50,1.18,.012))
    wall=lambda w,n,s:dict(make=lambda:boards(w,.026,2.02,n,s),lo_make=lambda:box_bm(w,.028,2.02))
    q=wall(1.52,12,21);add(q['make'],blue,(0,.62,1.05),r=.0025,lo_r=0,lo_make=q['lo_make'],hi=nails(nail,[(-.76+.1267*(i+.5),.62-.0140,z) for i in range(12) for z in(.16,1.94)]))
    for s in(-1,1):
        q=wall(1.20,9,30+s);add(q['make'],blue,(s*.78,0,1.05),(0,0,s*PI/2),r=.0025,lo_r=0,lo_make=q['lo_make'],hi=nails(nail,[(s*.7945,-.60+.1333*(i+.5),z) for i in range(9) for z in(.16,1.94)],(0,PI/2,0)))
        for y in(-.61,.62):add(lambda:box_bm(.055,.055,2.10),frame,(s*.782,y,1.05),r=.004)
        add(lambda:box_bm(.030,1.17,.050),frame,(s*.752,0,1.02),r=.003,lo_r=0)
    # the front below the counter, the pay plate, the counter, the board with the sign, the visor
    add(lambda:boards(1.50,.028,.93,7,41,True),blue2,(0,-.602,.515),r=.0025,lo_r=0,lo_make=lambda:box_bm(1.50,.030,.93),hi=nails(nail,[(x*.70,-.6165,.05+.1329*(i+.5)) for x in(-1,1) for i in range(7)]))
    add(lambda:box_bm(.30,.004,.20),plate,(-.42,-.6215,.72),r=.0012,lo_r=0,hi=[extra(text_bm('ЦЕНА БИЛЕТА',.030,.0005),inkd,(-.42,-.6240,.772),FR),extra(text_bm('20 коп.',.056,.0005),red,(-.42,-.6240,.722),FR),extra(text_bm('дети 10 коп.',.026,.0005),inkd,(-.42,-.6240,.664),FR),*[screw(tin,(-.42+x*.135,-.6235,.72+z*.085),.0036,slot=x+z) for x in(-1,1) for z in(-1,1)]])
    add(lambda:boards(1.56,.0400,.42,3,51,True),bare,(0,-.52,1.0125),(PI/2,0,0),r=.004,lo_r=.004,lo_make=lambda:box_bm(1.56,.0400,.42))
    add(lambda:box_bm(1.50,.030,.36),cream,(0,-.615,1.915),r=.003,lo_r=0)
    add(lambda:box_bm(1.22,.010,.27),sign,(0,-.636,1.915),r=.003,lo_r=0,dent=.001,hi=[extra(text_bm('КАССА',.215,.0008),red,(0,-.6418,1.915),FR),*[screw(tin,(x*.590,-.6415,1.915+z*.115),.005,slot=x+z) for x in(-1,1) for z in(-1,1)]])
    add(lambda:box_bm(1.50,.05,.045),frame,(0,-.605,1.715),r=.004,lo_r=0)
    # a shelf inside, the roof with a tin drip edge
    add(lambda:box_bm(1.46,.24,.022),bare,(0,.485,1.32),r=.002,lo_r=0)
    for x in(-.55,.55):add(lambda:box_bm(.020,.20,.16),frame,(x,.50,1.228),r=.002,lo_r=0)
    add(lambda:box_bm(1.80,1.62,.050),felt,(0,-.06,2.130),(.035,0,0),r=.006,dent=.002)
    for y,w in((-.875,1.82),(.755,1.82)):add(lambda:box_bm(w,.006,.070),tin,(0,y,2.128-(.03 if y<0 else -.028)),r=.0015,lo_r=0)
    for s in(-1,1):add(lambda:box_bm(.006,1.62,.070),tin,(s*.907,-.06,2.130),(.035,0,0),r=.0015,lo_r=0)
    return build('booth',P,2048,cage=.006,ray=.02),(.75,-1.9,.55)

reset();show,view=globals()[what]()
if shots:os.makedirs(shots,exist_ok=True);picture(show,f'{shots}/{what}-1.jpg',view=view)
