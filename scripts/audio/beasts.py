"""The voices and bodies of the ghost and the thin one, cut from recordings (docs/specs/GATE-100-MONSTERS.md): one file and the span of every take in it.
python scripts/audio/beasts.py <folder with the recordings> [folder for the three laughs] -> public/assets/loop/audio/beasts-1.mp3, src/loop/beasts.json
Sources: Sonniss GDC Game Audio Bundle 2016-2019, royalty free (Eiravaein Works, Airborne Sound, InspectorJ, Glitchedtones, Articulated Sounds, Lukas Tvrdon, Joshua Reinhardt, Red Libraries, Matt Script, Sergey Eybog)."""
import array,glob,json,os,subprocess,sys,tempfile
SRC,OUT,R=sys.argv[1],sys.argv[2] if len(sys.argv)>2 else '',44100
low=lambda k:f'asetrate={R}*{k},aresample={R}'
hall='aecho=0.85:0.75:61|127|211:0.30|0.20|0.12'
IN=('Yeti breathe',.15,.55,'highpass=f=400,'+low(1.25),-15)
# name: [takes]; a take is a list of (file, from, length, filters, peak dB, where it begins in the take)
C={
 # the first fit from 0 to 1.4 s, a breath, the second from 1.9 to 3.9: so the body shakes (clip `laugh`, from its first second)
 'laugh':[
  [('female_70s',0,1.15,low(.80)+','+hall,-7,0),(*IN,1.38),('female_70s',1.15,1.55,low(.76)+','+hall,-6,1.9)],
  [('Late Twenties',.12,1.10,low(.80)+','+hall,-7,0),(*IN,1.38),('Late Twenties',1.12,1.62,low(.77)+','+hall,-6,1.9)],
  [('BB_Laugh',0,1.4,low(.98)+','+hall,-8,0),(*IN,1.38),('BB_Laugh',0,1.45,low(.76)+','+hall,-7,1.9)]],
 'shriek':[[('BlackBoss',.03,2.0,'highpass=f=120',-4,0),('Mouth Covered',4.45,1.3,low(.72),-9,.05)],[('Mouth Covered',1.65,1.25,low(.70),-4,0),('BlackBoss',.1,1.8,low(.85),-10,.1)]],
 'wheeze':[[('Yeti breathe',3.4,3.0,'highpass=f=140',-9,0)],[('Zombie Subject B Hiss',.05,1.5,low(.72),-10,0)]],
 'bones':[[('bodyfall_Concrete',.05,.8,'',-5,0),('bones_break',0,.85,'',-9,.04)],[('bodyfall_Wood',0,.8,'',-5,0),('bones_break',.1,.75,low(.85),-9,.09)]],
 'cloth':[[('Umbrella 2',t,.75,'highpass=f=250,lowpass=f=5200',-13,0)] for t in(.05,.85,1.55)],
 'tick':[[('TM_CASSETTE',34.93,.24,'',-9,0)]],
 'bare':[[('Bare_Feet',t,.30,low(.82),-9,0)] for t in(.03,.68,1.28,1.88,2.53,3.08,3.68,4.28)],
}
def cut(f,a,n,flt,peak):
    src=[p for p in glob.glob(SRC+'/*.wav') if f in os.path.basename(p)];assert len(src)==1,(f,src)
    w=array.array('h');w.frombytes(subprocess.run(['ffmpeg','-v','error','-ss',str(a),'-t',str(n),'-i',src[0],'-ac','1','-ar',str(R),*(['-af',f'aresample={R},'+flt] if flt else []),'-f','s16le','-'],capture_output=True,check=True).stdout)
    g=10**(peak/20)*32767/max(1,max(abs(x) for x in w));m=len(w);i0,i1=int(R*.004),int(m*.18)
    return [x*g*min(1,i/i0,(m-i)/i1) for i,x in enumerate(w)]
out,at=array.array('h'),{}
def mp3(pcm,path,rate):
    with tempfile.NamedTemporaryFile(suffix='.raw',delete=False) as t:t.write(pcm.tobytes())
    subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(R),'-ac','1','-i',t.name,'-b:a',rate,path],check=True);os.remove(t.name)
for name,takes in C.items():
    at[name]=[]
    for k,layers in enumerate(takes):
        mix=[]
        for f,a,n,flt,peak,when in layers:
            w=cut(f,a,n,flt,peak);o=int(when*R);mix+=[0.]*(o+len(w)-len(mix))
            for i,x in enumerate(w):mix[o+i]+=x
        p=array.array('h',(int(max(-32000,min(32000,x))) for x in mix));at[name].append([round(len(out)/R,4),round(len(p)/R,4)]);out.extend(p);out.extend([0]*int(R*.06))
        if OUT and name=='laugh':mp3(p,f'{OUT}/smeh-{k+1}.mp3','128k')
mp3(out,'public/assets/loop/audio/beasts-1.mp3','96k')
json.dump(at,open('src/loop/beasts.json','w',newline='\n'),separators=(',',':'))
print(round(len(out)/R,1),'s',os.path.getsize('public/assets/loop/audio/beasts-1.mp3')//1024,'KB',at['laugh'])
