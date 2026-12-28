import numpy as np,gzip,json,os
D='/tmp/mon/mpfb2/src/mpfb/data/'
class MH:
    def __init__(s):
        v=[];vt=[];F=[];FT=[];G=[];s.groups={};cur=None
        for l in open(D+'3dobjs/base.obj'):
            if l.startswith('v '):v.append([float(x) for x in l.split()[1:4]])
            elif l.startswith('vt'):vt.append([float(x) for x in l.split()[1:3]])
            elif l.startswith('g '):cur=l.split()[1]
            elif l.startswith('f '):
                a=[p.split('/') for p in l.split()[1:]];f=[int(p[0])-1 for p in a];t=[int(p[1])-1 for p in a]
                s.groups.setdefault(cur,set()).update(f)
                if cur=='body':
                    if len(f)==3:f.append(f[2]);t.append(t[2])
                    F.append(f);FT.append(t)
        s.base=np.array(v);s.vt=np.array(vt);s.F=np.array(F);s.FT=np.array(FT);s.v=s.base.copy()
        s.nb=s.F.max()+1
    def target(s,name,w=1.):
        p=D+'targets/'+name+'.target.gz'
        for l in gzip.open(p,'rt'):
            a=l.split()
            if len(a)==4 and a[0][0]!='#':s.v[int(a[0])]+=w*np.array([float(x) for x in a[1:]])
        return s
    def world(s):# metres, Z up, facing -Y
        v=s.v*.1;return np.stack([v[:,0],-v[:,2],v[:,1]],1)
    def rig(s):
        V=s.world();r=json.load(open(D+'rigs/standard/rig.game_engine.json'));out={}
        def pt(h):
            st=h['strategy']
            if st=='CUBE':return V[list(s.groups[h['cube_name']])].mean(0)
            if st=='VERTEX':return V[h['vertex_index']]
            return V[h['vertex_indices']].mean(0)
        for k,b in r.items():out[k]=dict(head=pt(b['head']),tail=pt(b['tail']),parent=b['parent'],roll=b['roll'])
        return out
    def weights(s,bones):
        w=json.load(open(D+'rigs/standard/weights.game_engine.json'))['weights'];W=np.zeros((s.nb,len(bones)),np.float32)
        for i,b in enumerate(bones):
            for vi,x in w.get(b,[]):
                if vi<s.nb:W[vi,i]=x
        t=W.sum(1,keepdims=True);t[t==0]=1;return W/t
def tris(F):
    a=F[:,[0,1,2]];b=F[:,[0,2,3]];b=b[b[:,1]!=b[:,2]];return np.concatenate([a,b])
