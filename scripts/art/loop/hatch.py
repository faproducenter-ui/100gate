"""Ilya's car, prepared once for the film and for the game: the bought hatchback (see CREDITS.md) made light, its small relief kept in the normals.
node scripts/loop/unpack.mjs public/assets/iso/trailer/car.glb <raw.glb>;  RAW=<raw.glb> blender -b -P scripts/art/loop/hatch.py -- in|out|wreck [picture dir]
hatchin: the cabin (in, steer, door_in, dash, mirrors), the same in the whole car and in the wreck. hatchout: the whole body for the road.
hatchwreck: the body wrapped round a tree, the engine in the gaps of the crumpled bonnet, the blown airbag, the torn bark.
Z is up, the front looks at -Y, the driver sits on +X, the ground is z = 0."""
import sys,os,math,random
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
import kit
from mathutils import noise as pn,Quaternion
PI=math.pi;ARG=sys.argv[sys.argv.index('--')+1:];what=ARG[0];shots=ARG[1] if len(ARG)>1 else None;DR=os.environ.get('DRAFT')
K=1.12;LIFT=.687*1.12
def raw(x,y,z):return Vector((x*K,-z*K,y*K+LIFT))   # a point in the units the film counts the car in
HUB=raw(.335,.197,.447)
# ---------------------------------------------------------------- the tree and the blow
TX,TR=.13,.235             # the trunk stands a little to the driver's side of the middle
DEPTH=.50                  # how far it went in
NOSE=-1.949;TY=NOSE+DEPTH-TR   # the axis of the trunk
OPEN=1.0                   # how wide the passenger's door of the wreck stands, radians
END=-.93                   # nothing gave way behind this
def clamp(x,a=0.,b=1.):return min(b,max(a,x))
def smooth(a,b,x):t=clamp((x-a)/(b-a));return t*t*(3-2*t)
def fold(u):
    """a sharp crease now and then: -1 .. 1"""
    u=u%1.;return abs(u*2-1)*2-1
def crush(p,hood=False,noise=1.):
    """where a point of the front ends up. Metal is pushed back, folds up like a tent, bulges to the sides, and never enters the trunk."""
    x,y,z=p
    if y>END+.12:return Vector(p)
    dx=x-TX;far=max(0.,abs(dx)-TR*.55)
    d=DEPTH*math.exp(-(far/.40)**1.35)+.035*(1 if x>0 else .4)
    s=clamp((END-y)/(END-NOSE),0,1.15);g=s**1.35 if s<=1 else 1.
    q=Vector((x,y+d*g,z));strain=d*1.35*s**.35*(1-smooth(1.0,1.15,s)*.4)
    if hood:
        # torn off its lock, bent in the middle like a roof; the hinges are pushed back and up
        m=.47;t=1-abs(s-m)/(m if s<m else 1-m) if s<1 else 0;t=clamp(t)
        side=.45+.55*math.exp(-(dx/.42)**2);q.z+=.275*t**.92*side+.030*smooth(.0,.10,s)*(1-t);q.y+=.03*(1-s)
        q.z-=.05*smooth(.8,1.,s)*math.exp(-(dx/.3)**2)
    else:
        # wings go out sideways where they are pressed together; the driver's side more
        w=math.sin(PI*clamp(s))*smooth(.40,.72,abs(x));q.x+=(1 if x>0 else -1)*w*(.085 if x>0 else .035)*smooth(.25,.6,z)
        q.z+=.05*math.sin(PI*clamp(s))*smooth(.60,.85,z)*d/DEPTH
    # creases run across the way the force went, turning away from the trunk
    v=Vector((x*1.7,y*2.2,z*1.9));bent=pn.noise(v)*.55;a=fold(s*3.1+abs(dx)*1.3+bent)*.5+fold(s*5.3-dx*2.1+bent*1.6+.3)*.28
    n=(a*.050+pn.noise(Vector(p)*9)*.018+pn.noise(Vector(p)*23)*.006)*min(1.,strain*2.1)*noise
    q.z+=n*(1. if hood else .45);q.x+=n*(.15 if hood else (.75 if x>0 else -.75))*(1 if abs(x)>.3 else 0);q.y+=n*.35
    if not hood and z<.45:q.z-=.045*smooth(.5,1,s)*(1 if x>0 else .3)   # the bumper hangs on the side that was hit
    # the trunk is solid
    r=Vector((q.x-TX,q.y-TY));R=TR+.006
    if r.length<R+.03 and q.z<1.6:
        if r.length<1e-4:r=Vector((0,1))
        if r.y<-.3*R:r.y=abs(r.y)
        r.normalize();o=Vector((TX,TY))+r*(R+.012*(.5+.5*pn.noise(Vector(p)*30)));q.x,q.y=o
    return q

# ---------------------------------------------------------------- the supplied model
class Given:
    """a material of the model, able to show its channels to the baker as the workshop's own do"""
    def __init__(s,m):
        s.m=m;s.t=m.node_tree;s.p=next(n for n in s.t.nodes if n.type=='BSDF_PRINCIPLED');s.out=next(n for n in s.t.nodes if n.type=='OUTPUT_MATERIAL');s.e=s.t.nodes.new('ShaderNodeEmission');ALL.append(s)
        s.p.inputs['Alpha'].default_value=1
        for l in list(s.p.inputs['Alpha'].links):s.t.links.remove(l)
    def show(s,ch):
        if ch is None:s.t.links.new(s.p.outputs[0],s.out.inputs[0]);return
        i=s.p.inputs[{'color':'Base Color','rough':'Roughness','metal':'Metallic'}[ch]]
        for l in list(s.e.inputs[0].links):s.t.links.remove(l)
        if i.links:s.t.links.new(i.links[0].from_socket,s.e.inputs[0])
        else:v=i.default_value;s.e.inputs[0].default_value=(v,v,v,1) if isinstance(v,float) else tuple(v)
        s.t.links.new(s.e.outputs[0],s.out.inputs[0])
MOVE={'Left Front Tire Pivot':'LF','Right Front Tire Pivot':'RF','Left Back Tire Pivot':'LB','Right Back Tire Pivot':'RB','Steering Wheel Pivot':'steer','Trunk Pivot':'trunk','Left Front Door Pivot.001':'door','Windshield wiper pivot':'wiper'}
class Bit:pass
def load():
    """every mesh of the model as a piece in the car's own frame: name, material, what it hangs on"""
    bpy.ops.import_scene.gltf(filepath=os.environ['RAW']);bpy.context.view_layer.update();out=[];piv={};to=Matrix.Translation((0,0,LIFT))@Matrix.Scale(K,4)
    for o in list(bpy.context.scene.objects):
        if o.name in MOVE:piv[MOVE[o.name]]=to@o.matrix_world.translation
    for o in list(bpy.context.scene.objects):
        if o.type!='MESH' or o.name.startswith('Circle') or o.name.startswith('Plane'):continue
        b=Bit();b.name=o.name;b.move=None;b.inside=False;b.door=False;q=o
        while q:
            if q.name in MOVE and not b.move:b.move=MOVE[q.name]
            if q.name=='Car Interior':b.inside=True
            if 'Door Pivot' in q.name:b.door=True
            q=q.parent
        b.mat=o.name.rsplit('_',2)[-2] if o.name.count('_')>1 else '';b.move=b.move or('doorr' if o.name.startswith('Right Front Door') or o.name.startswith('Door Handle.001_') else None);me=o.data.copy();me.transform(to@o.matrix_world);b.me=me;out.append(b)
    for o in list(bpy.context.scene.objects):bpy.data.objects.remove(o)
    q=piv['door'];piv['doorr']=Vector((-q.x,q.y,q.z));return out,piv
def pieces(me):
    """a mesh taken apart into what hangs together"""
    b=bmesh.new();b.from_mesh(me);bmesh.ops.remove_doubles(b,verts=b.verts,dist=2e-5);b.faces.ensure_lookup_table();seen=set();o=[]
    for f in b.faces:
        if f.index in seen:continue
        st=[f];seen.add(f.index);l=[]
        while st:
            g=st.pop();l.append(g.index)
            for v in g.verts:
                for q in v.link_faces:
                    if q.index not in seen:seen.add(q.index);st.append(q)
        o.append(set(l))
    r=[]
    for l in o:
        c=b.copy();c.faces.ensure_lookup_table();bmesh.ops.delete(c,geom=[f for f in c.faces if f.index not in l],context='FACES');r.append(c)
    b.free();return r
def box(b):
    lo=Vector((9,9,9));hi=-lo
    for v in b.verts:lo=Vector(map(min,lo,v.co));hi=Vector(map(max,hi,v.co))
    return lo,hi
def fine(b,step,y=END+.1):
    """long edges of the front are cut, so that there is something to bend"""
    for _ in range(6):
        e=[e for e in b.edges if e.calc_length()>step and min(v.co.y for v in e.verts)<y]
        if not e:break
        bmesh.ops.subdivide_edges(b,edges=e,cuts=1,use_grid_fill=False);bmesh.ops.triangulate(b,faces=[f for f in b.faces if len(f.verts)>4])
    return b
def piece(node,me,mats,share,w=1.,angle=40):
    """detailed: the mesh as it is; light: the same with a share of its triangles"""
    if isinstance(me,bmesh.types.BMesh):b=me;me=bpy.data.meshes.new('p');b.to_mesh(me);b.free()
    else:
        b=bmesh.new();b.from_mesh(me);bmesh.ops.remove_doubles(b,verts=b.verts,dist=2e-5);b.to_mesh(me);b.free()
    if mats is not None:
        me.materials.clear();me.materials.append(mats)
        for f in me.polygons:f.material_index=0
    me.attributes.active_color=None if not me.color_attributes else me.color_attributes[0]
    hi=link(bpy.data.objects.new(node+'_hi',me));lo=link(bpy.data.objects.new(node+'_lo',me.copy()));lo.data.calc_loop_triangles();n=len(lo.data.loop_triangles)
    for o in(hi,lo):
        active(o);bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
    if share<1 and n>24:
        d=lo.modifiers.new('d','DECIMATE');d.ratio=max(share,12/n);d.use_collapse_triangulate=True;active(lo);bpy.ops.object.modifier_apply(modifier='d')
    p=Part(node,lo,[hi]);p.w=w;p.keep=True;P.append(p);return p
P=[]
def own(node,make,mat,at=(0,0,0),rot=(0,0,0),w=1.,**k):
    k.setdefault('lo_r',0);p=solid(node,make,mat,at,rot,**k);p.w=w;P.append(p);return p
def tube(node,pts,r,mat,seg=5,w=1.):own(node,lambda:tube_bm(pts,r,10),mat,r=0,lo_make=lambda:tube_bm(pts,r,seg),w=w)
def flat(name,me,node_uv=None):
    """a finished thin sheet with a picture of its own, laid over it from corner to corner as the driver sees it"""
    b=bmesh.new();b.from_mesh(me);bmesh.ops.remove_doubles(b,verts=b.verts,dist=2e-5)
    n=Vector((0,0,0))
    for f in b.faces:n+=f.normal*f.calc_area()
    if n.y<0:
        bmesh.ops.reverse_faces(b,faces=b.faces);n=-n
    n.normalize();r=Vector((0,0,1)).cross(n).normalized();u=n.cross(r);l=b.loops.layers.uv.get('UVMap') or b.loops.layers.uv.new('UVMap');a=[v.co.dot(r) for v in b.verts];c=[v.co.dot(u) for v in b.verts]
    for f in b.faces:
        for q in f.loops:q[l].uv=((q.vert.co.dot(r)-min(a))/(max(a)-min(a)),(q.vert.co.dot(u)-min(c))/(max(c)-min(c)))
    m=bpy.data.materials.new(name);m.use_nodes=True;m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.05,.05,.05,1);m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.1
    o=mesh(name,b,m,False);print(f'{name}: {max(a)-min(a):.3f} x {max(c)-min(c):.3f} m, looks at {tuple(round(x,2) for x in n)}');return o

# ---------------------------------------------------------------- paints of the outside
def coat(name,hexc,dirt=1.,broken=0.,seed=0):
    """modern paint: smooth and dark, road dirt from below, thin scratches; broken: cracked to primer and metal along the creases"""
    k=N(name);c=lin(hexc);big=k.noise(2.2,5,.6,seed=seed);mid=k.noise(11,7,.68,seed=seed+1);fine_=k.noise(70,6,.66,seed=seed+2);tiny=k.noise(420,3,.6,seed=seed+3);run=k.noise(20,6,.62,(1,1,.09),seed+4);scr=k.noise(120,2,.5,(.04,1,1),seed+5)
    co=k.n('ShaderNodeTexCoord');xyz=k.n('ShaderNodeSeparateXYZ');k.link(co.outputs['Object'],xyz.inputs[0]);z=xyz.outputs[2];cav=k.cavity(.02)
    base=k.mix(k.step(big,.3,.7),tuple(x*.86 for x in c),tuple(x*1.08 for x in c));low=k.step(z,.78,.18)
    d=k.math('MULTIPLY',k.math('ADD',k.math('MULTIPLY',low,.95),k.math('MULTIPLY',k.step(cav,.1,.7),.5)),k.math('ADD',.30,k.math('MULTIPLY',k.step(mid,.32,.66),.80)),clamp=True);d=k.math('MULTIPLY',d,dirt,clamp=True)
    d=k.math('MAXIMUM',d,k.math('MULTIPLY',k.math('MULTIPLY',k.step(run,.50,.66),k.step(z,1.0,.45)),.45*dirt));s=k.math('MULTIPLY',k.step(scr,.69,.73),.35)
    col=k.mix(s,base,tuple(min(1,x*1.8+.06) for x in c));col=k.mix(d,col,k.mix(k.step(fine_,.35,.65),lin(0x2c2820),lin(0x4d463a)));r=k.math('ADD',.20,k.math('ADD',k.math('MULTIPLY',fine_,.08),k.math('MULTIPLY',d,.55)),clamp=True);metal_=.0;h=k.math('MULTIPLY',tiny,k.math('MULTIPLY',d,.4))
    if broken:
        at=k.n('ShaderNodeAttribute');at.attribute_name='strain';st=at.outputs['Fac'];e=k.edge(.007);w=k.math('ADD',k.math('MULTIPLY',e,.42),k.math('ADD',k.math('MULTIPLY',mid,.40),k.math('MULTIPLY',fine_,.22)))
        w=k.math('MULTIPLY',w,k.math('ADD',.44,k.math('MULTIPLY',k.step(st,.0,.55),.62)));pr=k.step(w,.440,.462);me=k.step(w,.490,.512)
        col=k.mix(pr,col,k.mix(k.step(fine_,.3,.7),lin(0x6d6f6c),lin(0x8c8f8b)));col=k.mix(me,col,k.mix(k.step(tiny,.3,.7),lin(0x8f9293),lin(0xc4c7c6)));r=k.math('ADD',k.math('MULTIPLY',r,k.math('SUBTRACT',1,pr)),k.math('MULTIPLY',pr,.52));metal_=k.math('MULTIPLY',me,.9);h=k.math('SUBTRACT',h,k.math('MULTIPLY',pr,.9))
    return k.done(col,r,metal_,h,.0004)
def trimstuff(name,hexc,rough,seed=0,dirt=1.):
    """grained bumper plastic with dried mud"""
    k=N(name);c=lin(hexc);a=k.noise(26,6,.6,seed=seed);g=k.noise(620,3,.6,seed=seed+1);co=k.n('ShaderNodeTexCoord');xyz=k.n('ShaderNodeSeparateXYZ');k.link(co.outputs['Object'],xyz.inputs[0]);cav=k.cavity(.015);e=k.edge(.003)
    d=k.math('MULTIPLY',k.math('ADD',k.math('MULTIPLY',k.step(xyz.outputs[2],.75,.12),.75),k.math('MULTIPLY',k.step(cav,.1,.7),.35)),k.math('MULTIPLY',k.step(a,.34,.68),dirt),clamp=True)
    col=k.mix(k.math('MULTIPLY',e,.4),c,tuple(x*2+.03 for x in c));col=k.mix(d,col,lin(0x453f34));return k.done(col,k.math('ADD',rough,k.math('MULTIPLY',d,.3),clamp=True),0,g,.0002)

def tidy(bits):
    for m in bpy.data.materials:
        if m.use_nodes and any(n.type=='BSDF_PRINCIPLED' for n in m.node_tree.nodes) and not any(getattr(a,'m',None) is m for a in ALL):Given(m)

GLASS=('Windows','Window Mirror')
def glassy(b):return any(k in b.name for k in GLASS) or 'Glass HeadLight' in b.name or b.name.startswith('Ceiling Light')
def cabin():
    bits,piv=load();tidy(bits);also=[];body=coat('coat',0x24333d,dirt=.3)
    for b in bits:
        if 'Instrument Panel 1' in b.name:also.append(flat('dash',b.me));continue
        if 'Mirror_0' in b.name and 'Window' not in b.name:
            if b.name.startswith('rear view'):also.append(flat('mirror_mid',b.me))
            elif b.door:
                o=flat('mirror_l' if b.me.vertices[0].co.x>0 else 'mirror_r',b.me);also.append(o)
                k=piv['door' if o.name=='mirror_l' else 'doorr'];o.data.transform(Matrix.Translation(-k));o.location=k
            continue
        if glassy(b):continue
        doorcard=b.door and b.mat in('Plastic','colors','Black Metallic','gear shift details')
        if not(b.inside or doorcard):continue
        near=b.move=='steer';node='steer' if near else 'door_in' if b.move=='door' else 'door_r' if b.move=='doorr' else 'in';n=len(b.me.polygons)
        back=any(k in b.name for k in('Rear Seat','Trunk','Back Wheel','Safety'))
        share=.86 if near else {'Plastic':.62 if b.move=='door' else .36 if b.door else .85,'fabric interior':.22,'couro fosco banco':.34,'colors':.36,'black plastic':.40,'Leather':.5,'Black Metallic':.42,'Details':.42,'car body':.12}.get(b.mat,.6)
        if back:share*=.5
        if b.door and b.me.vertices[0].co.y>.35:share*=.45
        w=2.1 if near else 1.45 if any(k in b.name for k in('Panel','Console','Plastic_','Cover')) and not b.door else .6 if back else .9
        piece(node,b.me,body if b.mat=='car body' else None,share,w)
    return piv,also
def tyre():
    """plain rubber with grooves of its own: no maker's name on it"""
    k=N('tyre');co=k.n('ShaderNodeTexCoord');xyz=k.n('ShaderNodeSeparateXYZ');k.link(co.outputs['Object'],xyz.inputs[0]);c=raw(0,0,0);x,y,z=xyz.outputs;y=k.math('SUBTRACT',y,-1.2413);z=k.math('SUBTRACT',z,.3561);rad=k.math('SQRT',k.math('ADD',k.math('MULTIPLY',y,y),k.math('MULTIPLY',z,z)));run=k.step(rad,.332,.342)
    round_=k.step(k.math('SINE',k.math('MULTIPLY',x,2*PI/.041)),.55,.75);cut=k.step(k.math('SINE',k.math('ADD',k.math('MULTIPLY',k.math('ARCTAN2',z,y),76),k.math('MULTIPLY',x,55))),.70,.86);g=k.math('MULTIPLY',k.math('MAXIMUM',round_,k.math('MULTIPLY',cut,.7)),run)
    rib=k.math('MULTIPLY',k.step(k.math('SINE',k.math('MULTIPLY',rad,2*PI/.012)),.2,.8),k.math('SUBTRACT',1,run));mud=k.noise(30,6,.66,seed=9);d=k.math('MULTIPLY',k.step(mud,.45,.68),.6)
    return k.done(k.mix(d,k.mix(g,lin(0x18181a),lin(0x08080a)),lin(0x3a342a)),.82,0,k.math('SUBTRACT',k.math('MULTIPLY',rib,.12),g),.004)
def shell_bits(bits,wreck=False):
    """outside: what the whole car and the wreck share"""
    return [b for b in bits if not b.inside and not glassy(b) and not('Mirror' in b.name and 'Window' not in b.name) and not(b.door and b.mat in('Plastic','colors','Black Metallic','gear shift details'))]
NODE={'trunk':'trunk','door':'door_out','wiper':'wiper'}
def outside():
    bits,piv=load();tidy(bits);body=coat('coat',0x24333d);black=trimstuff('trim',0x17181a,.62);tire=tyre()
    for b in shell_bits(bits):
        if b.move in('RF','LB','RB'):continue
        node='wheel' if b.move=='LF' else NODE.get(b.move,'out');mat=body if b.mat=='car body' else black if b.mat=='black plastic' else tire if b.mat=='Tire' else None
        if b.mat=='rear Light':node='tails' if node=='out' else node
        elif 'HeadLight' in b.name or b.mat in('HeadLights','Light Fog'):node='heads'
        share={'car body':.44,'black plastic':.26,'Black Metallic':.36,'rear Light':.30,'colors':.5}.get(b.mat,.7)
        # the frame of the driver's door and its mirror are looked at from the seat: they keep their shape
        if b.door:share=.56 if b.move=='door' and b.mat=='black plastic' else share*(.6 if b.mat!='car body' else 1 if b.move else .86)
        piece(node,b.me,mat,share,1.6 if node=='wheel' else 1.)
    return piv,panes(bits,piv,False)

# ---------------------------------------------------------------- glass
def crackpic(W=1024,H=1024):
    """top half: the windscreen, broken from below where the bonnet ran into it; bottom half: a side window with dried drops"""
    import numpy as np
    r=random.Random(5);L=np.zeros((H,W),np.float32)
    def line(a,b,w,k):
        (x0,y0),(x1,y1)=a,b;m=w+2;u0,u1=int(max(0,min(x0,x1)-m)),int(min(W,max(x0,x1)+m+1));v0,v1=int(max(H//2,min(y0,y1)-m)),int(min(H,max(y0,y1)+m+1))
        if u1<=u0 or v1<=v0:return
        X,Y=np.meshgrid(np.arange(u0,u1)+.5,np.arange(v0,v1)+.5);dx,dy=x1-x0,y1-y0;t=np.clip(((X-x0)*dx+(Y-y0)*dy)/max(1e-6,dx*dx+dy*dy),0,1);d=np.hypot(X-x0-t*dx,Y-y0-t*dy);L[v0:v1,u0:u1]=np.maximum(L[v0:v1,u0:u1],np.clip(w-d,0,1)*k)
    cx,cy=W*(.5+TX/1.36),H/2+18;rays=[]
    for i in range(21):
        q=PI*(i+r.uniform(-.35,.35))/20;p=(cx,cy);l=[p];reach=(640 if abs(q-PI/2)<1.0 else 460)*r.uniform(.35,1.);st=8
        while math.dist(p,(cx,cy))<reach:
            q+=r.uniform(-.17,.17);p=(p[0]+st*math.cos(q),p[1]+st*math.sin(q));st*=1.13;l.append(p)
        rays.append(l)
        for j,(a,b) in enumerate(zip(l,l[1:])):line(a,b,1.8 if j<7 else 1.25,.95 if j<8 else .7)
    for i in range(1,17):
        for u,v in zip(rays,rays[1:]):
            if len(u)>i and len(v)>i and r.random()<.92-.055*i:line(u[i],v[i],1.3,.7)
    A=np.zeros((H,W,4),np.float32);rs=np.random.RandomState(3);drops=np.zeros((H,W),np.float32)
    for _ in range(1500):
        x,y,q=rs.randint(3,W-3),rs.randint(3,H-3),rs.uniform(.8,2.6);Y,X=np.ogrid[-3:4,-3:4];a=np.clip(q-np.hypot(X,Y),0,1);y0=max(0,y-3);x0=max(0,x-3);s=drops[y0:y+4,x0:x+4];drops[y0:y+4,x0:x+4]=np.maximum(s,a[-s.shape[0]:,-s.shape[1]:]*.22)
    white=np.zeros((H,W),np.float32);Y,X=np.mgrid[0:H,0:W];near=np.clip(1-np.hypot(X-cx,(Y-cy)*1.2)/70,0,1);near[:H//2]=0;white=near*.55
    A[:,:,3]=np.clip(np.maximum(np.maximum(L,drops),np.maximum(white,.055)),0,.97);c=np.maximum(np.maximum(L*.72,drops*1.6),white*.7);A[:,:,0]=A[:,:,1]=np.clip(c+.02,0,1);A[:,:,2]=np.clip(c*1.04+.025,0,1)
    i=bpy.data.images.new('hatch_glass',W,H,alpha=True);i.pixels.foreach_set(A.ravel());i.update();i.pack();return i
def panes(bits,piv,broken):
    m=bpy.data.materials.new('glass');m.use_nodes=True;p=m.node_tree.nodes['Principled BSDF'];p.inputs['Roughness'].default_value=.06;p.inputs['Base Color'].default_value=(.02,.025,.025,1);p.inputs['Alpha'].default_value=.12
    if broken:t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=crackpic();m.node_tree.links.new(t.outputs[0],p.inputs['Base Color']);m.node_tree.links.new(t.outputs[1],p.inputs['Alpha'])
    o={}
    for b in bits:
        if not glassy(b) or b.inside or 'Glass HeadLight' in b.name or b.name.startswith('Ceiling'):continue
        bm=bmesh.new();bm.from_mesh(b.me);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=2e-5);l=bm.loops.layers.uv.get('UVMap') or bm.loops.layers.uv.new('UVMap');lo,hi=box(bm)
        for f in bm.faces:
            front=f.calc_center_median().y<-.05 and abs(f.normal.x)<.6 and not b.door
            for q in f.loops:
                v=q.vert.co;q[l].uv=((v.x+.68)/1.36,.502+.496*clamp((v.z-1.02)/.62)) if front else ((v.y+1.2)/3.2,.49*clamp((v.z-1.0)/.62)) if abs(f.normal.x)>.5 else ((v.x+.7)/1.4,.49*clamp((v.z-1.0)/.62))
        # the pane has two sides: one is enough, or every crack is seen twice
        n=sum((f.normal*f.calc_area() for f in bm.faces),Vector());c=sum((v.co for v in bm.verts),Vector())/len(bm.verts);mid=Vector((0,.2,1.0))
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.normal.dot(f.calc_center_median()-mid)<0],context='FACES');o.setdefault(b.move if b.move in('door','trunk') else '',[]).append(mesh('glass',bm,m))
    r=[]
    for k,l in o.items():
        active(l[0],l)
        if len(l)>1:bpy.ops.object.join()
        q=bpy.context.view_layer.objects.active;q.name=q.data.name='glass'+('_'+k if k else '')
        if k:q.data.transform(Matrix.Translation(-piv[k]));q.location=piv[k]
        r.append(q)
    return r

# ---------------------------------------------------------------- the wreck
def bent(b,hood=False,noise=1.,shift=(0,0,0)):
    """every point where the blow has put it; how hard it was worked is kept for the paint"""
    a=b.verts.layers.float.get('strain') or b.verts.layers.float.new('strain')
    was={v:v.co.copy() for v in b.verts}
    for v in b.verts:v.co=crush(v.co,hood,noise)+Vector(shift)
    for v in b.verts:
        k=0
        for e in v.link_edges:
            o=e.other_vert(v);l=(was[v]-was[o]).length
            if l>1e-5:k=max(k,abs((v.co-o.co).length/l-1))
        sharp=max((1-f.normal.dot(g.normal) for f in v.link_faces for g in v.link_faces),default=0)
        v[a]=clamp(k*.55+sharp*1.4)
    b.normal_update();return b
def wreck():
    bits,piv=load();tidy(bits);r=random.Random(11);body=coat('coat',0x24333d,broken=1);black=trimstuff('trim',0x17181a,.62)
    alu=grimy('alu',0x4c4b48,0x8b8983,.55,.5);dark=grimy('dark',0x0e0e0e,0x24231f,.7,0.);rubber=grimy('rubber',0x0b0b0b,0x1c1b19,.8,0.);cover=plastic('cover',0x15161a,.40,4);core=metal('core',0x8f9396,.45,1.);red=plastic('red',0x8a1a12,.4,2);white=plastic('tank',0xb9b7a2,.35,3);bag=cloth('bag',0xb7b2a6,6);case=plastic('battery',0x1d1f24,.5,7);lead=metal('lead',0x9a9890,.5,.8)
    # the passenger's door stands open: somebody has got out
    tire=tyre()
    for b in bits:
        if b.move=='doorr':b.me.transform(Matrix.Translation(piv['doorr'])@Matrix.Rotation(OPEN,4,'Z')@Matrix.Translation(-piv['doorr']));b.move=None
    for b in shell_bits(bits):
        if b.move in('RF','LB','RB'):continue
        node='wheel' if b.move=='LF' else NODE.get(b.move,'wreck');mat=body if b.mat=='car body' else black if b.mat=='black plastic' else tire if b.mat=='Tire' else b.me.materials[0]
        base={'car body':.40,'black plastic':.22,'Black Metallic':.30,'rear Light':.26,'colors':.4}.get(b.mat,.6)
        if b.door:base=.56 if b.move=='door' and b.mat=='black plastic' else base*(.6 if b.mat!='car body' else 1 if b.move else .84)
        if b.move=='trunk':base*=.72
        zs=[v.co.y for v in b.me.vertices]
        if b.move or min(zs)>END+.1:piece(node,b.me,mat,base,1.4 if node=='wheel' else .9);continue
        for c in pieces(b.me):
            lo,hi=box(c);mid=(lo+hi)/2
            if lo.y>END+.1:piece(node,c,mat,base,.9);continue
            size=hi-lo;small=size.length<.55 and hi.y<-1.55;left=mid.x>.32
            if b.mat in('black plastic','Black Metallic') and small and abs(mid.x)<.42 and .66<mid.z<.96:
                # the grille went to pieces: most of the bars are gone, the rest hang
                if r.random()<.45:c.free();continue
                c=bent(fine(c,.05),noise=.4);lo,hi=box(c);o=(lo+hi)/2;moved(c,-o);moved(c,o+Vector((r.uniform(-.03,.03),r.uniform(-.02,.03),-r.uniform(.0,.09))),(r.uniform(-.5,.5),r.uniform(-.5,.5),r.uniform(-.3,.3)))
                piece(node,c,mat,.55,.8);continue
            if left and ('Fog' in b.mat or 'Fog' in b.name):c.free();continue
            if left and b.mat in('HeadLights','colors') and lo.y<-1.35 and mid.z>.72:
                # the lamp on the side of the blow is out of its place and hangs on its wire
                o=mid;moved(c,-o);moved(c,Vector((.60,-1.60,.66)),(.75,.35,.30));piece(node,c,mat,.8,1.1);continue
            hood=b.mat=='car body' and size.x>1.2 and lo.z>.90 and hi.z<1.22
            c=bent(fine(c,.022 if hood else .030),hood,1. if b.mat=='car body' else .6,(0,.012,.030) if hood else (0,0,0))
            lit=not left and b.mat in('HeadLights',)
            piece('lamp_r' if lit else node,c,mat,min(1,(.30 if hood else .24 if b.mat=='car body' else base*.8)),1.2 if hood else 1.,30)
    n='wreck'
    # what shows in the gaps: the cooler pressed round the trunk, the fan, the engine under its plastic cover, the battery
    def slab(w,h,d,nx,nz):
        b=box_bm(w,d,h)
        for ax,k,l in((0,nx,w),(2,nz,h)):
            for i in range(1,k):no=[0,0,0];no[ax]=1;co=[0,0,0];co[ax]=-l/2+l*i/k;bmesh.ops.bisect_plane(b,geom=b.verts[:]+b.edges[:]+b.faces[:],plane_co=co,plane_no=no,dist=1e-5)
        return b
    def cooler(nx,nz,fins):
        def f():
            b=slab(.64,.40,.024,nx,nz)
            if fins:
                b=join([b,*[moved(box_bm(.63,.030,.0035),(0,0,-.19+.38*i/44)) for i in range(45)]])
            for v in b.verts:v.co=crush(v.co+Vector((.02,-1.79,.66)),noise=.7)
            return b
        return f
    own(n,cooler(26,8,True),core,r=0,lo_make=cooler(16,4,False),w=1.2)
    for z in(.875,.445):
        def tank(z=z):
            b=slab(.66,.045,.05,22,1)
            for v in b.verts:v.co=crush(v.co+Vector((.02,-1.79,z)),noise=.5)+Vector((0,.012,0))
            return b
        own(n,tank,cover,r=0)
    def fan():
        bs=[moved(cyl_bm(.045,.03,16),(0,0,0),(PI/2,0,0))]
        for i in range(7):
            if i in(2,5):continue
            bs.append(moved(box_bm(.05,.006,.115 if i!=3 else .06),(0,0,0)));q=bs[-1];moved(q,(0,0,.095),(0,0,.45));bmesh.ops.transform(q,matrix=Matrix.Rotation(math.tau*i/7,4,'Y'),verts=q.verts)
        return moved(join(bs),(-.24,-1.40,.67),(.18,0,-.35))
    own(n,fan,cover,r=.002)
    own(n,lambda:moved(lathe_bm([(.165,-.02),(.172,-.02),(.172,.03),(.165,.03),(.165,-.02)],36),(-.24,-1.42,.67),(PI/2+.18,0,-.35)),black,r=0,lo_make=lambda:moved(lathe_bm([(.165,-.02),(.172,-.02),(.172,.03),(.165,.03),(.165,-.02)],16),(-.24,-1.42,.67),(PI/2+.18,0,-.35)))
    E=(-.06,-1.09,0)
    own(n,lambda:box_bm(.50,.34,.36),alu,(E[0],E[1],.62),r=.02,dent=.004)
    own(n,lambda:box_bm(.46,.30,.06),alu,(E[0],E[1],.82),r=.014)
    def lid():
        b=box_bm(.47,.29,.055);bev(b,.018,2);return join([b,*[moved(box_bm(.32,.010,.012),(.02,-.10+.045*i,.030)) for i in range(5)],moved(cyl_bm(.026,.03,18),(-.17,.05,.035))])
    own(n,lid,cover,(E[0]+.01,E[1]-.005,.885),(.05,.06,.03),r=.002,w=1.4)
    for x in(-.18,-.06,.06):own(n,lambda:cyl_bm(.019,.05,14),dark,(E[0]+x,E[1]+.165,.86),r=.003,w=1.2)
    B=(.435,-1.045,.735)
    own(n,lambda:box_bm(.235,.170,.170),case,B,(0,.10,.12),r=.006,w=1.4)
    own(n,lambda:box_bm(.240,.175,.022),black,(B[0]+.006,B[1],B[2]+.092),(0,.10,.12),r=.004)
    for s,m in((-1,red),(1,dark)):own(n,lambda:join([box_bm(.040,.034,.020),moved(cyl_bm(.0085,.03,12),(0,0,.006))]),m,(B[0]+s*.075,B[1]-.045,B[2]+.112-s*.007),(0,.10,.3),r=.002,w=1.4)
    own(n,lambda:box_bm(.27,.20,.02),dark,(B[0],B[1],B[2]-.10),r=.003)
    tube(n,[(.36,-1.09,.855),(.30,-1.12,.90),(.20,-1.16,.90),(.12,-1.20,.86),(.10,-1.22,.72)],.007,red);tube(n,[(.51,-1.08,.84),(.56,-1.00,.86),(.58,-.92,.78)],.008,dark)
    own(n,lambda:box_bm(.24,.26,.15),black,(-.44,-1.16,.80),(0,-.06,-.10),r=.018);tube(n,[(-.34,-1.10,.82),(-.28,-1.00,.90),(-.16,-.95,.90)],.034,rubber,8)
    tube(n,[(.16,-1.36,.84),(.10,-1.30,.90),(-.02,-1.27,.88),(-.08,-1.24,.80)],.021,rubber,7);tube(n,[(-.22,-1.55,.52),(-.18,-1.40,.46),(-.05,-1.28,.50)],.021,rubber,7)
    own(n,lambda:lathe_bm([(0,-.075),(.062,-.075),(.072,-.05),(.072,.05),(.04,.075),(.026,.078),(.026,.098),(0,.10)],24),white,(-.50,-.93,.88),r=0,lo_make=lambda:lathe_bm([(0,-.075),(.07,-.07),(.072,.05),(.026,.078),(.026,.098),(0,.10)],10));own(n,lambda:cyl_bm(.029,.022,20),dark,(-.50,-.93,.985),r=.003)
    for s in(1,-1):own(n,lambda:lathe_bm([(0,.02),(.03,.022),(.035,.010),(.085,.010),(.10,-.01),(.115,-.12)],24),dark,(s*.52,-1.16,.90),r=0,lo_make=lambda:lathe_bm([(0,.02),(.035,.012),(.095,.004),(.115,-.12)],12))
    own(n,lambda:box_bm(1.24,.02,.52),dark,(0,-.835,.76),r=.004);own(n,lambda:box_bm(.70,.07,.09),alu,(.02,-1.30,.33),(0,0,.05),r=.01)
    for i in range(6):
        x=r.uniform(-.4,.4);tube(n,[(x,-.85,.95),(x+r.uniform(-.1,.1),-1.0,.93+r.uniform(0,.04)),(x+r.uniform(-.2,.2),-1.15,.93),(x+r.uniform(-.25,.25),-1.28,.80)],.0055,dark,4)
    tube(n,[(.50,-1.30,.86),(.55,-1.45,.80),(.60,-1.52,.72),(.60,-1.55,.68)],.0045,dark,4)
    # glass of the good lamp, shards of the other
    for b in bits:
        if 'Front Light_Glass' in b.name:
            for c in pieces(b.me):
                if box(c)[0].x>0:c.free();continue
                glasslamp.append(mesh('lampglass',bent(fine(c,.05),noise=.3),glassmat()))
    airbag(bag);bark();litter(r)
    return piv,[*panes(bits,piv,True),*joined(glasslamp)]
glasslamp=[]
def glassmat():
    m=bpy.data.materials.get('lampglass')
    if not m:m=bpy.data.materials.new('lampglass');m.use_nodes=True;p=m.node_tree.nodes['Principled BSDF'];p.inputs['Alpha'].default_value=.16;p.inputs['Roughness'].default_value=.05;p.inputs['Base Color'].default_value=(.6,.65,.66,1)
    return m
def joined(l):
    if not l:return []
    active(l[0],l)
    if len(l)>1:bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active;o.name=o.data.name=o.data.materials[0].name;return [o]
def grimy(name,a,b,rough,metal_):
    k=N(name);big=k.noise(12,6,.66);f=k.noise(90,6,.66,seed=2);cav=k.cavity(.02);col=k.mix(k.step(f,.32,.68),lin(a),lin(b));d=k.math('MULTIPLY',k.math('ADD',k.math('MULTIPLY',k.step(cav,.1,.7),.8),k.math('MULTIPLY',k.step(big,.5,.7),.4)),1,clamp=True)
    return k.done(k.mix(d,col,lin(0x14110d)),k.math('ADD',rough,k.math('MULTIPLY',d,.25),clamp=True),k.math('MULTIPLY',metal_,k.math('SUBTRACT',1,d)),f,.0004)
def airbag(mat):
    """blown and empty: hangs from the middle of the wheel in soft folds"""
    ax=Vector((0,.922,.388)).normalized();ax=Vector((0,.388,.922)).cross(Vector((1,0,0))).normalized();ax=ax if ax.y>0 else -ax;down=Vector((0,.12,-1)).normalized()
    def f(nu,nv):
        def g():
            b=bmesh.new();G=[]
            for side in(0,1):
                R=[]
                for j in range(nv+1):
                    v=j/nv;row=[]
                    for i in range(nu+1):
                        u=i/nu*2-1;w=(.075+.165*math.sin(PI*min(1,v*.62+.05))**.8)*(1 if v<.86 else math.sqrt(max(0,1-((v-.86)/.15)**2)));q=u*w
                        thick=(.006+.030*math.sin(PI*v)*(1-u*u)**.6);folds=.020*v*math.sin(u*7.5+1.3+2.2*pn.noise(Vector((u*2,v*3,3))))+.010*pn.noise(Vector((u*4,v*7,8)))
                        p=HUB+ax*(.062+.055*math.sin(PI*min(1,v*1.35))+folds+(thick if side else -thick*.4))+down*(.40*v-.05)+Vector((q+.02*math.sin(v*5),0,.012*pn.noise(Vector((u*3,1,v)))));row.append(b.verts.new(p))
                    R.append(row)
                G.append(R)
                for j in range(nv):
                    for i in range(nu):
                        q=(R[j][i],R[j][i+1],R[j+1][i+1],R[j+1][i]);b.faces.new(q if side else q[::-1])
            A,B=G;ring=lambda R:[*R[0],*[r[-1] for r in R[1:]],*R[-1][-2::-1],*[r[0] for r in R[-2:0:-1]]]
            a,c=ring(A),ring(B)
            for i in range(len(a)):j=(i+1)%len(a);b.faces.new((a[i],a[j],c[j],c[i]))
            bmesh.ops.recalc_face_normals(b,faces=b.faces);return b
        return g
    own('airbag',f(34,30),mat,r=0,lo_make=f(12,12),w=1.3)
def bark():
    """the trunk where the car met it: the bark is off, pale wood, splinters"""
    k=N('wound');g=k.noise(60,7,.7,(1,1,.05));m=k.noise(9,5,.6);wood_=k.done(k.mix(k.step(m,.40,.62),k.mix(k.step(g,.3,.7),lin(0x8d6a42),lin(0xc9a877)),lin(0x5f452b)),.8,0,g,.002)
    k=N('bark');g=k.noise(26,8,.74,(1,1,.22));bark_=k.done(k.mix(k.step(g,.34,.64),lin(0x19150f),lin(0x4b4237)),.95,0,g,.010);r=random.Random(3)
    def patch(nu,nv,R,edge):
        def f():
            b=bmesh.new();v={}
            for j in range(nv+1):
                for i in range(nu+1):
                    a=(i/nu*2-1);t=j/nv;half=(1.15-.55*abs(t-.45)*2)*(1+.35*pn.noise(Vector((t*7,3,edge))));z=.30+.74*t+.07*pn.noise(Vector((a*4,t,9+edge)));q=PI/2+a*half;rr=R+.007*pn.noise(Vector((a*6,t*9,2)))-(.03 if abs(a)>.98 or t in(0,1) else 0);v[i,j]=b.verts.new((TX+rr*math.cos(q),TY+rr*math.sin(q),z))
            for j in range(nv):
                for i in range(nu):b.faces.new((v[i,j],v[i,j+1],v[i+1,j+1],v[i+1,j]))
            bmesh.ops.recalc_face_normals(b,faces=b.faces)
            if sum(f.normal.y for f in b.faces)<0:bmesh.ops.reverse_faces(b,faces=b.faces)
            return b
        return f
    own('scar',patch(30,40,TR+.004,0),wood_,r=0,lo_make=patch(9,9,TR+.004,0),w=1.1)
    for i in range(16):
        q=PI/2+r.choice((-1,1))*r.uniform(.55,1.1);z=r.uniform(.38,1.02);L=r.uniform(.05,.15);w=r.uniform(.010,.030);own('scar',lambda:box_bm(w,.006,L),r.choice((wood_,bark_)),(TX+(TR+.012)*math.cos(q),TY+(TR+.012)*math.sin(q),z),(r.uniform(-.35,.35),r.uniform(-.4,.4),q-PI/2),r=.001)
def litter(r):
    """what the tree dropped: leaves and twigs on the bonnet and the roof, chips of wood"""
    ls=[grimy('leaf1',0x3d2a12,0x7a5a26,.8,0.),grimy('leaf2',0x2b2110,0x5a3c1c,.8,0.)];tw=grimy('twig',0x1a140e,0x40352a,.9,0.)
    top=[p for p in P if p.node=='wreck' and p.hi[0].data.materials[0].name=='coat'];dg=bpy.context.evaluated_depsgraph_get();bpy.context.view_layer.update()
    def under(x,y):
        best=None
        for p in top:
            o=p.hi[0];ok,l,n,_=o.ray_cast(Vector((x,y,3)),Vector((0,0,-1)))
            if ok and n.z>.55 and (best is None or l.z>best[0].z):best=(l,n)
        return best
    for i in range(34):
        x,y=r.uniform(-.6,.6),r.choice((r.uniform(-1.5,-.9),r.uniform(-1.4,-.9),r.uniform(0,1.2)));h=under(x,y)
        if not h:continue
        L=r.uniform(.035,.060);w=L*.36;c=r.uniform(.003,.010)
        def leaf():
            b=bmesh.new();o=[(-L*.5,0,0),(-L*.12,-w,c),(L*.28,-w*.7,c*1.3),(L*.55,0,c*.4),(L*.28,w*.7,c),(-L*.12,w,c*1.2)];v=[b.verts.new(p) for p in o];m=b.verts.new((0,0,0))
            for j in range(6):b.faces.new((v[j],v[(j+1)%6],m))
            return b
        e=h[1].to_track_quat('Z','Y').to_euler();own('wreck',leaf,ls[i%2],h[0]+h[1]*.004,(e.x,e.y,r.uniform(0,6.28)),r=0,w=1.4)
    for x,y,a,L in((-.28,-1.18,.5,.44),(.30,-1.05,-.9,.30),(-.1,.4,1.2,.52)):
        h=under(x,y)
        if h:
            p=h[0]+Vector((0,0,.012));d=Vector((math.cos(a),math.sin(a),0));tube('wreck',[p-d*L/2+Vector((0,0,.015)),p,p+d*L*.3+Vector((0,0,.03)),p+d*L/2+Vector((.03,.02,.02))],.0065,tw,4)
            s=p+d*L*.1;e=Vector((-d.y,d.x,.35)).normalized();tube('wreck',[s,s+e*.10,s+e*.17+d*.03],.0035,tw,4)

# ---------------------------------------------------------------- the end
if __name__=='__main__':
    reset()
    piv,also={'in':cabin,'out':outside,'wreck':wreck}[what]();pv={'steer':HUB,'door_in':piv['door'],'door_out':piv['door'],'door_r':piv['doorr'],'trunk':piv['trunk'],'wiper':piv['wiper'],'wheel':piv['LF']}
    t={}
    for p in P:p.lo.data.calc_loop_triangles();q=t.setdefault(p.node,[0,0]);q[0]+=len(p.lo.data.loop_triangles);p.hi[0].data.calc_loop_triangles();q[1]+=sum(len(h.data.loop_triangles) or len(h.data.polygons) for h in p.hi)
    print('SIZE',what,sum(v[0] for v in t.values()),t,flush=True);print('PIVOT',{k:tuple(round(x,4) for x in (v[0],v[2],-v[1])) for k,v in piv.items()},'HUB',HUB,'TREE',TX,TY,TR)
    name='hatch'+what;views={'in':{'1':((.12,.75,.42),1.5),'2':((-.5,-.3,1.2),1.3)},'out':{'1':((1.4,-1.9,.6),1.2),'2':((-1.3,1.9,.6),1.2)},'wreck':{'1':((1.6,-1.0,.55),1.25),'2':((-1.6,-1.2,.6),1.25),'3':((.9,-.6,1.5),1.5),'4':((1.3,1.7,.6),1.2)}}[what]
    if DR:
        for p in P:
            for h in p.hi:h.hide_render='LO' in os.environ
            p.lo.hide_render='LO' not in os.environ
        f=[h for p in P for h in ([p.lo] if 'LO' in os.environ else p.hi)]+also
        if what=='wreck':
            w=[p for p in P if p.node=='wheel']
            for k in('RF','LB','RB'):
                for p in w:
                    for h in ([p.lo] if 'LO' in os.environ else p.hi):c=h.copy();c.data=h.data.copy();link(c);c.data.transform(Matrix.Translation(piv[k])@(Matrix.Rotation(PI,4,'Z') if k[0]=='R' else Matrix())@Matrix.Translation(-piv['LF']));f.append(c)
            for p in w:
                for h in(p.lo,*p.hi):h.data.transform(Matrix.Translation(piv['LF']+Vector((.02,.075,0)))@Matrix.Rotation(-.30,4,'Z')@Matrix.Rotation(.10,4,'Y')@Matrix.Translation(-piv['LF']))
            tr=mesh('trunk_',lathe_bm([(0,0),(TR+.05,0),(TR,.25),(TR-.012,3.2),(0,3.2)],40),grimy('b',0x19150f,0x4b4237,.95,0.));tr.location=(TX,TY,0);f.append(tr) if False else None
    else:
        far={'out':{'out':3700,'trunk':700,'door_out':500,'wheel':330},'wreck':{'wreck':4300,'trunk':700,'door_out':500,'wheel':330}}.get(what)
        f=build(name,P,2048,cage=.006 if what!='wreck' else .008,ray=.016 if what!='wreck' else .022,shade=.45,pivots=pv,far=far,also=also)
    if shots:
        os.makedirs(shots,exist_ok=True)
        for k,(v,z) in views.items():
            for o in [o for o in bpy.data.objects if o.name in('floor','cam','l')]:bpy.data.objects.remove(o)
            if DR and k not in DR:continue
            picture([o for o in f if not o.name.endswith('_far')],f'{shots}/{name}-{k}.jpg',size=(1200,800),view=v,zoom=z)
