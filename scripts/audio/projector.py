"""The slide projector of the story: the running machine, a slide that changes, the machine going out. Cut from recordings of a real antique projector and
of a film camera's lever (Sonniss GDC: SoundBits "Antiques", SoundHolder "Cameras", kept in the private archive).
   python scripts/audio/projector.py <folder with the recordings>  -> public/assets/loop/start/projector.mp3, spans printed for src/loop/start.ts"""
import array,glob,json,subprocess,sys
R=44100;D=sys.argv[1]
def pcm(p,s,d,af=(),peak=.8,fi=.003,fo=.05):
    f=glob.glob(f'{D}/{p}')[0];b=subprocess.run(['ffmpeg','-v','error','-i',f,'-af',','.join([f'aresample={R}',f'atrim={s}:{s+d}','asetpts=N/SR/TB','highpass=f=45',*af]),'-ac','1','-ar',str(R),'-f','s16le','-'],capture_output=True,check=True).stdout
    a=[x/32768 for x in array.array('h',b)];m=max(map(abs,a)) or 1;a=[x*peak/m for x in a];i,o=int(fi*R),int(fo*R)
    for k in range(i):a[k]*=k/i
    for k in range(o):a[-1-k]*=k/o
    return a
# the machine: 9 s that go round without a seam, the shutter's rattle taken down so that the fan and the lamp are left
x=pcm('Projector*',5,10,('lowpass=f=1500','lowpass=f=2600'),.42,.001,.001);n=R;fan=x[n:len(x)-n]+[x[len(x)-n+k]*(1-k/n)**.5+x[k]*(k/n)**.5 for k in range(n)]
def mix(*t):
    r=[0.]*max(int(o*R)+len(a) for o,_,a in t)
    for o,g,a in t:
        for k,v in enumerate(a):r[int(o*R)+k]+=v*g
    m=max(map(abs,r));return [v*.85/m for v in r]
lever=lambda s,d:pcm('camera halina*',s,d,(f'asetrate={int(R*.8)}',f'aresample={R}','lowpass=f=5200'),.9,.002,.05)
knock=pcm('Switch_Electrical*',0,.35,(f'asetrate={int(R*.72)}',f'aresample={R}','lowpass=f=2400'),.9,.002,.2)
C={'fan':[fan],'slide':[mix((0,.8,lever(4.55,.55)),(.30,1,knock)),mix((0,.8,lever(7.05,.5)),(.27,1,knock))],'on':[pcm('Projector*',.85,1.6,('lowpass=f=5000',),.8,.004,.7)],'off':[pcm('Projector*',18.55,1.9,('lowpass=f=4000',),.7,.02,.6)]}
out=[0.]*int(R*.05);at={}
for k,t in C.items():
    at[k]=[]
    for a in t:at[k].append([round(len(out)/R,4),round(len(a)/R,4)]);out+=a+[0.]*int(R*.06)
b=array.array('h',[int(max(-1,min(1,x))*32767) for x in out]).tobytes()
subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(R),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','72k','public/assets/loop/start/projector.mp3'],input=b,check=True);print(json.dumps(at))
