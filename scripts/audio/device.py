"""The instrument, the cross and what bad places do to him, cut from recordings (docs/specs/GATE-100-HANDS-UI.md, 9): one file and the span of every take in it.
python scripts/audio/device.py <folder with the recordings> -> public/assets/loop/audio/device-1.mp3, src/loop/device.json
Sources: Sonniss GDC Game Audio Bundle 2016-2019, royalty free (CFry, Fox Audio Post-Production, Eiravaein Sound, Airborne Sound, Gamemaster Audio, UberDuo, MatiasMacSD)."""
import array,glob,json,os,subprocess,sys,tempfile
SRC,OUT,R=sys.argv[1],'',44100
low=lambda k:f'asetrate={R}*{k},aresample={R}'
C={
 'tick1':[[('Crackles And Pops',t,.05,'highpass=f=700',-6,0)] for t in(1.01,1.77,3.37,6.73)],
 'pump':[[('insulinpump',2.04,.24,'lowpass=f=1800',-16,0)],[('insulinpump',3.50,.24,'lowpass=f=1800',-16,0)]],
 'alarm':[[('Beep_Buzz',0,.56,'lowpass=f=5200',-10,0)]],
 'field':[[('EMF_Nose',5.0,7.6,'highpass=f=90',-12,0)]],
 'cough':[[('voice_female_a_cough',0,.62,low(.74),-7,0)],[('voice_female_a_cough',.90,.46,low(.70),-8,0)]],
 'tremble':[[('Wood_Creak_Basket',3.0,1.0,'highpass=f=160',-12,0)],[('Wood_Creak_Basket',5.45,1.15,'highpass=f=160',-12,0)]],
 'embers':[[('FireCrackling',2.0,12.6,'highpass=f=500',-14,0)]],
 'rays':[[('OldRadio',7.95,1.75,'',-12,0)]],
 'away':[[('OldRadio',11.02,1.2,low(.62),-8,0),('Wood_Creak_Basket',1.05,.75,low(.7),-12,.02)]],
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
mp3(out,'public/assets/loop/audio/device-1.mp3','96k')
json.dump(at,open('src/loop/device.json','w',newline='\n'),separators=(',',':'))
print(round(len(out)/R,1),'s',os.path.getsize('public/assets/loop/audio/device-1.mp3')//1024,'KB')
