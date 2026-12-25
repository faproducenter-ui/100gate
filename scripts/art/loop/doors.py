"""The doors: two of painted wood, two of steel, each with its frame. blender -b -P scripts/art/loop/doors.py -- doors [picture dir]
Nothing is baked: uv0 is metres along the grain (a tile of the wood or of the rust), uv1 the place on the door in metres (x from the hinge, height), by which the paint knows
where hands and boots have been. The colour: r the tone of the piece, g 1 on a rubbed edge, b 0 painted, 0.5 iron furniture, 1 a dark hole; its alpha 1 = the second paint.
A leaf hangs on its own zero: x along it, y (-Y here) into the room it opens to. Its handle turns about the spindle. The frame lies round the same zero."""
import sys,os,math,random
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
W,H,TH,WALL=.914,2.069,.040,.160
# in the frame of the leaf: y .006 is its face to the room, .046 its back
F0,F1,FM=.006,.046,.026
PARTS=[]
def paint_piece(b,at=(0,0,0),grain=2,kind=0.,alt=0.,r=.0015,seg=1,seed=1,rot=(0,0,0),smooth=False,edge=True):
    """a bmesh at a place, its bevels marked as rubbed edges"""
    b.normal_update()
    if r:
        es=[e for e in b.edges if e.is_manifold and e.calc_face_angle(0)>.6]
        res=bmesh.ops.bevel(b,geom=es,offset=r,offset_type='OFFSET',segments=seg,profile=.5,affect='EDGES',clamp_overlap=True)
        marks=set(res['faces'])
    else:marks=set()
    b.faces.ensure_lookup_table();b.faces.index_update();idx=[f in marks for f in b.faces];moved(b,at,rot)
    me=bpy.data.meshes.new('p');b.normal_update();b.to_mesh(me);b.free();o=link(bpy.data.objects.new('p',me));me.materials.append(bpy.data.materials['door'])
    active(o);o.modifiers.new('t','TRIANGULATE')
    c=me.attributes.new('mk','FLOAT','FACE')
    for p in me.polygons:c.data[p.index].value=1. if idx[p.index] and edge else 0.
    bpy.ops.object.modifier_apply(modifier='t')
    for p in me.polygons:p.use_smooth=True
    if smooth:
        bpy.ops.object.shade_smooth_by_angle(angle=.7)
    else:n=o.modifiers.new('w','WEIGHTED_NORMAL');n.mode='FACE_AREA';n.weight=100;bpy.ops.object.modifier_apply(modifier='w')
    q=random.Random(seed*7919);ox,oy=q.random(),q.random();tone=q.uniform(.86,1.);me.uv_layers.new(name='UVMap');me.uv_layers.new(name='place');me.color_attributes.new('Col','FLOAT_COLOR','CORNER');U,P,C,mk=me.uv_layers['UVMap'],me.uv_layers['place'],me.color_attributes['Col'],[d.value for d in me.attributes['mk'].data]
    for f in me.polygons:
        ax=max(range(3),key=lambda i:abs(f.normal[i]));a,d=[i for i in range(3) if i!=ax]
        if d!=grain:a,d=d,a
        g=mk[f.index]
        for l in f.loop_indices:
            p=me.vertices[me.loops[l].vertex_index].co;U.data[l].uv=(p[a]+ox,p[d]+oy+ax*.31);P.data[l].uv=(p.x+(p.y-FM)*.35*(ax==0),1-p.z);C.data[l].color=(tone,g,kind,alt)
    me.attributes.remove(me.attributes['mk']);return o
def box(x0,x1,z0,z1,y0,y1,**k):return paint_piece(box_bm(x1-x0,y1-y0,z1-z0),((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),**k)
def moulding(x0,x1,z0,z1,y,out,prof,**k):
    """a mitred bead round a panel; prof: (into the opening, off the panel's plane) ; out -1 to the room, 1 to the back"""
    b=bmesh.new();R=[]
    for (cx,cz,sx,sz) in((x0,z0,1,1),(x1,z0,-1,1),(x1,z1,-1,-1),(x0,z1,1,-1)):R.append([b.verts.new((cx+sx*i,y+out*o,cz+sz*i)) for i,o in prof])
    for i in range(4):
        A,B=R[i],R[(i+1)%4]
        for j in range(len(prof)-1):b.faces.new((A[j],B[j],B[j+1],A[j+1]))
    bmesh.ops.recalc_face_normals(b,faces=b.faces)
    c=((x0+x1)/2,(z0+z1)/2);f=max(b.faces,key=lambda f:abs(f.normal.y))
    if f.normal.y*out<0:bmesh.ops.reverse_faces(b,faces=b.faces)
    return paint_piece(b,r=0,**k)
def field(x0,x1,z0,z1,y0,y1,rise,inset,**k):
    """a panel with a raised middle on both sides"""
    b=box_bm(x1-x0,y1-y0,z1-z0);b.faces.ensure_lookup_table();fs=[f for f in b.faces if abs(f.normal.y)>.9]
    for f in fs:
        n=f.normal.copy();r=bmesh.ops.inset_region(b,faces=[f],thickness=inset,depth=0);bmesh.ops.translate(b,verts=f.verts,vec=n*rise)
    return paint_piece(b,((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),r=0,**k)
def shape(pts,t):return outline(pts,t)
def rounded(w,h,r,n=4):
    l=[]
    for cx,cz,a in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,1),(-w/2+r,-h/2+r,2),(w/2-r,-h/2+r,3)):l+=[(cx+r*math.cos((a+i/n)*PI2),cz+r*math.sin((a+i/n)*PI2)) for i in range(n+1)]
    return l
def lever(x,z,alt,steel=False):
    """the handle of both sides on one spindle; its zero is the spindle"""
    l=[]
    for s,y in((-1,F0),(1,F1)):
        l.append(paint_piece(lathe_bm([(.0115,.0),(.0115,.003),(.0095,.007),(.0085,.031),(.0095,.045),(0,.047)],10),(0,y,0),kind=.5,alt=alt,r=0,rot=(PI2*(1 if s<0 else -1),0,0),smooth=True,seed=3))
        yy=y+s*.038;pts=[(0,yy,0),(-.030,yy+s*.001,.001),(-.070,yy,.0005),(-.100,yy-s*.003,-.004),(-.116,yy-s*.010,-.006)]
        l.append(paint_piece(tube_bm(pts,.0072 if not steel else .0085,8),kind=.5,alt=alt,r=0,smooth=True,seed=4))
    o=one('h',l);o.location=(x,0,z);return o
def plate(x,z,alt,w=.044,h=.190,key=-.062):
    """escutcheons on both faces with a real keyhole, four screws"""
    l=[]
    for s,y in((-1,F0),(1,F1)):
        hole=[moved(cyl_bm(.0042,.02,12),(0,0,key),(PI2,0,0)),moved(box_bm(.0042,.02,.012),(0,0,key-.007))]
        b=cut(shape(rounded(w,h,.012 if s else 0,3),.0024),hole);bmesh.ops.dissolve_limit(b,angle_limit=.01,verts=b.verts,edges=b.edges)
        l.append(paint_piece(b,(x,y+s*.0012,z),kind=.5,alt=alt,r=0,seed=5))
        l.append(paint_piece(box_bm(.012,.0004,.024),(x,y+s*.0003,z+key-.004),kind=1.,alt=alt,r=0,seed=6,edge=False))
        for zz in(h/2-.012,-h/2+.012):
            c=lathe_bm([(0,.0016),(.0044,0)],7);l.append(paint_piece(c,(x,y+s*.0024,z+zz),kind=.5,alt=alt,r=0,rot=(PI2*(1 if s<0 else -1),0,0),smooth=True,seed=7));l.append(paint_piece(box_bm(.0076,.0004,.0009),(x,y+s*.0040,z+zz),kind=1.,r=0,rot=(0,.5*zz*20,0),seed=8,edge=False))
    return l
def hinges(zs,alt,h=.10,r=.0065):
    l=[]
    for i,z in enumerate(zs):
        for k in range(3):l.append(paint_piece(cyl_bm(r,h/3-.0010,9),(0,0,z+(k-1)*h/3),kind=.5,alt=alt,r=0,smooth=True,seed=9))
        for s in(-1,1):l.append(paint_piece(lathe_bm([(0,.0065),(.0045,.0035),(.0045,0)],7),(0,0,z+s*h/2),kind=.5,alt=alt,r=0,rot=(0 if s>0 else math.pi,0,0),smooth=True,seed=9))
    return l
def latch(w,z,alt):return [box(w+.003-.0002,w+.0035,z-.09,z+.05,FM-.011,FM+.011,kind=.5,alt=alt,r=0,seed=10),paint_piece(shape([(0,-.008),(.010,-.008),(.010,.008),(0,.008)],.012),(w+.0025,FM,z),kind=.5,alt=alt,r=.0015,seed=11)]
def one(name,l):
    active(l[0],l)
    if len(l)>1:bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active;o.name=o.data.name=name;return o
BEAD=[(-.001,.0125),(.003,.0125),(.0090,.0080),(.0110,.0028),(.0150,0)]
def wooden(name,alt,cols,rows,rails):
    """cols: clear widths come from the stiles; rows: (z0,z1) of the openings; rails between them"""
    B=.008;l=[];x0,x1=.003,.003+W;S=.112;k=dict(alt=alt);n=1
    for a,b in((x0,x0+S),(x1-S,x1)):l.append(box(a,b,B,B+H,F0,F1,seed=n,r=.0022,**k));n+=1
    zs=[B]+[z for r in rows for z in r]+[B+H]
    for a,b in zip(zs[::2],zs[1::2]):l.append(box(x0+S+.0003,x1-S-.0003,a,b,F0+.0002,F1-.0002,seed=n,r=.0016,**k));n+=1
    for (a,b),c in zip(rows,cols):
        L,Rr=x0+S,x1-S;m=.100
        if c==2:l.append(box((L+Rr-m)/2,(L+Rr+m)/2,a+.0003,b-.0003,F0+.0002,F1-.0002,seed=n,r=.0016,**k));n+=1;spans=[(L,(L+Rr-m)/2),((L+Rr+m)/2,Rr)]
        else:spans=[(L,Rr)]
        for p,q in spans:
            l.append(field(p-.004,q+.004,a-.004,b+.004,FM-.007,FM+.007,.0055,.052,seed=n,**k));n+=1
            for s,y in((-1,FM-.007),(1,FM+.007)):l.append(moulding(p,q,a,b,y,s,BEAD,seed=n,**k))
    X=x1-.055;Z=1.0
    l+=plate(X,Z,alt)+hinges([.24,1.04,1.86],alt)+latch(W,Z,alt)
    leaf=one(name,l);h=lever(X,Z,alt);h.name=h.data.name='handle_'+name;return [leaf,h]
def frame(name,alt,w,h,steel=False):
    """jambs, stops, casings on both walls, threshold; clear opening w x h, zero on the hinge"""
    l=[];k=dict(alt=alt);J=.040;y0,y1=0.,WALL;n=20;C=.074;ct=.014
    for a,b in((-J,0),(w,w+J)):l.append(box(a,b,0,h+J,y0,y1,seed=n,r=.0025,**k));n+=1
    l.append(box(0,w,h,h+J,y0,y1,seed=n,grain=0,r=.0025,**k));sy=F1+.002
    for a,b in((0,.012),(w-.012,w)):l.append(box(a,b,.015,h,sy,sy+.032,seed=n,r=.0015,**k));n+=1
    l.append(box(.012,w-.012,h-.012,h,sy,sy+.032,grain=0,seed=n,r=.0015,**k))
    # casings: mitred at the corners, a little profile
    for s,y in((-1,0.),(1,WALL)):
        i=.011
        def bar(p):
            b=bmesh.new();f=b.faces.new([b.verts.new((x,y-s*.0005,z)) for x,z in p]);r=bmesh.ops.extrude_face_region(b,geom=[f]);v=[q for q in r['geom'] if isinstance(q,bmesh.types.BMVert)];bmesh.ops.translate(b,verts=v,vec=(0,s*ct,0));bmesh.ops.recalc_face_normals(b,faces=b.faces);return b
        A,B2,T,T2=-i,w+i,h+i,h+i+C
        l.append(paint_piece(bar([(A-C,.0),(A,.0),(A,T),(A-C,T2)]),seed=n,r=.0035,**k));l.append(paint_piece(bar([(B2,.0),(B2+C,.0),(B2+C,T2),(B2,T)]),seed=n+1,r=.0035,**k));l.append(paint_piece(bar([(A,T),(B2,T),(B2+C,T2),(A-C,T2)]),seed=n+2,grain=0,r=.0035,**k));n+=3
    l.append(box(0,w,-.004,.004,.0,F1+.002,grain=0,seed=n,r=.001,**k));l.append(box(0,w,-.004,.016,F1+.002,WALL+.006,grain=0,seed=n+1,r=.004,**k))
    # the plate the latch falls into
    l.append(box(w-.0010,w+.0002,.93,1.07,FM-.012,FM+.012,kind=.5,alt=alt,r=0,seed=n+2));l.append(box(w-.0013,w-.0009,.985,1.015,FM-.008,FM+.008,kind=1.,alt=alt,r=0,edge=False))
    return one(name,l)
def steel(name,w,h):
    """sheet over a frame: a folded border, two pressed fields, a stiffener, bolts, a lever handle"""
    B=.008;l=[];k=dict(alt=0.);x0,x1=.003,.003+w;n=40;S=.062
    l.append(box(x0,x1,B,B+h,F0+.0035,F1-.0035,seed=n,r=.0015,**k))
    zs=[B,.86,1.16,B+h]
    for s,(a,b) in((-1,(F0,F0+.0037)),(1,(F1-.0037,F1))):
        for p,q in((x0,x0+S),(x1-S,x1)):l.append(box(p,q,B,B+h,a,b,seed=n,r=.0014,**k));n+=1
        for p,q in((B,B+S),(.86,1.16),(B+h-S,B+h)):l.append(box(x0+S-.001,x1-S+.001,p,q,a+(.0002 if s<0 else 0),b-(0 if s<0 else .0002),grain=0,seed=n,r=.0014,**k));n+=1
        y=F0 if s<0 else F1
        for z in(.10,.52,.94,1.36,1.72,h-.05):
            for x in(x0+S/2,x1-S/2):
                if x>x1-.1 and abs(z-1.)<.12:continue
                l.append(paint_piece(lathe_bm([(0,.0044),(.0052,.0033),(.0078,0)],7),(x,y,z),alt=0.,r=0,rot=(PI2*(-s),0,0),smooth=True,seed=n))
    X=x1-.060
    for o in plate(X,1.,1.,.050,.200):l.append(o)
    l+=hinges([.26,1.04,1.84],1.,.14,.009)+latch(w,1.,1.)
    leaf=one(name,l);hd=lever(X,1.,1.,True);hd.name=hd.data.name='handle_'+name;return [leaf,hd]
reset();what=sys.argv[-1];shots=what if what!='doors' else None
bpy.data.materials.new('door').use_nodes=True
G=.008+H
A=wooden('doorA',0.,(2,2),((.225,.845),(1.045,1.945)),None);Bd=wooden('doorB',1.,(1,1,1),((.225,.700),(.870,1.310),(1.420,1.945)),None)
fA=frame('frameA',0.,.920,G+.003);fB=frame('frameB',1.,.920,G+.003)
s1=steel('steelA',1.014,H);f1=frame('frameSA',0.,1.020,G+.003,True);s2=steel('steelB',1.114,2.149);f2=frame('frameSB',0.,1.120,2.160,True)
final=[*A,*Bd,fA,fB,*s1,f1,*s2,f2]
for o in final:o.data.materials.clear();o.data.materials.append(bpy.data.materials['door'])
out=os.path.join(ROOT,'public/assets/loop/props/doors.glb');active(final[0],final);bpy.ops.export_scene.gltf(filepath=out,use_selection=True,export_format='GLB',export_yup=True,export_apply=True,export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_tangents=False)
f=os.path.join(ROOT,'art/loop/doors.blend');os.makedirs(os.path.dirname(f),exist_ok=True);bpy.ops.wm.save_as_mainfile(filepath=f,compress=True)
print('BUILT doors',{o.name:len(o.data.polygons) for o in final},os.path.getsize(out)//1024,'KB')
if shots:
    os.makedirs(shots,exist_ok=True)
    for a in final:a.hide_render=a not in (A[0],A[1],fA)
    picture([A[0],A[1],fA],f'{shots}/doorA.jpg',view=(.5,-2.4,.3))
