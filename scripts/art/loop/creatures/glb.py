import numpy as np,json,struct,cv2
def yup(v):v=np.asarray(v,float);return np.stack([v[...,0],v[...,2],-v[...,1]],-1)
def yq(q):q=np.asarray(q,float);return np.stack([q[...,0],q[...,2],-q[...,1],q[...,3]],-1)
class GLB:
    def __init__(s):s.j=dict(asset=dict(version='2.0',generator='100gate monsters'),scene=0,scenes=[dict(nodes=[])],nodes=[],meshes=[],accessors=[],bufferViews=[],materials=[],textures=[],images=[],samplers=[dict(magFilter=9729,minFilter=9987,wrapS=33071,wrapT=33071)],skins=[],animations=[]);s.b=bytearray();s.ext=set()
    def view(s,data,target=None):
        while len(s.b)%4:s.b.append(0)
        v=dict(buffer=0,byteOffset=len(s.b),byteLength=len(data));s.b+=data
        if target:v['target']=target
        s.j['bufferViews'].append(v);return len(s.j['bufferViews'])-1
    def acc(s,a,ty,norm=False,target=None,mm=False):
        a=np.ascontiguousarray(a);ct={'f4':5126,'u4':5125,'u2':5123,'u1':5121,'i2':5122,'i1':5120}[a.dtype.str[1:]];d=dict(bufferView=s.view(a.tobytes(),target),componentType=ct,count=len(a),type=ty)
        if norm:d['normalized']=True
        if mm:d['min']=np.atleast_1d(a.min(0)).astype(float).tolist();d['max']=np.atleast_1d(a.max(0)).astype(float).tolist()
        s.j['accessors'].append(d);return len(s.j['accessors'])-1
    def tex(s,img,q=88,srgb=True):# BGR(A) uint8
        ok,e=cv2.imencode('.webp',img,[cv2.IMWRITE_WEBP_QUALITY,q]);v=s.view(e.tobytes());s.j['images'].append(dict(bufferView=v,mimeType='image/webp'));s.j['textures'].append(dict(sampler=0,extensions=dict(EXT_texture_webp=dict(source=len(s.j['images'])-1))));s.ext.add('EXT_texture_webp');return dict(index=len(s.j['textures'])-1)
    def material(s,name,col,nrm,orm,**k):
        m=dict(name=name,pbrMetallicRoughness=dict(baseColorTexture=col,metallicRoughnessTexture=orm,metallicFactor=0.,roughnessFactor=1.),normalTexture=nrm,occlusionTexture=orm,**k);s.j['materials'].append(m);return len(s.j['materials'])-1
    def mesh(s,name,P,N,U,T,mat,J=None,W=None):
        at=dict(POSITION=s.acc(P.astype(np.float32),'VEC3',target=34962,mm=True),NORMAL=s.acc(N.astype(np.float32),'VEC3',target=34962),TEXCOORD_0=s.acc(U.astype(np.float32),'VEC2',target=34962))
        if J is not None:
            w=np.round(W*255).astype(int);w[np.arange(len(w)),w.argmax(1)]+=255-w.sum(1);J=np.where(w>0,J,0);at['JOINTS_0']=s.acc(J.astype(np.uint8),'VEC4',target=34962);at['WEIGHTS_0']=s.acc(w.astype(np.uint8),'VEC4',norm=True,target=34962)
        i=s.acc(T.reshape(-1).astype(np.uint16 if len(P)<65535 else np.uint32),'SCALAR',target=34963);s.j['meshes'].append(dict(name=name,primitives=[dict(attributes=at,indices=i,material=mat)]));return len(s.j['meshes'])-1
    def node(s,**k):s.j['nodes'].append(k);return len(s.j['nodes'])-1
    def skeleton(s,names,par,joint,scale):
        base=len(s.j['nodes']);id={b:base+i for i,b in enumerate(names)};jj={b:yup(joint[b])*scale for b in names}
        for b in names:p=par.get(b);s.node(name=b,translation=(jj[b]-(jj[p] if p else 0)).tolist())
        for b in names:
            c=[id[k] for k in names if par.get(k)==b]
            if c:s.j['nodes'][id[b]]['children']=c
        ibm=np.tile(np.eye(4),(len(names),1,1))
        for i,b in enumerate(names):ibm[i,3,:3]=-jj[b]       # column major
        s.j['skins'].append(dict(joints=[id[b] for b in names],inverseBindMatrices=s.acc(ibm.reshape(-1,16).astype(np.float32),'MAT4'),skeleton=id[names[0]]));return id,jj
    def anim(s,name,times,rot,pos,ids,extras=None):# rot {bone:(n,4)}, pos {bone:(n,3)}
        t=s.acc(np.asarray(times,np.float32),'SCALAR',mm=True);sm=[];ch=[]
        for b,q in rot.items():
            q=np.asarray(q,float).copy()
            for i in range(1,len(q)):
                if q[i]@q[i-1]<0:q[i]*=-1
            if np.abs(q-q[0]).max()<2e-4:
                if np.abs(np.abs(q[0,3])-1)<1e-5:continue
            sm.append(dict(input=t,output=s.acc(np.round(np.clip(q,-1,1)*32767).astype(np.int16),'VEC4',norm=True),interpolation='LINEAR'));ch.append(dict(sampler=len(sm)-1,target=dict(node=ids[b],path='rotation')))
        for b,p in pos.items():sm.append(dict(input=t,output=s.acc(np.asarray(p,np.float32),'VEC3'),interpolation='LINEAR'));ch.append(dict(sampler=len(sm)-1,target=dict(node=ids[b],path='translation')))
        a=dict(name=name,samplers=sm,channels=ch)
        if extras:a['extras']=extras
        s.j['animations'].append(a)
    def save(s,path):
        for k in[k for k,v in s.j.items() if v==[]]:del s.j[k]
        if s.ext:s.j['extensionsUsed']=sorted(s.ext);s.j['extensionsRequired']=sorted(s.ext)
        while len(s.b)%4:s.b.append(0)
        s.j['buffers']=[dict(byteLength=len(s.b))];h=json.dumps(s.j,separators=(',',':')).encode();h+=b' '*(-len(h)%4)
        with open(path,'wb') as f:f.write(struct.pack('<III',0x46546C67,2,12+8+len(h)+8+len(s.b))+struct.pack('<II',len(h),0x4E4F534A)+h+struct.pack('<II',len(s.b),0x004E4942)+bytes(s.b))
        return 28+len(h)+len(s.b)
def simplify(P,U,N,T,target,err=.02):
    """fewer triangles with the same picture: meshoptimizer, run in node"""
    import subprocess,tempfile,os
    d=tempfile.mkdtemp();P.astype(np.float32).tofile(d+'/p');np.concatenate([N*.5,U*1.],1).astype(np.float32).tofile(d+'/a');T.astype(np.uint32).tofile(d+'/i')
    subprocess.run(['node','/tmp/mon/w/simp.mjs',d,str(target*3),str(err)],check=True);t=np.fromfile(d+'/o',np.uint32).reshape(-1,3);u,i=np.unique(t,return_inverse=True);return u,i.reshape(-1,3)
