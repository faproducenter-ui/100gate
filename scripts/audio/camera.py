"""The camera in his hand, cut from recordings (docs/specs/GATE-100-CAMERA.md, 7): one file and the span of every take in it.
python scripts/audio/camera.py <folder with the recordings> [project] -> public/assets/loop/audio/camera-1.mp3, src/loop/camera.json
Sources: 202 More Sound Effects, OpenGameArt, CC0: camera, cloth and plastic recorded at home, a bearing that spins."""
import array,glob,json,os,subprocess,sys,tempfile
SRC,ROOT,R=sys.argv[1],sys.argv[2] if len(sys.argv)>2 else '.',44100
low=lambda k:f'asetrate={R}*{k},aresample={R}'
C={
 # the sleeve, and the body of the camera settles in the fingers
 'lift':[[('Cloth_05',0,.40,low(.9),-13,0),('Plastic_08',0,.20,'lowpass=f=3400',-19,.40)],[('Cloth_04',.02,.50,'',-13,0),('Plastic_08',0,.20,'lowpass=f=2900',-20,.42)],[('Cloth_07',0,.55,'',-13,0),('Plastic_11',0,.12,'lowpass=f=3200',-20,.41)]],
 'lower':[[('Cloth_04',.02,.50,low(.86),-14,0)],[('Cloth_07',.02,.60,low(.86),-14,0)],[('Cloth_05',0,.38,low(.8),-14,0)]],
 'shot':[[('Camera_01',0,.48,'',-7,0)],[('Camera_02',0,.37,'',-7,0),('Camera_01',.24,.24,'',-14,.16)]],
 'empty':[[('Plastic_08',0,.12,'highpass=f=500',-14,0)]],
 'focus':[[('Camera_03',.10,.55,'',-20,0)],[('Camera_03',1.20,.55,'',-20,0)]],
}
# beds without a seam
BEDS={'motor':('Fidget_Spinner2',3.0,9.0,'highpass=f=1500,lowpass=f=9000',-24),'rustle':('Plastic_15',.25,2.5,'highpass=f=700,lowpass=f=6500',-16)}
def pcm(f,a,n,flt):
    src=[p for p in glob.glob(SRC+'/*.wav') if os.path.basename(p)==f+'.wav'];assert len(src)==1,(f,src)
    w=array.array('h');w.frombytes(subprocess.run(['ffmpeg','-v','error','-ss',str(a),'-t',str(n),'-i',src[0],'-ac','1','-ar',str(R),*(['-af',f'aresample={R},'+flt] if flt else []),'-f','s16le','-'],capture_output=True,check=True).stdout);return w
def level(w,peak):return 10**(peak/20)*32767/max(1,max(abs(x) for x in w))
def cut(f,a,n,flt,peak):
    w=pcm(f,a,n,flt);g=level(w,peak);m=len(w);i0,i1=int(R*.003),int(m*.18);return [x*g*min(1,i/i0,(m-i)/i1) for i,x in enumerate(w)]
def bed(f,a,n,flt,peak):
    x=int(R*.4);w=pcm(f,a,n+.4,flt);g=level(w,peak);L=len(w)-x;s=[w[i]*g if i>=x else g*(w[i]*(i/x)**.5+w[L+i]*(1-i/x)**.5) for i in range(L)];e=int(R*.05);return s[-e:]+s+s[:e]
out,at=array.array('h'),{}
def add(name,mix):
    p=array.array('h',(int(max(-32000,min(32000,x))) for x in mix));at.setdefault(name,[]).append([round(len(out)/R,4),round(len(p)/R,4)]);out.extend(p);out.extend([0]*int(R*.06))
for name,takes in C.items():
    for layers in takes:
        mix=[]
        for f,a,n,flt,peak,when in layers:
            w=cut(f,a,n,flt,peak);o=int(when*R);mix+=[0.]*(o+len(w)-len(mix))
            for i,x in enumerate(w):mix[o+i]+=x
        add(name,mix)
for name,b in BEDS.items():add(name,bed(*b))
mp3=ROOT+'/public/assets/loop/audio/camera-1.mp3'
with tempfile.NamedTemporaryFile(suffix='.raw',delete=False) as t:t.write(out.tobytes())
subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(R),'-ac','1','-i',t.name,'-b:a','96k',mp3],check=True);os.remove(t.name)
json.dump(at,open(ROOT+'/src/loop/camera.json','w',newline='\n'),separators=(',',':'))
print(round(len(out)/R,1),'s',os.path.getsize(mp3)//1024,'KB')
