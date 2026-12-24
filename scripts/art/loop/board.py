"""The switchboard of the institute. blender -b -P scripts/art/loop/board.py -- board [picture dir]
Nodes: panel (108 x 50 x 215 cm, three closed knife switches, two meters), live (the same with fuse clips instead of switches), base and lever (the big handle;
the lever stands up from its axle), needle (of a meter, up from its axle). panel and live stand on z = 0, the front looks at -Y."""
import sys,os,math
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
PI=math.pi;a=sys.argv[sys.argv.index('--')+1:];what=a[0];shots=a[1] if len(a)>1 else None;FR=(PI/2,0,0)

def board():
    body=paint('body',0x7d8679,.9,1.1,.5,.010,1);slab=plastic('slab',0x20211f,.30,5,3.,0x5a5244,.5);frame=plastic('frame',0x141412,.35,7);dial=paint('dial',0xc2baa0,.25,.4,.6,.004,9,.5);inkd=ink('inkd',0x1f1a14,.6,.2,0xc2baa0,2);white=ink('white',0xc4bc9e,.6,.5,0x2a2d29,3)
    cop=metal('cop',0x9a5c38,.38,1.,0x2b1d12,6);st=metal('st',0x8c8d88,.38,.9,0x3a2a1c,3);por=plastic('por',0xb0a78f,.25,11,1.,0x4a4030,.3);red=plastic('red',0x7c1a12,.36,13,1.,0x5a4a3a,.8);dark=paint('dark',0x2c2f2a,.9,1.3,.6,.008,15);sign=paint('sign',0xb9b092,.7,1.,.5,.005,17);redi=ink('redi',0x7a1f15,.6,.4,0xb9b092,4)
    P=[];S=-.2620                                      # the face of the slab
    def one(node):
        add=lambda *p,**k:P.append(solid(node,*p,**k))
        add(lambda:box_bm(1.06,.46,.08),dark,(0,.01,.04),r=.003,lo_r=0);add(lambda:box_bm(1.08,.50,2.07),body,(0,0,1.115),r=.007,dent=.0030)
        add(lambda:box_bm(1.0,.014,1.50),slab,(0,-.255,1.25),r=.002,lo_r=0,hi=[screw(st,(x*.47,S-.0005,z),.0085,slot=x+z*3) for x in(-1,1) for z in(.54,1.25,1.96)])
        add(lambda:box_bm(.96,.012,.36),body,(0,-.2550,.300),r=.004,hi=[extra(box_bm(.50,.012,.009),frame,(0,-.2585,.39-i*.026)) for i in range(6)]+[extra(box_bm(.50,.010,.009),body,(0,-.2625,.401-i*.026),(.5,0,0)) for i in range(6)])
        add(lambda:cyl_bm(.013,.012,28),st,(.40,-.266,.30),FR,r=.002,lo_r=0,lo_make=lambda:cyl_bm(.013,.012,10))
        # two meters: a square frame, an ivory dial set back in it; the needle is a part of the game
        for x in(-.24,.24):
            tick=[]
            for i in range(13):
                q=.70-i*1.40/12;L=.018 if i%3==0 else .011;R=.150-L/2;tick.append(extra(box_bm(.0022 if i%3==0 else .0014,.0008,L),inkd,(x+math.sin(-q)*R,S-.0036,1.690+math.cos(q)*R),(0,-q,0)))
            add(lambda:box_bm(.236,.006,.236),dial,(x,S,1.78),r=0,hi=tick+[extra(text_bm('V ~',.036,.0004),inkd,(x,S-.0036,1.752),FR),extra(text_bm('0      380      500',.0135,.0004),inkd,(x,S-.0036,1.858),FR),extra(cyl_bm(.012,.006,24),frame,(x,S-.004,1.690),FR)])
            for s in(-1,1):add(lambda:box_bm(.270,.024,.018),frame,(x,S-.011,1.78+s*.126),r=.003,lo_r=0);add(lambda:box_bm(.018,.024,.236),frame,(x+s*.126,S-.011,1.78),r=.003,lo_r=0)
        for k in range(3):
            x=(k-1)*.24
            for z in(1.40,1.08):
                s=1 if z>1.2 else -1;add(lambda:box_bm(.070,.022,.115),por,(x,S-.011,z+s*.01),r=.004,hi=[screw(st,(x,S-.0225,z+s*.052),.0065,slot=k+z)])
                for j in(-1,1):add(lambda:box_bm(.0035,.052,.042),cop,(x+j*(.0065 if node=='live' else .0095),S-.047,z-s*.020),r=.0008,lo_r=0)
                add(lambda:box_bm(.026,.004,.050),cop,(x,S-.0235,z-s*.016),r=.0008,lo_r=0)
                add(lambda:box_bm(.024,.005,.13),cop,(x,S-.004,z+s*.118),r=.001,lo_r=0,hi=[screw(st,(x,S-.0075,z+s*.160),.0065,slot=k*2+z)])
            if node=='panel':add(lambda:box_bm(.0140,.030,.36),cop,(x,S-.055,1.245),r=.0015,lo_r=0)
        if node=='panel':
            add(lambda:box_bm(.560,.026,.034),frame,(0,S-.066,1.300),r=.005);add(lambda:cyl_bm(.0125,.11,28),frame,(0,S-.125,1.300),FR,r=.003,lo_r=0,lo_make=lambda:cyl_bm(.0125,.11,10))
        t='ЛИНИЯ  380 / 220 В' if node=='panel' else 'ВВОД  ПН-2  100 А'
        add(lambda:box_bm(.36,.003,.070),sign,(0,S-.0014,.690),r=.001,lo_r=0,hi=[extra(text_bm(t,.034,.0004),inkd if node=='panel' else redi,(0,S-.0032,.690),FR),*[screw(st,(x*.168,S-.003,.690),.0036) for x in(-1,1)]])
    one('panel');one('live')
    # the big handle: a cast box with a slot, an axle, a flat bar with a turned grip
    add=lambda n,*p,**k:P.append(solid(n,*p,**k))
    add('base',lambda:box_bm(.17,.060,.32),dark,(0,.002,0),r=.008,hi=[extra(box_bm(.034,.004,.250),frame,(0,-.0275,0)),extra(text_bm('ВКЛ',.024,.0004),white,(-.052,-.0284,.105),FR),extra(text_bm('ОТКЛ',.024,.0004),white,(-.052,-.0284,-.105),FR)]+[screw(st,(x*.070,-.0285,z*.142),.006,slot=x+z*2) for x in(-1,1) for z in(-1,1)])
    for x in(-1,1):add('base',lambda:box_bm(.012,.040,.070),dark,(x*.026,-.040,0),r=.004,lo_r=0)
    add('lever',lambda:cyl_bm(.013,.080,24),st,(0,0,0),(0,PI/2,0),r=.002,lo_r=0,lo_make=lambda:cyl_bm(.013,.080,10));add('lever',lambda:box_bm(.024,.014,.300),st,(0,0,.140),r=.003)
    g=[(.0001,0),(.012,0),(.0155,.006),(.0150,.030),(.0185,.060),(.0195,.090),(.0165,.115),(.0100,.126),(.0001,.129)];add('lever',lambda:lathe_bm(g,36),red,(0,0,.270),r=0,lo_make=lambda:lathe_bm(g,12))
    add('needle',lambda:outline([(-.0022,-.012),(.0022,-.012),(.0007,.128),(-.0007,.128)],.0014),red,r=0)
    f=build('board',P,2048,cage=.005,ray=.014,weights={'lever':1.3,'base':1.2,'needle':4})
    d={o.name:o for o in f};d['live'].location.x=1.1;d['base'].location=(.55,-.27,.80);d['lever'].location=(.55,-.30,.80);d['lever'].rotation_euler.x=.55
    return [d[k] for k in('panel','live','base','lever')],f,(.55,-2.,.35)

reset();show,every,view=globals()[what]()
if shots:
    for o in every:o.hide_render=o not in show
    os.makedirs(shots,exist_ok=True);bpy.context.view_layer.update();picture(show,f'{shots}/{what}-1.jpg',view=view)
