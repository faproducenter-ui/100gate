"""The keys of the recorder in the menu: cut from recordings of a real cassette deck and of handled tapes (Sonniss GDC, kept in the private archive).
   python scripts/audio/vcr.py <folder with the recordings>  -> public/assets/loop/ui/vcr.mp3, spans printed for src/loop/vcr.ts"""
import array,glob,json,subprocess,sys
R=44100;D=sys.argv[1]
def pcm(p,s,d,rate=1,lp=0,fo=.05):
    f=glob.glob(f'{D}/{p}')[0];af=[f'asetrate={int(R*rate)},aresample={R}'] if rate!=1 else []
    if lp:af.append(f'lowpass=f={lp}')
    b=subprocess.run(['ffmpeg','-v','error','-i',f,'-af',','.join([f'aresample={R}',f'atrim={s}:{s+d}','asetpts=N/SR/TB']+af+['highpass=f=60']),'-ac','1','-ar',str(R),'-f','s16le','-'],capture_output=True,check=True).stdout
    a=[x/32768 for x in array.array('h',b)];m=max(map(abs,a)) or 1;i=next(k for k,x in enumerate(a) if abs(x)>.12*m);a=a[max(0,i-160):];n=min(len(a)-1,int(fo*R))
    for k in range(120):a[k]*=k/120
    for k in range(n):a[-1-k]*=k/n
    return [x*.85/m for x in a]
C={'stop':[pcm('*Buttons*',34.90,1.0,fo=.35)],
   'play':[pcm('*Buttons*',.24,1.5,fo=.9)],
   'step':[pcm('tape.wav',1.90,.14),pcm('tape.wav',1.62,.13),pcm('tape.wav',2.22,.12)],
   'pick':[pcm('servo.wav',.405,.17,fo=.06),pcm('servo.wav',.09,.10,fo=.03)]}
out=[0.]*int(R*.05);at={}
for n,t in C.items():
    at[n]=[]
    for a in t:at[n].append([round(len(out)/R,4),round(len(a)/R,4)]);out+=a+[0.]*int(R*.06)
raw=array.array('h',(int(max(-1,min(1,x))*32767) for x in out)).tobytes()
subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(R),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','96k','public/assets/loop/ui/vcr.mp3'],input=raw,check=True)
print(json.dumps(at))
