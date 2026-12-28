"""The old car on the square: an invented Soviet saloon of the seventies, nearly forty years in the rain. No badge of any maker.
blender -b -P scripts/art/loop/car.py -- body|engine [picture dir]
body.glb: body, hood (a real lid, turns on its hinges), prop (its stay), glass, body_far. engine.glb: engine (the whole bay), battery.
Z is up, the front looks at -Y, the driver sits on +X, the ground is z = 0."""
import sys,os,math,random
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
import numpy as np
from mathutils import noise as pn
PI=math.pi;a=sys.argv[sys.argv.index('--')+1:];what=a[0];shots=a[1] if len(a)>1 else None
DROP=.062   # the tyres are flat: everything that rides on them sits so much lower
FA,RA=-1.40,1.05   # the axles
HINGE=(0,-.765,.925)

# ---------------------------------------------------------------- shapes
def curve(t,ks,vs):
    """a smooth line through the points, never overshooting"""
    n=len(ks);t=min(max(t,ks[0]),ks[-1]);i=min(n-2,max(0,sum(1 for k in ks if k<=t)-1));h=[ks[j+1]-ks[j] for j in range(n-1)];d=[(vs[j+1]-vs[j])/h[j] for j in range(n-1)]
    def m(j):
        if j in(0,n-1):return d[0 if j==0 else -1]
        return 0 if d[j-1]*d[j]<=0 else 2*d[j-1]*d[j]/(d[j-1]+d[j])
    s=(t-ks[i])/h[i];a,b=vs[i],vs[i+1];return a*(1+2*s)*(1-s)**2+h[i]*m(i)*s*(1-s)**2+b*s*s*(3-2*s)+h[i]*m(i+1)*s*s*(s-1)
def bump(p,k=1.):
    """knocks and years: a few millimetres, the same for the light and the detailed mesh"""
    return (pn.noise(Vector(p)*2.6)*.006+pn.noise(Vector(p)*7+Vector((3,1,8)))*.0022)*k
def prism(pts,d=1.):
    b=bmesh.new();f=b.faces.new([b.verts.new((u,v,-d/2)) for u,v in pts]);r=bmesh.ops.extrude_face_region(b,geom=[f]);bmesh.ops.translate(b,verts=[v for v in r['geom'] if isinstance(v,bmesh.types.BMVert)],vec=(0,0,d));bmesh.ops.recalc_face_normals(b,faces=b.faces);return b
def sheet(pts,nu,nv,f,t,holes=(),flip=1):
    """sheet metal: a flat shape in (u,v), t thick, cut into nu x nv cells, holes punched, then bent by f(u,v)"""
    us=[p[0] for p in pts];vs=[p[1] for p in pts];b=bmesh.new();q=b.faces.new([b.verts.new((u,v,0)) for u,v in pts]);r=bmesh.ops.extrude_face_region(b,geom=[q]);bmesh.ops.translate(b,verts=[v for v in r['geom'] if isinstance(v,bmesh.types.BMVert)],vec=(0,0,1))
    for ax,lo,hi,n in((0,min(us),max(us),nu),(1,min(vs),max(vs),nv)):
        for i in range(1,n):
            c=lo+(hi-lo)*i/n;no=[0,0,0];no[ax]=1;co=[0,0,0];co[ax]=c;bmesh.ops.bisect_plane(b,geom=b.verts[:]+b.edges[:]+b.faces[:],plane_co=co,plane_no=no,dist=1e-5)
    bmesh.ops.recalc_face_normals(b,faces=b.faces)
    if holes:b=cut(b,[moved(prism(h,4),(0,0,.5)) for h in holes])
    e=1e-3
    for v in b.verts:
        u,w,k=v.co;p=Vector(f(u,w));n=(Vector(f(u+e,w))-Vector(f(u-e,w))).cross(Vector(f(u,w+e))-Vector(f(u,w-e)));n.normalize();v.co=p+n*(t*k*flip)
    bmesh.ops.remove_doubles(b,verts=b.verts,dist=1e-5);bmesh.ops.recalc_face_normals(b,faces=b.faces);return b
def circle(u,v,r,n,a0=0,a1=math.tau):
    full=abs(a1-a0-math.tau)<1e-6;return [(u+r*math.cos(a0+(a1-a0)*i/n),v+r*math.sin(a0+(a1-a0)*i/n)) for i in range(n if full else n+1)]
def ragged(u,v,ru,rv,n,seed):
    r=random.Random(seed);return [(u+ru*k*math.cos(q),v+rv*k*math.sin(q)) for q,k in((math.tau*i/n,r.uniform(.45,1.15)) for i in range(n))]
def sweep(prof,path,closed=False):
    """a profile (sideways, up) carried along a line"""
    b=bmesh.new();P=[Vector(p) for p in path];R=[];U=Vector((0,0,1))
    for i,p in enumerate(P):
        t=(P[min(i+1,len(P)-1)]-P[max(i-1,0)]).normalized();s=t.cross(U if abs(t.z)<.95 else Vector((0,1,0))).normalized();u=s.cross(t);R.append([b.verts.new(p+s*x+u*y) for x,y in prof])
    n=len(prof)
    for q,w in zip(R,R[1:]):
        for i in range(n):b.faces.new((q[i],q[(i+1)%n],w[(i+1)%n],w[i]))
    b.faces.new(R[0]);b.faces.new(R[-1]);bmesh.ops.recalc_face_normals(b,faces=b.faces);return b
def rect(w,h):return [(-w/2,-h/2),(w/2,-h/2),(w/2,h/2),(-w/2,h/2)]
def bend(p,n):
    """a smooth line through points"""
    o=[];p=[Vector(x) for x in p]
    for i in range(len(p)-1):
        a,b,c,d=(p[max(0,min(len(p)-1,j))] for j in(i-1,i,i+1,i+2))
        for t in(j/n for j in range(n)):o.append(tuple(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3)))
    return o+[tuple(p[-1])]
def pillow(w,d,h,r,n=3,sag=0):
    """a stuffed cushion"""
    b=box_bm(w,d,h);bev(b,r,n);bmesh.ops.subdivide_edges(b,edges=[e for e in b.edges if e.calc_length()>min(w,d)*.5],cuts=3,use_grid_fill=True)
    for v in b.verts:
        k=(1-(2*v.co.x/w)**2)*(1-(2*v.co.y/d)**2);v.co.z+=(h*.10-sag)*k*(1 if v.co.z>0 else 0)+pn.noise(v.co*9)*.006
    return b

# ---------------------------------------------------------------- surfaces of the body
def W(y):return .805-.062*max(0,(abs(y+.02)-1.05)/1.02)**2.2
def ZT(y):return curve(y,[-2.06,-1.4,-.76,.2,1.35,2.06],[.848,.897,.925,.935,.932,.905])
def ZB(y):return curve(y,[-2.06,-1.6,-1.0,.7,1.4,2.06],[.36,.27,.20,.20,.27,.38])
PV=[0,.12,.40,.62,.70,.725,.80,.90,.96,1.0];PX=[-.058,-.026,-.004,.004,.007,-.003,-.008,-.020,-.042,-.090];PZ=[0,.14,.46,.70,.79,.815,.90,.975,.996,1.0]
def side(y,v):return Vector((W(y)+curve(v,PV,PX),y,ZB(y)+(ZT(y)-ZB(y))*curve(v,PV,PZ)))
def vz(y,z):
    """where on the side panel the height z is"""
    k=(z-ZB(y))/(ZT(y)-ZB(y));lo,hi=0,1
    for _ in range(26):
        m=(lo+hi)/2
        if curve(m,PV,PZ)<k:lo=m
        else:hi=m
    return lo
def hoodz(x,y):
    k=x/.70;return ZT(y)+.030*(1-k*k)+.010*math.exp(-(x/.20)**4)*min(1,max(0,(y+2.0)/.35))
def G(y,z):
    """the glasshouse leans in"""
    k=(z-.93)/.445;return Vector((.715-.128*k-.020*k*k-.012*max(0,(y-.75))*(1-k),y,z))
def roof(x,y):
    k=x/.60;m=(y-.33)/.62;return Vector((x,y,1.378+.036*(1-k*k)*(1-.25*m*m)-.016*m*m))

# ---------------------------------------------------------------- materials
def shell(name,hexc,wear=1.,moss=1.,seed=0,low=.55):
    """thin old enamel: chalky, gone along the edges and from below, rust in flakes, moss and dirt where the water stays"""
    k=N(name);c=lin(hexc);big=k.noise(1.7,5,.6,seed=seed);mid=k.noise(6.5,8,.70,seed=seed+5);fine=k.noise(34,7,.66,seed=seed+1);tiny=k.noise(230,3,.6,seed=seed+2);run=k.noise(13,6,.62,(1,1,.06),seed+3);flake=k.noise(74,5,.72,seed=seed+7)
    co=k.n('ShaderNodeTexCoord');xyz=k.n('ShaderNodeSeparateXYZ');k.link(co.outputs['Object'],xyz.inputs[0]);z=xyz.outputs[2];up=k.up();cav=k.cavity(.05);e=k.edge(.010)
    base=k.mix(k.step(big,.34,.66),tuple(x*.66 for x in c),tuple(min(1,x*1.16+.012) for x in c));base=k.mix(k.math('MULTIPLY',k.step(fine,.48,.70),.40),base,tuple(x*.5+.03 for x in c));base=k.mix(k.math('MULTIPLY',k.step(up,.35,.9),.35),base,tuple(x*.8+.06 for x in c))
    w=k.math('ADD',k.math('MULTIPLY',e,.20*wear),k.math('ADD',k.math('MULTIPLY',mid,.60),k.math('ADD',k.math('MULTIPLY',fine,.20),k.math('MULTIPLY',big,.20))))
    w=k.math('ADD',w,k.math('ADD',k.math('MULTIPLY',k.step(z,low,.22),.15),k.math('MULTIPLY',k.math('MULTIPLY',k.step(up,.55,.95),k.step(mid,.46,.62)),.055)))
    t=.632-.035*wear;chip=k.step(w,t,t+.016);halo=k.step(w,t-.075,t+.01);lip=k.math('SUBTRACT',k.step(w,t-.012,t+.002),chip,clamp=True)
    ru=k.mix(k.step(flake,.34,.66),lin(0x1f0f09),lin(0x5e2d16));ru=k.mix(k.math('MULTIPLY',k.step(fine,.52,.68),.8),ru,lin(0x7a4420));ru=k.mix(k.math('MULTIPLY',k.step(tiny,.58,.72),.5),ru,lin(0x2a1710))
    streak=k.math('MULTIPLY',k.step(run,.48,.68),k.step(mid,.40,.60));col=k.mix(k.math('MULTIPLY',streak,.70),base,lin(0x57301a));col=k.mix(k.math('MULTIPLY',halo,.62),col,lin(0x51301c));col=k.mix(k.math('MULTIPLY',lip,.5),col,tuple(min(1,x*1.3+.05) for x in c));col=k.mix(chip,col,ru)
    dirt=k.math('MULTIPLY',k.step(cav,.12,.75),k.math('ADD',.45,k.math('MULTIPLY',fine,.7)),clamp=True);col=k.mix(dirt,col,lin(0x15120d))
    ms=k.math('MULTIPLY',k.step(k.math('ADD',k.math('MULTIPLY',cav,.42),k.math('ADD',k.math('MULTIPLY',mid,.50),k.math('MULTIPLY',fine,.35))),.50,.60),k.math('MULTIPLY',k.step(up,.25,.8),moss),clamp=True);col=k.mix(ms,col,k.mix(k.step(flake,.35,.65),lin(0x20260f),lin(0x4c5524)))
    r=k.math('ADD',.40,k.math('MULTIPLY',fine,.34));r=k.math('MAXIMUM',r,k.math('MULTIPLY',k.math('MAXIMUM',k.math('MAXIMUM',chip,ms),dirt),.92))
    h=k.math('ADD',k.math('MULTIPLY',ms,1.2),k.math('SUBTRACT',k.math('MULTIPLY',k.math('MULTIPLY',flake,chip),1.1),k.math('MULTIPLY',chip,.75)));return k.done(col,r,k.math('MULTIPLY',chip,.20),h,.0014)
def grime(name,a,b,rough=.8,scale=1.,seed=0,rust=.4,moss=.0,metalness=.0):
    """a dirty lump: castings, rubber gone grey, bricks; oil and dust, rust in patches"""
    k=N(name);big=k.noise(9/scale,7,.68,seed=seed);fine=k.noise(70/scale,6,.66,seed=seed+1);tiny=k.noise(420/scale,3,.6,seed=seed+2);cav=k.cavity(.03*scale);e=k.edge(.003*scale)
    col=k.mix(k.step(fine,.32,.68),lin(a),lin(b));col=k.mix(k.math('MULTIPLY',e,.35),col,tuple(min(1,x*1.5+.02) for x in lin(b)))
    ru=k.math('MULTIPLY',k.step(k.math('ADD',k.math('MULTIPLY',big,.7),k.math('MULTIPLY',fine,.3)),.56-.18*rust,.64-.10*rust),min(1,rust*1.6),clamp=True);col=k.mix(ru,col,k.mix(k.step(tiny,.35,.66),lin(0x2a140b),lin(0x74401f)))
    d=k.math('MULTIPLY',k.step(cav,.10,.72),.88,clamp=True);col=k.mix(d,col,lin(0x0f0c08));r=k.math('MAXIMUM',k.math('ADD',rough-.12,k.math('MULTIPLY',fine,.25)),k.math('MULTIPLY',ru,.92))
    if moss:
        m=k.math('MULTIPLY',k.step(k.math('ADD',k.math('MULTIPLY',big,.6),k.math('MULTIPLY',cav,.5)),.46,.58),k.math('MULTIPLY',k.step(k.up(),.3,.85),moss),clamp=True);col=k.mix(m,col,k.mix(k.step(tiny,.35,.66),lin(0x1f2610),lin(0x4e5826)));r=k.math('MAXIMUM',r,m)
    return k.done(col,r,k.math('MULTIPLY',k.math('SUBTRACT',1,k.math('MAXIMUM',ru,d)),metalness),k.math('ADD',k.math('MULTIPLY',fine,.7),k.math('MULTIPLY',tiny,.4)),.0009*scale)
def vinyl(name,hexc,seed=0):
    """seat leather: grain, cracks, bleached on top, mould below"""
    k=N(name);c=lin(hexc);g=k.noise(340,3,.6,seed=seed);big=k.noise(4.2,7,.66,seed=seed+1);cr=k.noise(26,8,.74,(1,1,1),seed+2);cav=k.cavity(.05);col=k.mix(k.step(big,.36,.66),tuple(x*.5 for x in c),tuple(min(1,x*1.2+.02) for x in c));crack=k.math('MULTIPLY',k.step(k.math('ABSOLUTE',k.math('SUBTRACT',cr,.5)),.014,.002),.8)
    col=k.mix(crack,col,lin(0x9a8a68));col=k.mix(k.math('MULTIPLY',k.step(big,.56,.68),.7),col,lin(0x24271a));col=k.mix(k.math('MULTIPLY',k.step(cav,.1,.7),.85,clamp=True),col,lin(0x0d0b08));return k.done(col,k.math('ADD',.45,k.math('MULTIPLY',big,.4)),0,k.math('SUBTRACT',k.math('MULTIPLY',g,.4),crack),.0008)

# ---------------------------------------------------------------- the parts
P=[];SIT=[]
def add(node,make,mat,at=(0,0,0),rot=(0,0,0),w=1.,ground=False,**k):
    k.setdefault('lo_r',0);p=solid(node,make,mat,at,rot,**k);p.w=w;P.append(p)
    if not ground:SIT.append(p)
    return p
def tube(node,pts,r,mat,seg=6,w=1.,hi=12,**k):add(node,lambda:tube_bm(pts,r,hi),mat,r=0,lo_make=lambda:tube_bm(pts,r,4 if seg<8 else seg),w=w,**k)
def both(f):
    for s in(1,-1):f(s)
def mir(b,s):
    """the other side of the car"""
    if s<0:
        for v in b.verts:v.co.x=-v.co.x
        bmesh.ops.reverse_faces(b,faces=b.faces)
    return b
FR=(PI/2,0,0)
def leaves(node,where,n,seed,mats):
    """fallen leaves lying on what is under them: where(r) gives a place and the way up"""
    r=random.Random(seed)
    for m in mats:
        bs=[]
        for i in range(n//len(mats)):
            b=bmesh.new();L=r.uniform(.030,.055);w=L*r.uniform(.30,.42);c=r.uniform(.002,.010);o=[(-L*.5,0,0),(-L*.12,-w,c),(L*.28,-w*.7,c*1.3),(L*.55,0,c*.4),(L*.28,w*.7,c),(-L*.12,w,c*1.2)];v=[b.verts.new(p) for p in o];mid=b.verts.new((0,0,0))
            for j in range(6):b.faces.new((v[j],v[(j+1)%6],mid))
            p,rx,ry=where(r);bs.append(moved(b,p,(rx+r.uniform(-.2,.2),ry+r.uniform(-.2,.2),r.uniform(0,6.28))))
        all_=join(bs);me=bpy.data.meshes.new('t');all_.to_mesh(me);all_.free()
        def mk(me=me):b=bmesh.new();b.from_mesh(me);return b
        add(node,mk,m,r=0,w=1.5)

def body():
    skin=shell('skin',0x76877f,1.7,1.1,2,.62);dull=shell('dull',0x5c6d67,1.35,.7,11,.9);under=grime('under',0x1d1713,0x3b2a20,.92,1.,3,.8);inner=shell('inner',0x6e8179,1.5,1.2,21,1.0);tin=metal('tin',0x8f918c,.34,1.1,0x3a2216,5,2.4);tar=grime('tar',0x121211,0x24221f,.95,1.,7,.15,.35)
    rub=grime('rub',0x1b1b1a,0x3a3936,.90,1.,9,.0,.25);rimm=shell('rimm',0x9a9a90,1.7,.5,31,.35);seat=vinyl('seat',0x6b3f2c,4);foam=grime('foam',0x6e5c38,0x9b8550,.95,1.,12,.1);blk=plastic('blk',0x1c1c1b,.55,6,2.);dash=vinyl('dash',0x2b2622,8);red=plastic('red',0x5a1410,.28,3,2.);amb=plastic('amb',0x8a4a12,.30,4,2.);lens=plastic('lens',0x7e8580,.16,5,2.);brick=grime('brick',0x5c2f20,0x8c5138,.95,1.,14,.0,.8);wh=ink('wh',0xb8b39f,.6,.5,0x3a3830);dark=ink('dark',0x070605,.95,0);bread=grime('bread',0x4a4234,0x6d6048,.95,1.,16,.1,.4)
    lf=[grime(f'leaf{i}',a_,b_,.9,.5,40+i,.0) for i,(a_,b_) in enumerate(((0x3a2413,0x6e4420),(0x4a3a18,0x80652c),(0x24180f,0x4a301c)))]
    # ---- the sides: wing, two doors, quarter; each its own sheet with a gap between
    ARC=.345
    def outl(y0,y1,n):
        """the outline of a piece of the side between y0 and y1, the wheel arch left out"""
        low=[];N_=n
        for i in range(N_+1):low.append((y0+(y1-y0)*i/N_,0))
        for ax in(FA,RA):
            if not(y0-.01<ax+ARC and y1+.01>ax-ARC):continue
            q=[];cz=.29+.012
            for i in range(int(18*n/8)+1):
                g=PI-PI*i/int(18*n/8);y=ax+ARC*math.cos(g);z=cz+ARC*.98*math.sin(g)
                if y0<=y<=y1:q.append((y,max(0,vz(y,z)) if z>ZB(y) else 0))
            q=[p for i,p in enumerate(q) if p[1]>.012]
            lo_=[p for p in low if p[0]<ax-ARC+.004];hi_=[p for p in low if p[0]>ax+ARC-.004]
            if not lo_ and q:lo_=[] 
            low=lo_+q+hi_
        return low+[(y1,1),(y0,1)]
    def f(s):
        nm='body'
        for y0,y1,nu,holes in((-2.045,-.738,11,[ragged(-.86,.16,.055,.11,9,3+s)]),(-.731,.147,7,[]),(.154,.905,6,[]),(.912,2.045,10,[ragged(1.52,.15,.06,.10,9,8+s),ragged(1.72,.10,.035,.07,8,5+s)])):
            mk=lambda n,m,y0=y0,y1=y1,nu=nu,holes=holes:mir(sheet(outl(y0,y1,8 if n>1 else 4),nu*n,8*m,lambda u,v:side(u,v)+Vector((bump((s*2+u,v,1)),0,0)),.012,holes,-1),s)
            hi=[]
            if y1<1 and y0>-1:   # a door: handle, lock, chrome strip, the card inside is made below
                h=y1-.13 if y0<0 else y1-.13;zz=.765
                hi+=[extra(mir(moved(cyl_bm(.0095,.004,20),(W(y1)+.006,y1-.055,zz-.045),(0,PI/2,0)),s),tin)]
                add(nm,lambda h=h:mir(sweep(rect(.018,.020),bend([(W(h)-.002,h-.075,zz),(W(h)+.030,h-.060,zz+.002),(W(h)+.034,h,zz+.002),(W(h)+.030,h+.060,zz+.002),(W(h)-.002,h+.075,zz)],2)),s),tin,r=.004)
            add(nm,lambda:mk(3,2),skin,r=.004,lo_make=lambda:mk(1,1),hi=hi)
        # dark behind the gaps between the sheets
        for y in(-.7345,.1505,.9085):add(nm,lambda y=y:mir(sweep(rect(.030,.004),[tuple(side(y,v)-Vector((.013,0,0))) for v in((.02,.3,.6,.72,.85,.95,.995) if y<.5 else (vz(y,.66),.72,.85,.95,.995))]),s),dark,r=0,w=.4)
        add(nm,lambda:mir(sweep(rect(.012,.016),[(W(y)+.0085,y,ZB(y)+(ZT(y)-ZB(y))*.50) for y in(-.70,-.3,.1,.5,.88)]),s),tin,r=.002)
        # sill, and the shut inner skin of the doors
        add(nm,lambda:mir(sweep(rect(.10,.11),[(W(y)-.105,y,.245) for y in(-1.04,-.4,.3,.72)]),s),under,r=.008,w=.5)
        add(nm,lambda:mir(box_bm(.016,1.56,.50),1),dash,(s*.752,.07,.62),(0,s*-.03,0),r=.006,w=.7,hi=[extra(pillow(.05,.36,.055,.018),blk,(s*.722,y,.70)) for y in(-.32,.52)]+[extra(cyl_bm(.022,.02,20),tin,(s*.735,y,.62),(0,PI/2,0)) for y in(-.45,.40)])
        # glasshouse: one pressing with two windows
        ro=lambda pts,r,n:[q for i,p in enumerate(pts) for q in corner(pts,i,r,n)]
        gh=[(-.775,.925),(-.715,.985),(-.235,1.385),(.885,1.385),(1.09,1.24),(1.395,.925)];w1=[(-.560,.962),(.105,.962),(.105,1.338),(-.130,1.338)];w2=[(.195,.962),(.985,.962),(.905,1.17),(.765,1.338),(.195,1.338)]
        g=lambda n:mir(sheet(gh,6*n,3*n,lambda u,v:G(u,v),.034,[ro(w1,.045,2*n),ro(w2,.045,2*n)],-1),s)
        add(nm,lambda:g(2),skin,r=.005,lo_make=lambda:g(1),hi=[extra(mir(tube_bm([tuple(G(u,v)+Vector((.001,0,0))) for u,v in ro(w,.045,3)+[ro(w,.045,3)[0]]],.0065,8),s),rub) for w in(w1,w2)]+[extra(mir(sweep(rect(.010,.004),[tuple(G(.150,z)+Vector((.0005,0,0))) for z in(.94,1.1,1.25,1.372)]),s),dark)])
        add(nm,lambda:mir(sweep([(-.012,-.008),(.012,-.008),(.012,.010),(.004,.004),(-.012,.006)],[tuple(G(y,1.383)+Vector((.004,0,.002))) for y in(-.235,.0,.3,.6,.88)]),s),skin,r=0)
        # front pillar towards the windscreen
        add(nm,lambda:mir(sweep(rect(.040,.055),[(.688,-.735,.93),(.645,-.560,1.08),(.600,-.385,1.235),(.565,-.225,1.375)]),s),skin,r=.008,lo_r=.008)
        add(nm,lambda:mir(sweep(rect(.050,.070),[(.645,1.285,.94),(.602,1.100,1.15),(.565,.900,1.372)]),s),skin,r=.008,lo_r=.008)
        # inner wing, its gutter and the housing over the wheel
        add(nm,lambda:mir(sheet([(-1.985,.40),(-.79,.40),(-.79,.862),(-1.985,.800)],5,2,lambda u,v:Vector((.560,u,v)),.006),s),inner,r=0,w=.9)
        add(nm,lambda:mir(sheet([(-1.985,0),(-.775,0),(-.775,1),(-1.985,1)],7,1,lambda u,v:Vector((.558+(W(u)-.080-.558)*v,u,min(.862,.80+.062*(u+1.985)/1.195)+(ZT(u)-.014-min(.862,.80+.062*(u+1.985)/1.195))*v)),.004),s),inner,r=0)
        for ax,x0,wd in((FA,.555,1.),(RA,.52,.8)):
            tub=lambda n:mir(sheet([(0,x0),(PI,x0),(PI,.770),(0,.770)],n,2,lambda u,v:Vector((v,ax-.350*math.cos(u),.292+.350*math.sin(u))),.004),s)
            add(nm,lambda:tub(20),under,r=0,lo_make=lambda:tub(9),w=.35)
            add(nm,lambda:mir(prism_disc(ax,.292,.352,10,x0),s),under,r=0,w=.3)
        # mirror, tail lamp, repeater
        if s>0:add(nm,lambda:pillow(.095,.040,.070,.016),tin,(.845,-.60,.985),(.3,.5,.1),r=0);tube(nm,bend([(.735,-.600,.940),(.770,-.605,.955),(.830,-.595,.975)],3),.006,tin)
        add(nm,lambda:box_bm(.17,.05,.115),tin,(s*.625,2.035,.735),r=.008,lo_r=.006,hi=[extra(box_bm(.150,.05,.046),red,(s*.625,2.041,.758)),extra(box_bm(.070,.05,.040),amb,(s*.665,2.041,.708)),extra(box_bm(.070,.05,.040),lens,(s*.587,2.041,.708))])
        add(nm,lambda:box_bm(.105,.035,.042),amb if s>0 else dark,(s*.575,-2.066,.535),r=.006)
    both(f)
    # ---- roof, bonnet's neighbours, boot, front, back
    rf=lambda n:sheet([(-.578,-.262),(.578,-.262),(.578,.925),(-.578,.925)],8*n,7*n,lambda x,y:roof(x,y)+Vector((0,0,bump((x,y,5),1.6))),.022,(),-1)
    add('body',lambda:rf(3),skin,r=.006,lo_make=lambda:rf(1))
    cow=lambda n:sheet([(-.700,0),(.700,0),(.700,1),(-.700,1)],8*n,2*n,lambda x,v:Vector((x,-.757+.075*v+.030*(x/.7)**2*v,hoodz(x,-.757)+.012*v)),.010)
    add('body',lambda:cow(3),skin,r=.003,lo_make=lambda:cow(1),hi=[extra(box_bm(.20,.006,.003),dark,(x,-.725+d*.012,.965)) for x in(-.35,.35) for d in(-1,0,1)])
    bt=lambda n:sheet([(-.690,1.345),(.690,1.345),(.655,2.015),(-.655,2.015)],8*n,4*n,lambda x,y:Vector((x,y,ZT(y)+.022*(1-(x/.69)**2)+bump((x,y,9),1.5))),.014,(),-1)
    add('body',lambda:bt(3),skin,r=.007,lo_make=lambda:bt(1));add('body',lambda:sweep(rect(1.42,.006),[(0,1.33,.915),(0,1.7,.905),(0,2.03,.880)]),dark,r=0,w=.3)
    back=lambda n:sheet([(-.735,.38),(.735,.38),(.735,.905),(-.735,.905)],8*n,4*n,lambda x,z:Vector((x,2.048-.020*(x/.735)**2-.028*max(0,(z-.80)/.1)**2+bump((x,z,4)),z)),.014,[[(-.27,.565),(.27,.565),(.27,.70),(-.27,.70)]],1)
    add('body',lambda:back(3),skin,r=.006,lo_make=lambda:back(1));add('body',lambda:box_bm(.56,.010,.150),inner,(0,2.020,.632),r=0,hi=[extra(cyl_bm(.006,.01,12),tin,(x*.21,2.03,.632),FR) for x in(-1,1)])
    HL=(.555,.690,.088);ho=[circle(s*HL[0],HL[1],HL[2],20) for s in(1,-1)]+[[(-.415,.605),(.415,.605),(.415,.780),(-.415,.780)]]
    nose=lambda n:sheet([(-.735,.425),(.735,.425),(.735,.846),(-.735,.846)],10*n,4*n,lambda x,z:Vector((x,-2.046+.040*(abs(x)/.735)**3+.030*max(0,(z-.785)/.06)**2+bump((x,z,7)),z)),.014,ho,-1)
    add('body',lambda:nose(3),skin,r=.006,lo_make=lambda:nose(1))
    def lamp(s):
        x,z,r=HL;add('body',lambda:lathe_bm([(.001,-.050),(r*.6,-.045),(r*.93,-.012),(r*.96,.014),(r*1.07,.018),(r*1.09,.006),(r*1.02,-.004)],36),tin,(s*x,-2.040,z),FR,r=0,lo_make=lambda:lathe_bm([(.001,-.050),(r*.7,-.040),(r*.96,.012),(r*1.08,.014),(r*1.03,-.004)],16))
        if s>0:add('body',lambda:lathe_bm([(.001,.020),(r*.5,.016),(r*.94,.002)],36),lens,(s*x,-2.040,z),FR,r=0,lo_make=lambda:lathe_bm([(.001,.020),(r*.5,.016),(r*.94,.002)],16),hi=[extra(box_bm(.0016,.002,r*1.6),dark,(s*x+i*.014,-2.061,z)) for i in(-2,-1,1,2)])
        else:add('body',lambda:cyl_bm(.013,.05,12),blk,(s*x,-2.010,z),FR,r=.002)
    both(lamp)
    # the grille: some of its bars are gone, one hangs
    for i in range(7):
        z=.622+i*.0235
        if i in(2,):add('body',lambda:box_bm(.50,.010,.007),tin,(-.165,-2.052,z),r=0);continue
        if i==4:add('body',lambda:box_bm(.80,.010,.007),tin,(.01,-2.060,z-.012),(0,.045,0),r=0);continue
        add('body',lambda:box_bm(.825,.010,.007),tin,(0,-2.052,z),r=0)
    for x in(-.17,.17):add('body',lambda:box_bm(.010,.014,.17),tin,(x,-2.044,.692),r=0)
    add('body',lambda:sheet([(-.72,.27),(.72,.27),(.735,.43),(-.735,.43)],6,2,lambda x,z:Vector((x,-2.000+.05*(abs(x)/.73)**3-.045*(z-.27)/.16,z)),.008,[ragged(.40,.30,.10,.05,9,4)],-1),dull,r=0,w=.6)
    # ---- bumpers, plates
    bp=[(-.030,-.052),(.012,-.052),(.030,-.022),(.030,.022),(.012,.052),(-.030,.052)]
    fb=[(-.80,-1.90,.505),(-.775,-2.03,.505),(-.60,-2.100,.505),(0,-2.125,.500),(.60,-2.100,.488),(.775,-2.03,.480),(.80,-1.90,.476)]
    rb=[(.80,1.86,.500),(.785,2.02,.498),(.62,2.085,.500),(0,2.110,.505),(-.62,2.085,.512),(-.785,2.02,.515),(-.80,1.86,.515)]
    for pth in(fb,rb):add('body',lambda:sweep(bp,bend(pth,4)),tin,r=.004,lo_make=lambda:sweep(bp,bend(pth,2)),dent=0)
    add('body',lambda:box_bm(.46,.004,.105),dull,(.02,-2.162,.492),(.05,.03,0),r=.002)
    both(lambda s:add('body',lambda:box_bm(.055,.040,.115),rub,(s*.33,-2.128,.500),r=.010,lo_r=.008))
    # ---- floor, bulkhead at the back, bench, seats, dash
    add('body',lambda:sheet([(-.70,-.80),(.70,-.80),(.70,1.02),(-.70,1.02)],4,4,lambda x,y:Vector((x,y,.262+.10*math.exp(-(x/.11)**4))),.010),under,r=0,w=.5)
    add('body',lambda:sheet([(-.60,.98),(.60,.98),(.66,2.0),(-.66,2.0)],2,2,lambda x,y:Vector((x,y,.40)),.010),under,r=0,w=.25)
    add('body',lambda:sheet([(-.70,.262),(.70,.262),(.70,.95),(-.70,.95)],6,3,lambda x,z:Vector((x,-.795+.05*math.exp(-(x/.16)**4)*(z<.6),z)),.008),inner,r=0,w=.6,hi=[extra(box_bm(1.30,.02,.012),inner,(0,-.800,z)) for z in(.50,.72)])
    def seatf(s):
        x=s*.345;cu=lambda n:pillow(.50,.50,.15,.045,n,.02);bk=lambda n:pillow(.49,.60,.13,.045,n)
        add('body',lambda:cu(4),seat,(x,-.055,.445),(.06,0,0),r=0,lo_make=lambda:cu(2),hi=[extra(box_bm(.003,.44,.010),dark,(x+i*.075,-.055,.527),(.06,0,0)) for i in range(-2,3)])
        t=.42 if s>0 else 1.05;add('body',lambda:bk(4),seat,(x,.225+(.0 if s>0 else .02),.735-(0 if s>0 else .07)),(PI/2-t*.6,0,0),r=0,lo_make=lambda:bk(2),hi=[extra(moved(pillow(.15,.11,.03,.012),(0,0,.060)),foam,(x-.07,.225,.735),(PI/2-t*.6,0,0))] if s>0 else [])
        add('body',lambda:box_bm(.40,.44,.10),blk,(x,-.05,.32),r=0,w=.4)
    both(seatf)
    b1=lambda n:pillow(1.22,.50,.17,.05,n,.015);b2=lambda n:pillow(1.24,.56,.14,.05,n)
    add('body',lambda:b1(4),seat,(0,.705,.450),(.10,0,0),r=0,lo_make=lambda:b1(2),hi=[extra(box_bm(.003,.42,.010),dark,(i*.15,.705,.545),(.10,0,0)) for i in range(-3,4)]+[extra(moved(pillow(.20,.16,.03,.012),(0,0,.082)),foam,(.28,.70,.450),(.10,0,0))])
    add('body',lambda:b2(4),seat,(0,.965,.735),(PI/2-.30,0,0),r=0,lo_make=lambda:b2(2),hi=[extra(moved(box_bm(.003,.46,.010),(i*.15,0,.076)),dark,(0,.965,.735),(PI/2-.30,0,0)) for i in range(-3,4)])
    add('body',lambda:sheet([(-.66,1.04),(.66,1.04),(.66,1.36),(-.66,1.36)],3,1,lambda x,y:Vector((x,y,.925)),.010),bread,r=0)
    dp=[(-.115,-.10),(.055,-.10),(.110,-.035),(.095,.055),(.040,.078),(-.115,.070)]
    add('body',lambda:sweep(dp,[(-.70,-.605,.835),(-.30,-.605,.835),(.30,-.605,.835),(.70,-.605,.835)]),dash,r=.012,lo_r=.008,hi=[extra(box_bm(.30,.010,.075),tin,(-.30,-.497,.840)),extra(box_bm(.175,.012,.050),blk,(0,-.492,.815)),extra(cyl_bm(.012,.02,16),tin,(-.105,-.488,.815),FR),extra(cyl_bm(.012,.02,16),tin,(.105,-.488,.815),FR)])
    add('body',lambda:box_bm(.36,.075,.115),blk,(.345,-.505,.880),(.18,0,0),r=.016,lo_r=.012,hi=[extra(cyl_bm(q,.004,32),wh if j%2 else lens,(.345+x,-.4655,.884),(PI/2+.18,0,0)) for j,(x,q) in enumerate(((-.105,.040),(0,.048),(.105,.040)))]+[extra(cyl_bm(q*.86,.006,32),blk,(.345+x,-.4650,.884),(PI/2+.18,0,0)) for x,q in((-.105,.040),(0,.048),(.105,.040))]+[extra(box_bm(.0022,.003,q*.8),amb,(.345+x-.008,-.4600,.880),(.18,ang,0)) for x,q,ang in((-.105,.040,-.7),(0,.048,-1.0),(.105,.040,-.5))])
    SW=(.345,-.375,.845);RT=(PI/2-1.05,0,0)
    add('body',lambda:tore(.190,.0115,40,10),blk,SW,RT,r=0,lo_make=lambda:tore(.190,.0115,18,5));add('body',lambda:cyl_bm(.040,.030,24),blk,SW,RT,r=.006,lo_make=lambda:cyl_bm(.040,.030,10))
    for q in(.35,PI-.35):add('body',lambda:box_bm(.160,.026,.008),blk,tuple(Vector(SW)+Matrix.Rotation(RT[0],3,'X')@Vector((.105*math.cos(q),-.105*math.sin(q),-.004))),(RT[0],0,-q if q<1 else PI-q),r=.002)
    tube('body',[(.345,-.385,.838),(.345,-.62,.700),(.345,-.78,.610)],.020,blk,8);tube('body',bend([(.0,-.22,.36),(.0,-.25,.52),(.005,-.215,.640)],3),.007,tin);add('body',lambda:lathe_bm([(.001,-.024),(.016,-.016),(.021,.006),(.014,.022),(.001,.026)],16),blk,(.005,-.21,.655),r=0,lo_make=lambda:lathe_bm([(.001,-.024),(.021,.0),(.001,.026)],8))
    add('body',lambda:pillow(.20,.022,.055,.010,2),blk,(.04,-.30,1.315),(.15,.10,.12),r=0)
    # wipers, aerial, filler cap
    for x,q in((-.10,.42),(.42,.30)):
        tube('body',[(x,-.715,.985),(x-.16*math.cos(q),-.700+.05,1.012),(x-.36*math.cos(q),-.700+.10*q*2,1.045)],.004,blk)
    tube('body',bend([(-.74,-.86,.93),(-.75,-.90,1.15),(-.80,-.80,1.42),(-.93,-.66,1.60)],3),.0022,tin);add('body',lambda:cyl_bm(.032,.012,20),tin,(-W(1.5)+.004,1.52,.80),(0,PI/2,0),r=.003)
    # ---- wheels: three on flat tyres, the front left one is gone
    R,rw,H=.294,.082,.294-DROP
    def tyre(n,k):
        pr=[(.170,-rw*.80),(.185,-rw*.98),(.235,-rw*1.05),(.275,-rw*.92),(R-.003,-rw*.72),(R,-rw*.35),(R,rw*.35),(R-.003,rw*.72),(.275,rw*.92),(.235,rw*1.05),(.185,rw*.98),(.170,rw*.80)];b=lathe_bm(pr,n)
        for v in b.verts:
            x,y,z=v.co;c=Vector((z,x,y));d=-H-c.z   # the axle lies along X; the flat side is below
            if d>-.03:c.x+=math.copysign(max(0,d+.03)*.55*min(1,abs(c.x)/.05),c.x);c.z=max(c.z,-H)
            v.co=c
        bmesh.ops.recalc_face_normals(b,faces=b.faces);return b
    rm=[(.026,.018),(.055,.020),(.075,.004),(.125,.010),(.140,-.006),(.150,-.030),(.163,-.034),(.172,-.060),(.182,-.064),(.182,-.070),(.168,-.068),(.160,-.040),(.150,.060),(.182,.072)]
    for sx,ay in((-1,FA),(1,RA),(-1,RA)):
        c=(sx*.685,ay,H);add('body',lambda:tyre(56,3),rub,c,r=0,lo_make=lambda:tyre(18,1),ground=True,w=.8,hi=[extra(moved(box_bm(.012,.010,.020),(sg*.040,0,0)),rub,tuple(Vector(c)+Vector((sg*.02,R*math.cos(q),R*math.sin(q)))),(q,0,0)) for sg in(-1,1) for q in(math.tau*i/44 for i in range(44)) if math.sin(q)>-.55])
        add('body',lambda:moved(lathe_bm([(r_,-z_) for r_,z_ in rm],40),(0,0,0),(0,sx*PI/2,0)),rimm,c,r=0,lo_make=lambda:moved(lathe_bm([(.026,-.018),(.070,-.004),(.130,-.004),(.163,.036),(.182,.066),(.168,.068),(.150,-.060),(.182,-.072)],16),(0,0,0),(0,sx*PI/2,0)),ground=True,hi=[extra(cyl_bm(.0085,.020,6),tin,(c[0]+sx*.004,c[1]+.049*math.cos(q),c[2]+.049*math.sin(q)),(0,PI/2,0)) for q in(math.tau*i/4+.4 for i in range(4))]+[extra(cyl_bm(.012,.010,18),dark,(c[0]+sx*.008,c[1]+.108*math.cos(q),c[2]+.108*math.sin(q)),(0,PI/2,0)) for q in(math.tau*i/8 for i in range(8))])
    c=(.640,FA,H);add('body',lambda:moved(lathe_bm([(.001,.062),(.022,.060),(.026,.030),(.060,.026),(.064,.012),(.122,.010),(.126,-.030),(.110,-.050),(.001,-.050)],40),(0,0,0),(0,PI/2,0)),under,c,r=0,lo_make=lambda:moved(lathe_bm([(.001,.062),(.024,.060),(.026,.028),(.062,.014),(.124,.008),(.126,-.040),(.001,-.050)],16),(0,0,0),(0,PI/2,0)),ground=True,hi=[extra(cyl_bm(.006,.050,12),tin,(c[0]+.045,c[1]+.049*math.cos(q),c[2]+.049*math.sin(q)),(0,PI/2,0)) for q in(math.tau*i/4+.2 for i in range(4))])
    r=random.Random(6)
    for i,(x,y,z,q) in enumerate(((.60,FA-.06,.0325,.05),(.60,FA+.07,.0325,.10),(.61,FA+.005,.0975,1.60),(.80,FA-.30,.0325,.8))):add('body',lambda:box_bm(.120,.250,.065) if i!=2 else box_bm(.120,.250,.040),brick,(x,y,z if i!=2 else .085),(0,0,q),r=.004,ground=True,dent=.0016)
    # springs and axle below, exhaust
    add('body',lambda:cyl_bm(.032,1.25,14),under,(0,RA,H),(0,PI/2,0),r=0,ground=True,w=.4);add('body',lambda:lathe_bm([(.001,-.11),(.08,-.08),(.10,0),(.08,.08),(.001,.11)],14),under,(0,RA,H),r=0,ground=True,w=.4);tube('body',[(-.25,-.7,.25),(-.25,.5,.24),(-.30,.75,.26),(-.42,1.35,.30),(-.42,2.02,.27)],.024,under,8,.4)
    # what the wind has brought
    leaves('body',lambda q:((q.uniform(-.62,.62),q.uniform(-.752,-.690),.985),0,0),40,3,lf);leaves('body',lambda q:((x:=q.uniform(-.55,.55),y:=q.uniform(-.2,.85),roof(x,y).z+.004),0,0),20,4,lf);leaves('body',lambda q:((x:=q.uniform(-.6,.6),y:=q.uniform(1.36,1.6),ZT(y)+.022*(1-(x/.69)**2)+.004),0,0),26,5,lf);leaves('body',lambda q:((q.choice((-1,1))*q.uniform(.15,.5),q.uniform(-.22,.10),.540),0,0),14,6,lf)
    # ---- the lid: skin, and below it the pressed frame
    HP=[(-.700,-.772),(.700,-.772),(.652,-2.022),(-.652,-2.022)];hs=lambda n:sheet(HP,8*n,7*n,lambda x,y:Vector((x,y,hoodz(x,y)-.050*max(0,(-1.96-y)/.06)**2*.25+bump((x,y,3),1.7))),.006,(),-1)
    add('hood',lambda:hs(3),skin,r=.002,lo_make=lambda:hs(1))
    for p in([(-.64,-.80,0),(-.60,-1.99,0)],[(.64,-.80,0),(.60,-1.99,0)],[(-.61,-1.965,0),(0,-1.975,0),(.61,-1.965,0)],[(-.64,-.815,0),(0,-.805,0),(.64,-.815,0)],[(-.58,-1.90,0),(0,-1.36,0),(.60,-.88,0)],[(.58,-1.90,0),(0,-1.36,0),(-.60,-.88,0)]):
        q=[(x,y,hoodz(x,y)-.021) for x,y,_ in bend(p,4)];add('hood',lambda:sweep([(-.038,.012),(-.024,-.012),(.024,-.012),(.038,.012)],q),dull,r=.003,hi=[extra(cyl_bm(.012,.004,16),dark,(x,y,z-.013)) for x,y,z in q[1::2]])
    both(lambda s:add('hood',lambda:box_bm(.030,.060,.026),tin,(s*.55,-.790,.905),r=.003));add('hood',lambda:box_bm(.05,.03,.05),tin,(0,-1.995,.825),r=.004)
    # the stay lies on the crossbar and is raised by the game
    tube('prop',[(0,0,0),(0,.0,.02),(.0,.0,1.010),(.018,0,1.028)],.0055,tin)
    return P

def tore(R,r,n,m):
    b=bmesh.new();v=[[b.verts.new(((R+r*math.cos(q))*math.cos(p),(R+r*math.cos(q))*math.sin(p),r*math.sin(q))) for q in(math.tau*j/m for j in range(m))] for p in(math.tau*i/n for i in range(n))]
    for i in range(n):
        for j in range(m):b.faces.new((v[i][j],v[(i+1)%n][j],v[(i+1)%n][(j+1)%m],v[i][(j+1)%m]))
    bmesh.ops.recalc_face_normals(b,faces=b.faces);return b
def prism_disc(y,z,r,n,x):
    """the inner wall of a wheel housing"""
    b=bmesh.new();v=[b.verts.new((x,y-r*math.cos(PI*i/n),z+r*math.sin(PI*i/n))) for i in range(n+1)];b.faces.new(v);return b
def corner(pts,i,r,n):
    """a rounded corner of an outline"""
    p=Vector((*pts[i],0));a_=Vector((*pts[i-1],0));c=Vector((*pts[(i+1)%len(pts)],0));u=(a_-p).normalized();w=(c-p).normalized();h=u.angle(w)/2;d=min(r/math.tan(h),(a_-p).length*.45,(c-p).length*.45);s,e=p+u*d,p+w*d;o=[]
    for j in range(n+1):t=j/n;q=s*(1-t)**2+p*2*t*(1-t)+e*t*t;o.append((q.x,q.y))
    return o

# ---------------------------------------------------------------- glass: one picture with alpha: dirt, cracks, cobweb
def glasspic(n=1024):
    """top half: the windscreen, struck once; below left: a dirty side window; below right: a cobweb"""
    r=random.Random(12);A=np.zeros((n,n,4),np.float32);g=np.zeros((n,n),np.float32);rs=np.random.RandomState(4)
    for o in range(7):
        k=2**(o+2);q=rs.rand(k+1,k+1).astype(np.float32);x=np.linspace(0,k,n,endpoint=False);i=x.astype(int);f=x-i;f=f*f*(3-2*f);t=q[i][:,i]*(1-f)[None,:]+q[i][:,i+1]*f[None,:];b=q[i+1][:,i]*(1-f)[None,:]+q[i+1][:,i+1]*f[None,:];g+=(t*(1-f)[:,None]+b*f[:,None])*.55**o
    g=(g-g.min())/(g.max()-g.min());L=np.zeros((n,n),np.float32)
    def line(a_,b_,w,k):
        (x0,y0),(x1,y1)=a_,b_;m=w+2;u0,u1=int(max(0,min(x0,x1)-m)),int(min(n,max(x0,x1)+m+1));v0,v1=int(max(0,min(y0,y1)-m)),int(min(n,max(y0,y1)+m+1))
        if u1<=u0 or v1<=v0:return
        X,Y=np.meshgrid(np.arange(u0,u1)+.5,np.arange(v0,v1)+.5);dx,dy=x1-x0,y1-y0;t=np.clip(((X-x0)*dx+(Y-y0)*dy)/max(1e-6,dx*dx+dy*dy),0,1);d=np.hypot(X-x0-t*dx,Y-y0-t*dy);L[v0:v1,u0:u1]=np.maximum(L[v0:v1,u0:u1],np.clip(w-d,0,1)*k)
    def star(cx,cy,rays,reach,y0,y1):
        ang=sorted(math.tau*(i+r.uniform(-.3,.3))/rays for i in range(rays));lines=[]
        for q in ang:
            p=(cx,cy);l=[p];R_=reach*r.uniform(.35,1.);s_=9
            while math.dist(l[-1],(cx,cy))<R_:
                q+=r.uniform(-.13,.13);p=(p[0]+s_*math.cos(q),p[1]+s_*math.sin(q)*1.25);s_*=1.10
                if not(4<p[0]<n-4 and y0+4<p[1]<y1-4):break
                l.append(p)
            lines.append(l)
            for i,(u,v) in enumerate(zip(l,l[1:])):line(u,v,1.7 if i<5 else 1.15,.95 if i<5 else .75)
        for i in range(1,5):
            for u,v in zip(lines,lines[1:]+lines[:1]):
                if len(u)>i and len(v)>i and r.random()<.86-.13*i:line(u[i],v[i],1.2,.7)
    star(655,775,17,520,512,1024);star(170,640,9,190,512,1024);star(120,300,8,260,0,512)
    cx,cy=560,470;web=[]
    for i in range(11):
        q=-PI/2*(i+r.uniform(-.2,.2))/10;l=430*r.uniform(.8,1.);web.append((q,l));line((cx,cy),(min(1018,cx+l*math.cos(q)),max(6,cy+l*math.sin(q))),1.0,.55)
    for k in range(1,17):
        for (q0,l0),(q1,l1) in zip(web,web[1:]):
            d=k/17
            if r.random()<.13:continue
            a_=(cx+l0*d*math.cos(q0),cy+l0*d*math.sin(q0));b_=(cx+l1*d*math.cos(q1),cy+l1*d*math.sin(q1));m=((a_[0]+b_[0])/2*.985+cx*.015,(a_[1]+b_[1])/2*.985+cy*.015);line(a_,m,.9,.42);line(m,b_,.9,.42)
    v=np.linspace(0,1,n)[:,None]*np.ones((1,n));film=.10+.46*np.clip((g-.42)/.34,0,1)**1.4;half=np.where(v>=.5,(v-.5)*2,v*2);film+=.34*np.clip(1-half/.30,0,1)**1.6*(.5+g);film[:n//2,n//2:]=0
    A[:,:,3]=np.clip(np.maximum(film,L),0,.96);c=np.where(L>.25,.62,0)
    for i,(d,w) in enumerate(((.20,.34),(.19,.33),(.15,.27))):A[:,:,i]=np.where(c>0,c*.95,d+(w-d)*g)
    im=bpy.data.images.new('car_glass',n,n,alpha=True);im.pixels.foreach_set(A.ravel());im.update();im.pack();return im
def pane(name,pts,nu,nv,f,uv,mat):
    b=bmesh.new();q=b.faces.new([b.verts.new((u,v,0)) for u,v in pts]);us=[p[0] for p in pts];vs=[p[1] for p in pts];a0,a1,b0,b1=min(us),max(us),min(vs),max(vs)
    for ax,lo,hi,n in((0,a0,a1,nu),(1,b0,b1,nv)):
        for i in range(1,n):no=[0,0,0];no[ax]=1;co=[0,0,0];co[ax]=lo+(hi-lo)*i/n;bmesh.ops.bisect_plane(b,geom=b.verts[:]+b.edges[:]+b.faces[:],plane_co=co,plane_no=no,dist=1e-5)
    l=b.loops.layers.uv.new('UVMap')
    for q in b.faces:
        for o in q.loops:u,v,_=o.vert.co;o[l].uv=(uv[0]+(uv[2]-uv[0])*(u-a0)/(a1-a0),uv[1]+(uv[3]-uv[1])*(v-b0)/(b1-b0))
    for v in b.verts:v.co=Vector(f(v.co.x,v.co.y))
    return mesh(name,b,mat)
def glass():
    m=bpy.data.materials.new('glass');m.use_nodes=True;nt=m.node_tree;p=nt.nodes['Principled BSDF'];t=nt.nodes.new('ShaderNodeTexImage');t.image=glasspic();nt.links.new(t.outputs[0],p.inputs['Base Color']);nt.links.new(t.outputs[1],p.inputs['Alpha']);p.inputs['Roughness'].default_value=.12
    def screen(x,v):k=x/.70;return (x*(1-.165*v),-.728+.030*k*k+.493*v,.952+.424*v-.020*k*k*v)
    o=[pane('glass',[(-.675,0),(.675,0),(.675,1),(-.675,1)],8,4,screen,(.004,.504,.996,.996),m)]
    S=lambda s:lambda u,v:(s*(G(u,v).x-.018),u,v)
    o.append(pane('g1',[(-.585,.95),(.115,.95),(.115,1.345),(-.120,1.345)],3,3,S(1),(.004,.004,.496,.496),m))
    for s in(1,-1):o.append(pane('g2',[(.185,.95),(.995,.95),(.915,1.17),(.770,1.345),(.185,1.345)],3,3,S(s),(.496,.004,.004,.496),m))
    # the cobweb hangs between the inner wing and the bulkhead
    o.append(pane('web',[(0,0),(1,0),(1,1),(0,1)],1,1,lambda u,v:(-.555+.30*u,-.985+.185*u+.02*v,.500+.330*v),(.504,.004,.996,.496),m))
    active(o[0],o);bpy.ops.object.join();q=bpy.context.view_layer.objects.active;q.name=q.data.name='glass';return q

# ---------------------------------------------------------------- under the bonnet
def engine():
    """an in-line four, whole and dead: every pipe goes where it goes in life"""
    N_='engine';iron=grime('iron',0x2a2723,0x4c463d,.86,1.,2,.75,.25);alu=grime('alu',0x5a5b57,0x8a8a83,.62,.8,4,.10,.15,.55);blue=shell('blue',0x4d6a72,1.3,.8,8,.1);blk=grime('blk',0x141413,0x2c2b29,.86,.8,6,.05,.2);rust=grime('rust',0x3a1d10,0x74401f,.95,.8,9,.9);rubb=grime('rubb',0x171716,0x35332e,.92,.6,10,.0,.3);white=plastic('white',0x9c9a88,.45,3,2.);bag=plastic('bag',0x55645f,.34,5,2.,0x3a3426);bagl=plastic('bagl',0x1f3a40,.12,6,2.);tin=metal('tin',0x8c8d86,.38,1.,0x3a2416,7,2.);cop=copper('cop',8,2.);wr=plastic('wr',0x6a1a14,.5,9,1.5);wk=plastic('wk',0x15171a,.5,10,1.5);wb=plastic('wb',0x274a63,.5,11,1.5);body_=shell('bay',0x6e8179,1.5,1.0,21,1.);orange=shell('orange',0x8a5526,.35,.8,13,.1);chalk=ink('chalk',0xc9c6b8,.9,.35,0x26262a,3,2.);yellow=ink('yel',0xb79a3a,.6,.4,0x20242a,4,2.);clean=plastic('clean',0x23262b,.34,12,2.,0x6a6252,.2);lead=metal('lead',0x9a9b9c,.42,.25,0x4a4a46,13,2.);wet=plastic('wet',0x0a0d0a,.05,14,2.);redp=plastic('redp',0x8a1c14,.40,15,2.)
    lf=[grime(f'leaf{i}',a_,b_,.9,.5,40+i,.0) for i,(a_,b_) in enumerate(((0x3a2413,0x6e4420),(0x4a3a18,0x80652c)))]
    A=lambda make,mat,at=(0,0,0),rot=(0,0,0),**k:add(N_,make,mat,at,rot,**k);T=lambda pts,r,mat,seg=6,**k:tube(N_,pts,r,mat,seg,**k)
    X=.02   # the engine stands a little to the driver's side
    bolt=lambda p,rot=(0,0,0),r_=.0075,m=tin:extra(cyl_bm(r_,.010,6),m,p,rot)
    # block, head, cover with its cap, sump, gearbox
    A(lambda:box_bm(.215,.500,.255),blue,(X,-1.215,.480),r=.014,lo_r=.012,dent=.002,hi=[extra(cyl_bm(.024,.008,24),rust,(X+.109,y,.50),(0,PI/2,0)) for y in(-1.36,-1.215,-1.07)]+[extra(box_bm(.012,.46,.012),blue,(X+s*.108,-1.215,z)) for s in(1,-1) for z in(.40,.585)])
    A(lambda:box_bm(.235,.505,.090),alu,(X,-1.215,.652),r=.008,lo_r=.006,hi=[extra(box_bm(.245,.012,.060),alu,(X,-1.43+i*.0716,.648)) for i in range(7)]);A(lambda:box_bm(.240,.512,.006),rust,(X,-1.215,.609),r=0,w=.6)
    cv=[(-.085,0),(.085,0),(.080,.050),(.050,.076),(-.050,.076),(-.080,.050)]
    A(lambda:sweep(cv,[(X,-.970,.700),(X,-1.215,.700),(X,-1.462,.700)]),orange,r=.012,lo_r=.010,hi=[extra(box_bm(.150,.014,.006),orange,(X,-1.40+i*.062,.778)) for i in range(7)]+[bolt((X+s*.070,y,.758),r_=.0085) for s in(1,-1) for y in(-1.43,-1.215,-1.0)])
    A(lambda:lathe_bm([(.001,.030),(.026,.030),(.031,.022),(.031,.006),(.022,0),(.001,0)],28),blk,(X,-1.385,.780),r=0,lo_make=lambda:lathe_bm([(.001,.030),(.030,.028),(.030,0)],14),hi=[extra(box_bm(.050,.010,.012),blk,(X,-1.385,.812))])
    A(lambda:box_bm(.190,.42,.10),iron,(X,-1.20,.310),r=.02,lo_r=.018,w=.5);A(lambda:cyl_bm(.150,.20,24,.090),alu,(X,-.88,.460),FR,r=.01,lo_make=lambda:cyl_bm(.150,.20,12,.090),lo_r=0,w=.6)
    # front of it: timing cover, pulleys, belt, fan
    A(lambda:box_bm(.180,.030,.300),alu,(X,-1.478,.540),r=.010,lo_r=.008,hi=[bolt((X+s*.080,-1.496,z),FR) for s in(1,-1) for z in(.43,.53,.63)])
    def pulley(x,z,r_,y=-1.545,m=iron):
        pr=[(.001,-.018),(r_,-.018),(r_*.84,-.004),(r_*.84,.004),(r_,.018),(r_*.72,.018),(r_*.66,.006),(.022,.006),(.020,.024),(.001,.024)];A(lambda:lathe_bm(pr,36),m,(x,y,z),FR,r=0,lo_make=lambda:lathe_bm([(.001,-.018),(r_,-.018),(r_*.84,0),(r_,.018),(.022,.008),(.001,.022)],14))
    pulley(X,.420,.066);pulley(X,.618,.056);ALT=(-.205,.560);pulley(X+ALT[0],ALT[1],.036)
    cs=[(X,.420,.063),(X,.618,.053),(X+ALT[0],ALT[1],.034)];hull=[]
    for i,q0,q1 in((0,-.25*PI-.55,.0),(1,0,.62*PI),(2,.62*PI,1.32*PI),(0,1.32*PI,1.45*PI)):
        x,z,r_=cs[i];hull+=[(x+r_*math.cos(q0+(q1-q0)*j/5),-1.545,z+r_*math.sin(q0+(q1-q0)*j/5)) for j in range(6)]
    A(lambda:sweep(rect(.012,.007),hull+[hull[0]]),rubb,r=0)
    A(lambda:cyl_bm(.030,.040,16),alu,(X,-1.590,.618),FR,r=.004,lo_r=0,hi=[bolt((X+.016*math.cos(q),-1.612,.618+.016*math.sin(q)),FR,.005) for q in(0,PI/2,PI,PI*1.5)])
    for i in range(4):
        q=math.tau*i/4+.42
        def blade(n):
            b=bmesh.new();m=[]
            for j in range(n+1):
                t=j/n;R=.026+.138*t;wd=.026+.020*t;tw=.75-.35*t;m.append([b.verts.new((R,s*wd*math.sin(tw)*.9,s*wd*math.cos(tw))) for s in(-1,1)])
            for u,v in zip(m,m[1:]):b.faces.new((u[0],u[1],v[1],v[0]))
            r=bmesh.ops.solidify(b,geom=b.faces[:],thickness=.003);bmesh.ops.recalc_face_normals(b,faces=b.faces);return b
        A(lambda:blade(8),redp if i!=2 else blk,(X,-1.592,.618),(0,q,0),r=0,lo_make=lambda:blade(3))
    # alternator
    A(lambda:lathe_bm([(.001,-.062),(.044,-.060),(.056,-.046),(.058,.040),(.048,.056),(.001,.058)],32),alu,(X+ALT[0],-1.455,ALT[1]),FR,r=0,lo_make=lambda:lathe_bm([(.001,-.062),(.050,-.056),(.058,.030),(.046,.058),(.001,.058)],14),hi=[extra(box_bm(.010,.050,.016),blk,(X+ALT[0]+.054*math.cos(q),-1.450,ALT[1]+.054*math.sin(q)),(0,-q,0)) for q in(math.tau*i/10 for i in range(10))]);T([(X-.09,-1.50,.655),(X+ALT[0],-1.50,ALT[1]+.066)],.008,iron)
    # the breather: carburettor and the round air filter
    CX=X-.175;A(lambda:sweep(rect(.050,.042),[(X-.11,-1.33,.665),(CX,-1.27,.672),(CX,-1.215,.676)]),alu,r=.010,lo_r=.006);A(lambda:sweep(rect(.050,.042),[(X-.11,-1.10,.665),(CX,-1.16,.672),(CX,-1.21,.676)]),alu,r=.010,lo_r=.006)
    A(lambda:box_bm(.095,.115,.085),alu,(CX,-1.215,.725),r=.010,lo_r=.006,hi=[bolt((CX+.04*x,-1.215+.047*y,.770),r_=.005) for x in(-1,1) for y in(-1,1)]+[extra(cyl_bm(.012,.014,16),tin,(CX-.05,-1.23,.73),(0,PI/2,0)),extra(box_bm(.10,.008,.012),tin,(CX,-1.276,.735)),extra(cyl_bm(.009,.12,12),tin,(CX,-1.17,.755),(0,PI/2,0))])
    AF=(CX+.030,-1.205,.812);A(lambda:lathe_bm([(.001,-.040),(.128,-.040),(.138,-.032),(.138,.020),(.144,.023),(.144,.030),(.120,.038),(.050,.034),(.030,.040),(.001,.040)],48),blk,AF,r=0,lo_make=lambda:lathe_bm([(.001,-.040),(.136,-.038),(.142,.026),(.118,.038),(.030,.036),(.001,.040)],22),hi=[extra(lathe_bm([(.001,.020),(.008,.018),(.010,.010),(.024,.006),(.024,0)],20),tin,(AF[0],AF[1],AF[2]+.040))]+[extra(box_bm(.012,.006,.046),tin,(AF[0]+.142*math.cos(q),AF[1]+.142*math.sin(q),AF[2]+.004),(0,0,q+PI/2)) for q in(.6,2.7,4.8)])
    A(lambda:sweep([(-.030,-.018),(.030,-.018),(.030,.018),(-.030,.018)],[(AF[0]-.06,AF[1]-.10,AF[2]-.004),(AF[0]-.115,AF[1]-.19,AF[2]-.006),(AF[0]-.150,AF[1]-.27,AF[2]-.012)]),blk,r=.008,lo_r=.006)
    # exhaust: four short pipes into one, burnt red
    EX=X+.165
    for i in range(4):y=-1.40+i*.123;T(bend([(X+.105,y,.632),(EX-.012,y,.628),(EX+.010,y+(-1.215-y)*.25,.585),(EX+.012,y+(-1.215-y)*.55,.520)],3),.019,rust,8,hi=14)
    A(lambda:box_bm(.052,.300,.050),rust,(EX+.010,-1.215,.505),r=.016,lo_r=.012);T(bend([(EX+.010,-1.215,.49),(EX,-1.18,.36),(X+.10,-1.02,.26),(X-.05,-.80,.24)],3),.023,rust,8,w=.5,hi=14);A(lambda:sheet([(-.13,0),(.13,0),(.13,1),(-.13,1)],4,2,lambda u,v:Vector((EX-.005+.045*math.sin(v*1.5),-1.215+u,.668-.065*v*v-.01)),.002),rust,r=0)
    # distributor, coil, plugs and their leads
    DI=Vector((X+.155,-1.452,.690));A(lambda:cyl_bm(.026,.090,20),alu,tuple(DI-Vector((0,0,.075))),r=.004,lo_r=0,lo_make=lambda:cyl_bm(.026,.090,10));A(lambda:lathe_bm([(.001,.050),(.022,.048),(.034,.034),(.038,.0),(.038,-.030),(.001,-.030)],28),wk,tuple(DI),r=0,lo_make=lambda:lathe_bm([(.001,.048),(.030,.040),(.038,-.030),(.001,-.030)],12),hi=[extra(cyl_bm(.0085,.026,14),wk,tuple(DI+Vector((.022*math.cos(q),.022*math.sin(q),.050)))) for q in(.8,2.37,3.94,5.5)]+[extra(cyl_bm(.0085,.030,14),wk,tuple(DI+Vector((0,0,.060))))])
    for i in range(4):
        y=-1.385+i*.115;q=(.8,2.37,3.94,5.5)[i];s_=DI+Vector((.022*math.cos(q),.022*math.sin(q),.055));e=Vector((X+.128,y,.690));A(lambda:cyl_bm(.0085,.055,10),wk,tuple(e+Vector((.010,0,.004))),(0,PI/2-.5,0),r=.002,lo_make=lambda:cyl_bm(.0085,.055,6));T(bend([tuple(s_),tuple(s_+Vector((.012,.01,.040+.008*i))),tuple((s_+e)/2+Vector((.060+.012*i,0,.060))),tuple(e+Vector((.050,-.012,.040))),tuple(e+Vector((.032,0,.018)))],3),.0042,wr if i!=1 else wk)
    CO=(.500,-1.130,.735);A(lambda:cyl_bm(.027,.110,24),tin,CO,r=.004,lo_r=0,lo_make=lambda:cyl_bm(.027,.110,12),hi=[extra(box_bm(.012,.060,.030),iron,(.530,-1.130,.735))]);A(lambda:lathe_bm([(.001,.040),(.010,.040),(.012,.014),(.026,.010),(.027,0),(.001,0)],20),wk,(CO[0],CO[1],CO[2]+.055),r=0,lo_make=lambda:lathe_bm([(.001,.040),(.011,.036),(.026,.008),(.001,0)],8))
    T(bend([(CO[0],CO[1],CO[2]+.092),(.470,-1.18,.868),(.36,-1.33,.850),tuple(DI+Vector((.02,.01,.115))),tuple(DI+Vector((0,0,.070)))],3),.0042,wr)
    # radiator, its hoses, the tank
    RY=-1.735;A(lambda:box_bm(.460,.040,.330),blk,(X-.01,RY,.590),r=.002,hi=[extra(box_bm(.440,.0030,.0032),alu,(X-.01,RY+s*.0205,.438+i*.0105)) for i in range(30) for s in(1,-1)]+[extra(box_bm(.0016,.046,.310),cop,(X-.01-.21+i*.0221,RY,.590)) for i in range(20)])
    for z,h in((.780,.062),(.408,.050)):A(lambda:box_bm(.480,.058,h),blk,(X-.01,RY,z),r=.012,lo_r=.010)
    both(lambda s:A(lambda:box_bm(.014,.050,.360),iron,(X-.01+s*.238,RY,.590),r=.002));A(lambda:lathe_bm([(.001,.016),(.022,.014),(.026,.004),(.026,-.006),(.018,-.014),(.001,-.014)],24),tin,(X+.10,RY,.822),r=0,lo_make=lambda:lathe_bm([(.001,.016),(.026,.006),(.018,-.014)],12))
    T(bend([(X-.13,RY+.02,.775),(X-.12,-1.66,.790),(X-.07,-1.57,.745),(X-.05,-1.485,.690)],4),.018,rubb,8,hi=14);T(bend([(X+.15,RY+.02,.415),(X+.17,-1.66,.400),(X+.13,-1.58,.420),(X+.07,-1.49,.440)],4),.018,rubb,8,hi=14)
    for p,r_ in(((X-.128,-1.695,.784),.0205),((X-.062,-1.520,.712),.0205),((X+.160,-1.690,.408),.0205)):A(lambda:tore(r_,.003,20,6),tin,p,(PI/2-.3,0,.2),r=0,lo_make=lambda:tore(r_,.003,10,3))
    A(lambda:pillow(.090,.165,.120,.020,3),white,(-.497,-1.175,.735),r=0,lo_make=lambda:pillow(.090,.165,.120,.018,1),hi=[extra(box_bm(.094,.168,.004),bagl,(-.497,-1.175,.705))]);A(lambda:cyl_bm(.022,.022,20),blk,(-.497,-1.175,.806),r=.003,lo_make=lambda:cyl_bm(.022,.022,10),lo_r=0);T(bend([(-.45,-1.215,.700),(-.36,-1.42,.790),(-.22,-1.62,.850),(X+.08,RY+.01,.835)],4),.0055,rubb)
    # the shelf of the battery with its clamps and leads; the battery itself is a part of its own
    BX,BY,BZ=-.418,-1.690,.500;A(lambda:box_bm(.200,.270,.008),rust,(BX,BY,BZ-.006),r=.002,hi=[extra(box_bm(.180,.010,.010),rust,(BX,BY+s*.12,BZ)) for s in(1,-1)]);A(lambda:box_bm(.024,.20,.07),rust,(BX-.07,BY,BZ-.045),r=.003);T([(BX+.095,BY-.10,BZ),(BX+.095,BY-.10,BZ+.215)],.0035,tin);T([(BX+.095,BY+.10,BZ),(BX+.095,BY+.10,BZ+.215)],.0035,tin)
    # brakes, heater, horn, washer bag, steering
    A(lambda:cyl_bm(.022,.170,18),alu,(.400,-.915,.690),FR,r=.004,lo_make=lambda:cyl_bm(.022,.170,9),lo_r=0);A(lambda:lathe_bm([(.001,-.045),(.034,-.045),(.040,-.030),(.042,.034),(.034,.044),(.001,.044)],28),white,(.400,-.945,.770),r=0,lo_make=lambda:lathe_bm([(.001,-.045),(.038,-.040),(.042,.034),(.001,.044)],12),hi=[extra(cyl_bm(.0428,.0014,28),wk,(.400,-.945,.770+z)) for z in(-.018,.014)]);A(lambda:cyl_bm(.032,.018,24),blk,(.400,-.945,.822),r=.004,lo_make=lambda:cyl_bm(.032,.018,12),lo_r=0)
    for i in range(3):T(bend([(.378,-.95+i*.045,.690),(.34-.01*i,-.93,.640),(.30,-.86,.600-.03*i),(.05,-.822,.590-.03*i),(-.38,-.83,.560-.03*i),(-.52,-1.0,.480)],3),.0030,cop if i else rust,w=.6)
    A(lambda:box_bm(.34,.090,.150),blk,(-.17,-.845,.800),r=.016,lo_r=.012,hi=[extra(cyl_bm(.05,.012,24),blk,(-.17,-.895,.800),FR)]);T(bend([(-.27,-.885,.760),(-.28,-.96,.700),(-.17,-1.0,.680),(X-.08,-.975,.660)],4),.012,rubb,8);T(bend([(-.10,-.885,.750),(-.06,-.95,.690),(-.02,-.99,.640),(-.12,-1.06,.580)],4),.012,rubb,8)
    for x,z in((.36,.560),(.44,.640)):A(lambda:lathe_bm([(.001,-.014),(.030,-.014),(.046,0),(.046,.006),(.028,.012),(.012,.022),(.001,.022)],28),rust,(x,-1.900,z),FR,r=0,lo_make=lambda:lathe_bm([(.001,-.014),(.046,.0),(.012,.020),(.001,.022)],14))
    def washer(n):
        b=pillow(.055,.150,.200,.022,n)
        for v in b.verts:k=.5-v.co.z/.20;v.co.x*=.45+1.1*k;v.co.y*=.82+.25*k
        return b
    A(lambda:washer(3),bag,(.500,-1.690,.660),(0,0,.1),r=0,lo_make=lambda:washer(1),hi=[extra(box_bm(.060,.080,.020),bagl,(.500,-1.690,.758))]);T(bend([(.50,-1.64,.60),(.47,-1.50,.70),(.53,-1.2,.82),(.50,-.90,.88),(.30,-.80,.90)],4),.0035,rubb)
    A(lambda:box_bm(.080,.110,.120),iron,(.440,-1.020,.480),r=.012,lo_r=.008,w=.6);T([(.440,-.96,.52),(.355,-.80,.610)],.013,iron,8)
    # wiring: the loom along the wing and the bulkhead with its branches, the fuse box
    T(bend([(.545,-1.95,.700),(.552,-1.70,.790),(.535,-1.42,.845),(.550,-1.15,.840),(.540,-.88,.845),(.30,-.815,.865),(-.05,-.812,.880),(-.42,-.815,.850),(-.545,-.95,.830),(-.545,-1.35,.842),(-.54,-1.52,.800),(BX-.09,BY+.12,BZ+.20)],3),.0085,rubb,6)
    for p,m in(([(.545,-1.55,.820),(.45,-1.50,.740),(.30,-1.52,.640),(X+.10,-1.50,.520)],wk),([(.548,-1.15,.835),(.520,-1.14,.830),(CO[0]+.012,CO[1],CO[2]+.070)],wb),([(.40,-.822,.862),(.42,-.88,.850),(.40,-.93,.835)],wr),([(-.10,-.815,.875),(-.10,-.96,.800),(CX+.02,-1.12,.770)],wb),([(-.54,-1.40,.835),(-.42,-1.42,.700),(-.30,-1.43,.610),(X+ALT[0]-.03,-1.44,.585)],wr),([(.52,-1.90,.72),(.47,-1.89,.68),(.44,-1.885,.64)],wb)):T(bend(p,4),.0030,m)
    A(lambda:box_bm(.120,.030,.060),wk,(.20,-.822,.800),r=.004,hi=[extra(box_bm(.007,.004,.030),white if i%2 else redp,(.150+i*.0142,-.838,.800)) for i in range(8)])
    # crossmember, frame rails, suspension cups with rain in one of them, the panel the lid closes on
    A(lambda:box_bm(.86,.110,.080),iron,(0,-1.400,.250),r=.012,lo_r=.010,w=.5)
    def rail(s):
        A(lambda:box_bm(.070,1.16,.095),body_,(s*.435,-1.375,.385),r=.006,w=.6);A(lambda:lathe_bm([(.040,.000),(.062,.006),(.086,.004),(.098,-.010),(.106,-.080),(.112,-.260)],36),body_,(s*.535,FA,.812),r=0,lo_make=lambda:lathe_bm([(.040,.000),(.086,.004),(.100,-.012),(.112,-.260)],16),hi=[bolt((s*.535+.072*math.cos(q),FA+.072*math.sin(q),.822)) for q in(.5,2.6,4.7)]);A(lambda:cyl_bm(.044,.010,24),wet if s>0 else rust,(s*.535,FA,.806),r=0,lo_make=lambda:cyl_bm(.044,.010,12))
        A(lambda:sheet([(-.555,.27),(-.255,.27),(-.255,.80),(-.555,.80)],2,2,lambda u,v:Vector((s*u,-1.880,v)),.006),body_,r=0,w=.6)
    both(rail)
    A(lambda:sweep([(-.045,-.012),(.045,-.012),(.045,.012),(-.045,.012)],[(-.640,-1.945,.792),(-.32,-1.945,.800),(0,-1.945,.804),(.32,-1.945,.800),(.640,-1.945,.792)]),body_,r=.004,lo_r=.003,hi=[extra(cyl_bm(.012,.006,18),wk,(x,-1.945,.816)) for x in(-.45,-.2,.2,.45)]);A(lambda:box_bm(.070,.050,.030),tin,(0,-1.955,.822),r=.004);A(lambda:box_bm(1.10,.050,.050),body_,(0,-1.890,.300),r=.006,w=.5)
    # leaves and dirt that fell in with the lid open
    leaves(N_,lambda q:((q.choice((-1,1))*q.uniform(.46,.55),q.uniform(-1.30,-.82),q.uniform(.845,.858)),0,0),12,21,lf);leaves(N_,lambda q:((q.uniform(-.35,.35),q.uniform(-1.98,-1.91),.822),0,0),12,22,lf);leaves(N_,lambda q:((AF[0]+q.uniform(-.09,.09),AF[1]+q.uniform(-.09,.09),AF[2]+.042),0,0),6,23,lf)
    # ---- the battery: new and clean, with chalk on it; terminals up, a strap to carry it by
    B_='battery';Q=lambda make,mat,at=(0,0,0),rot=(0,0,0),**k:add(B_,make,mat,(BX+at[0],BY+at[1],BZ+at[2]),rot,**k)
    Q(lambda:box_bm(.170,.240,.155),clean,(0,0,.0785),r=.005,lo_r=.004,w=1.6,hi=[extra(box_bm(.004,.006,.130),clean,(s*.0855,y*.030,.075)) for s in(1,-1) for y in(-3,-2,2,3)]+[extra(text_bm('6СТ-55',.030,.0004),yellow,(BX,BY-.1212,BZ+.108),FR),extra(text_bm('03-12 ЗАР',.036,.0004),chalk,(BX+.002,BY-.1212,BZ+.060),(PI/2,.06,0))])
    P[-1].hi[1:9]=[place(o,(BX,BY,BZ)) for o in P[-1].hi[1:9]]
    Q(lambda:box_bm(.176,.246,.026),clean,(0,0,.166),r=.004,lo_r=.003,w=1.6);Q(lambda:box_bm(.052,.205,.010),clean,(-.030,0,.183),r=.003,w=1.6,hi=[extra(cyl_bm(.013,.008,22),wk,(BX-.030,BY+(i-2.5)*.034,BZ+.190)) for i in range(6)])
    for y,m in((-.088,redp),(.088,wk)):Q(lambda:cyl_bm(.0095,.022,20,.0082),lead,(.050,y,.188),r=.001,lo_make=lambda:cyl_bm(.0095,.022,10,.0082),w=1.6,hi=[extra(cyl_bm(.016,.002,24),m,(BX+.050,BY+y,BZ+.1795))])
    # the clamps lie beside, on their leads: they are put on and taken off by the game
    for i,(y,m) in enumerate(((-.088,wr),(.088,wk))):
        n=f'clamp{i}';add(n,lambda:tore(.0135,.0055,24,8),lead,(BX+.050,BY+y,BZ+.190),r=0,w=1.6,lo_make=lambda:tore(.0135,.0055,12,4));add(n,lambda:box_bm(.030,.014,.012),lead,(BX+.050+.024,BY+y,BZ+.190),r=.002,w=1.6);tube(n,bend([(BX+.085,BY+y,BZ+.190),(BX+.125,BY+y,BZ+.200),(BX+.150,BY+y*(.8 if i==0 else 1.5),BZ+.150),(BX+.145,BY+y*(1.6 if i==0 else 1.9),BZ+.02)],4),.0055,m,6)
    return P
def settle(parts):
    for p in parts:
        for o in(p.lo,*p.hi):o.data.transform(Matrix.Translation((0,0,-DROP)))
def lower(v):return (v[0],v[1],v[2]-DROP)
if __name__=='__main__':
    reset()
    def draft(p,more=()):
        """the detailed parts as they are, nothing baked: a quick look at the shapes"""
        for q in p:
            for h in q.hi:h.data.transform(Matrix.Translation(Vector(lower(HINGE)))@Matrix.Rotation(-.95 if q.node=='hood' else 0,4,'X')@Matrix.Translation(-Vector(lower(HINGE))))
        t={}
        for q in p:q.lo.data.calc_loop_triangles();t[q.node]=t.get(q.node,0)+len(q.lo.data.loop_triangles);q.lo.hide_render=True
        print('BUILT draft',t,flush=True);return [h for q in p for h in q.hi]+list(more)
    DR=os.environ.get('DRAFT')
    if what=='body':
        p=body();settle(SIT);gl=glass();gl.data.transform(Matrix.Translation((0,0,-DROP)));PV0=(-.600,-1.945,.812)
        for q in p:
            if q.node=='prop':
                for o in(q.lo,*q.hi):o.data.transform(Matrix.Translation(PV0))
        f=draft(p,[gl]) if DR else build('car',p,2048,cage=.008,ray=.030,shade=.7,pivots={'hood':lower(HINGE),'prop':lower(PV0)},far={'body':4600},also=[gl])
        for o in f:
            if DR:break
            if o.name=='hood':o.rotation_euler=(-.95,0,0)
            if o.name=='prop':o.rotation_euler=(-math.atan2(.82,.61),0,0)
        views={'1':((1.4,-2.2,.75),1.25),'2':((-1.3,2.1,.7),1.25),'3':((2.4,.2,.35),1.2),'4':((.1,-.9,1.5),1.5)}
    else:
        p=engine();settle(P);f=draft(p) if DR else build('carengine',p,2048,cage=.004,ray=.014,shade=.35,pivots={'battery':lower((-.418,-1.690,.500))},weights={'battery':1.3,'clamp0':1.3,'clamp1':1.3});views={'1':((.5,-1.6,1.5),1.35),'2':((1.5,-.5,1.1),1.35),'3':((-1.3,-1.0,1.2),1.35),'4':((0,-.35,2),1.35)}
    if shots:
        os.makedirs(shots,exist_ok=True)
        for k,(v,z) in views.items():
            n=[o for o in bpy.data.objects if o.name in('floor','cam','l')]
            for o in n:bpy.data.objects.remove(o)
            if DR and k not in DR:continue
            picture([o for o in f if o.name!='body_far'],f'{shots}/{"car" if what=="body" else "carengine"}-{k}.jpg',size=(1200,800),view=v,zoom=z)
