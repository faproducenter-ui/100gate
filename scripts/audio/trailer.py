"""The sound of the opening film, 63.4 seconds, mixed from recordings: nothing is made by a program (docs/specs/GATE-100-TRAILER.md, 7).
python scripts/audio/trailer.py <folder with the recordings> [out.mp3]
The moments are those of src/film/intro.ts and src/zone/wake.ts; where the voices speak is written to src/film/voices.json, from which the game shows the captions.
Sources: Sonniss GDC Game Audio Bundle 2016-2019 (Borg Sound, SoundBits, 3maze, Pole Position, Hzandbits, Detunized, SoundHolder, Charlie Atanasyan, Tovusound, Eiravaein, ShapingWaves, Fienup, MatiasMacSD, Alexander Kopeikin),
CC0 recordings of OpenGameArt already in assets/iso/trailer-audio, and the draft voices of lines.py."""
import glob,json,os,re,subprocess,sys
import numpy as np
SRC,OUT=sys.argv[1],(sys.argv[2:]+['public/assets/loop/audio/film-1.mp3'])[0]
R,END=44100,63.4;C=float(np.frombuffer(open('public/assets/iso/film/crash-2.bin','rb').read(8),'<f4')[1])
HERE={'cc0':'public/assets/iso/trailer-audio/','voice':'public/assets/loop/audio/voice/'}
mix=np.zeros((int(R*(END+1)),2),np.float32);seen={}
def load(f,a,n,flt):
    k=(f,a,n,flt)
    if k in seen:return seen[k]
    p=[HERE[f.split(':')[0]]+f.split(':')[1]+'.mp3'] if ':' in f else [x for x in glob.glob(SRC+'/**/*.wav',recursive=True) if f.lower() in os.path.basename(x).lower()]
    assert p,f
    d=subprocess.run(['ffmpeg','-v','quiet','-ss',str(a),'-t',str(n),'-i',p[0],'-af','aresample=%d%s'%(R,','+flt if flt else ''),'-ac','2','-f','f32le','-'],capture_output=True).stdout
    w=np.frombuffer(d,'<f4').reshape(-1,2).copy();assert len(w)>R*.02,(f,len(w));seen[k]=w/max(1e-6,np.abs(w).max());return seen[k]
def at(t,f,a,n,db,flt='',i=.01,o=.06,pan=0.,until=None,env=None):
    """at t: the piece [a,a+n] of f, its peak at db; repeated with soft joints up to `until`; env: (time, gain) points of the film's own clock"""
    w=load(f,a,n,flt)
    if until:
        N=int((until-t)*R);x=min(len(w)//3,int(R*.35));u=np.linspace(0,1,x)[:,None];L=w.copy()
        while len(L)<N:L=np.concatenate([L[:-x],L[-x:]*np.sqrt(1-u)+w[:x]*np.sqrt(u),w[x:]])
        w=L[:N]
    m=len(w);g=np.ones(m,np.float32)*10**(db/20);a0,b0=max(1,int(i*R)),max(1,int(o*R));g[:a0]*=np.linspace(0,1,min(a0,m))[:m];g[-b0:]*=np.linspace(1,0,b0)[-m:]
    if env:g*=np.interp(t+np.arange(m)/R,[p[0] for p in env],[p[1] for p in env])
    s=int(t*R);e=min(len(mix),s+m);mix[s:e]+=(w*g[:,None]*np.array([min(1,1-pan),min(1,1+pan)],np.float32))[:e-s]
low=lambda k:f'asetrate={R}*{k},aresample={R}'
# --- 1-2: the road from above, then at the roadside
at(0,'cc0:rain',0,30,-15,'',1.2,.10,until=8)
at(0,'cc0:rain',9,20,-20,'highpass=f=1800',.1,.1,until=8,env=[(0,.2),(4.5,.4),(5.4,.8),(5.93,1.8),(6.3,1.1),(8,.3)])          # water off the wheels
at(.4,'Car_Driving_Short_INT',9.4,11,-27,'lowpass=f=420',1.5,.1,until=4.5)
P=5.93;at(P-3.5,'Outside Passby',6.65-3.5*.86,6.2,-7,low(.86)+',lowpass=f=5200',1.2,1.2)
# --- 3: behind the wheel. The third time the eyes shut the world goes under water
AWAKE=[(8,1),(19.0,1),(19.5,.35),(19.75,.95),(20.0,.3),(20.3,.8),(20.75,0),(21,0)];UNDER=[(8,0),(19,0),(19.5,.8),(19.75,.1),(20.0,.85),(20.3,.25),(20.7,1),(21.3,.9),(22,.45),(C,.45)]
for flt,env in (('',AWAKE),('lowpass=f=260,lowpass=f=260',UNDER)):
    top=0 if env is AWAKE else -5;stop=21.0 if env is AWAKE else 22.2
    at(8,'Rain INT_Car C4',7.2,13,-17+top,flt,.03,.3,until=stop,env=env)
    at(8,'Car_Driving_Short_INT',9.4,11,-19+top,(flt+',' if flt else '')+'lowpass=f=1500',.05,.5,until=stop,env=env)
at(8,'cc0:rain',3,20,-31,'highpass=f=1500',.05,.3,until=20.7,env=AWAKE)
# the wipers: one stroke for every half swing of the arms in the picture
swing=np.pi/3.4
for k in range(int(8/swing)+1,int((C-.05)/swing)+1):
    t=k*swing-.17;q=[2.94,5.40,1.70,7.86][k%4];d=t>21
    at(t,'cadillac_1960_wipers',q,.40,-23 if not d else -17,'' if not d else 'lowpass=f=2400',.03,.15,pan=.25*(-1)**k,env=AWAKE if not d else None)
# the recorder on the seat, and its voice; then his own
at(8.18,'TM_CASSETTE TONE_Buttons',34.93,.16,-14,'',.002,.05,pan=.3)
at(8.25,'TM_CASSETTE TONE_Motor only',2,17,-35,'highpass=f=300',.05,.4,pan=.3,until=20.7,env=AWAKE)
TAPE='highpass=f=330,lowpass=f=3100,vibrato=f=4.2:d=.05,acompressor=threshold=-24dB:ratio=5:makeup=4'
say=[]
def voice(t,i,db,flt='',pan=0.,env=None,cap=True,i0=.01,trim=0):
    w=load('voice:'+i,trim,20,flt);at(t,'voice:'+i,trim,20,db,flt,i0,.05,pan,env=env);say.append([i,round(t,2),round(t+len(w)/R,2)])
voice(8.45,'v_tr_01_tape',-7,TAPE,.22)
at(13.75,'Leather_Creak_11',1.9,1.1,-24,'',.05,.3,pan=-.2);at(15.2,'Leather_Creak_11',3.1,.9,-26,'',.05,.3,pan=-.2)
voice(14.42,'v_tr_03_age',-5,'atempo=1.10,lowpass=f=7500',-.08,env=[(8,1),(19.2,1),(20.3,.45),(21,.3)])
# he breathes as those breathe who are almost gone
at(16.3,'Meridian_ASMR',8.6,3.2,-24,'highpass=f=120',.3,.6);at(19.1,'Meridian_ASMR',34.5,3.4,-15,'highpass=f=100',.35,.9)
# --- 5: the dream: no engine, no rain; the wipers and the heart
for k,t in enumerate(np.arange(20.9,C-.1,.98)):at(float(t),'cc0:heart',0,.9,-9+min(5,k*.8),'lowpass=f=700',.01,.12)
voice(22.35,'v_tr_04_radio',-8,'highpass=f=480,lowpass=f=2500,acompressor=threshold=-24dB:ratio=6:makeup=4,aecho=.8:.5:70:.25',.1)
at(21.9,'OldRadioTuningStaticNoise',11.1,1.1,-27,'highpass=f=400',.2,.3,pan=.1);at(26.35,'OldRadioTuningStaticNoise',12.75,1.2,-28,'highpass=f=400',.1,.6,pan=.1)
for t,a in ((24.95,1.9),(26.4,3.0),(27.2,2.2)):at(t,'UCnS_LeatherGlove',a-1.3,.8,-21,'',.03,.2)
# --- 6: the blow
at(C-.62,'skidding_wet_tires',17.6,.66,-10,'',.12,.02)
at(C,'cc0:crash',0,2.6,-1.5,'',.001,.4);at(C,'peugeot_106_dropped_5m',0,1.4,-3.5,'',.001,.5);at(C+.12,'peugeot_106_dropped_5m',1.1,1.8,-8,'highpass=f=1500',.01,.6)
cut=int((C+1.18)*R);n=int(.10*R);mix[cut:cut+n]*=np.linspace(1,.0,n)[:,None];mix[cut+n:]*=0
# --- 7: dark; the horn does not stop, and somebody opens a shift
UP=35.28;HORN=dict(until=UP,o=.012)
at(29.15,'Pantera_BMW_t6_onbrd_horn',3.55,.60,-12,'lowpass=f=700',.25,env=[(29,.5),(31,1),(33.6,.9),(34.2,.2)],**HORN);at(29.6,'Pantera_BMW_t6_onbrd_horn',3.55,.60,-12.5,'lowpass=f=5200',1.0,env=[(29.6,0),(31.2,.10),(33.6,.35),(34.4,.9),(36,1)],**HORN)
voice(29.55,'v_pa_01',-6.5,'atempo=1.10,highpass=f=420,lowpass=f=2700,aecho=.7:.6:140|330|610:.42|.28|.16')
cut=int(UP*R);mix[cut:]=0;mix[cut-int(.02*R):cut]*=np.linspace(1,0,int(.02*R))[:,None]
# --- 8: a whole second of nothing, then the morning
at(36.3,'Steam release hot',1.5,18,-24,'highpass=f=1700,lowpass=f=7500',1.8,2.0,until=51,env=[(36,1),(43,.75),(44.4,.95),(47,.35),(51,.15)])
for t in (36.7,38.15,39.0,40.35,41.2,42.6,44.0,45.2):at(t,'BloodDrips',10.42,.35,-25-3*(int(t*7)%3),'highpass=f=300',.003,.1,pan=.25)
at(37.9,'heavy sheet metal low groan',.4,3.2,-29,'',.5,1.4,pan=.1);at(42.2,'Metal_Door_Squeak_Creak',2.9,1.2,-30,low(.8),.2,.5,pan=.1)
voice(37.05,'v_tr_07_wake',-6,'lowpass=f=8000')
# --- 9: the door is stuck, the second push opens it
at(40.95,'Latchlocker_steel',.40,.35,-15,'',.003,.1,pan=-.3);at(41.42,'UCnS_BlockedDoor',.58,.95,-11,'',.01,.2,pan=-.3);at(41.45,'cc0:doorclose',0,.3,-17,'lowpass=f=900',.002,.15,pan=-.3)
at(42.55,'Leather_Creak_11',2.0,.7,-25,'',.05,.2);at(43.02,'UCnS_BlockedDoor',4.52,.85,-7,'',.01,.2,pan=-.3);at(43.55,'cc0:dooropen',.08,.9,-11,low(.85),.003,.4,pan=-.3)
W=[(43,.12),(44.2,.7),(46,.8),(51,.8),(55.4,1),(56.3,1.7),(57.4,1),(61,.8),(63.4,0)]
at(36,'Breeze,Treeline',1,18,-27,'lowpass=f=5000',2,1.5,until=END,env=[(36,.10)]+W);at(44.6,'Urban-Crows',2.2,3.6,-31,'highpass=f=400',.2,.8,pan=-.5);at(57.6,'Urban-Crows',18.6,2.2,-33,'highpass=f=400',.2,.6,pan=.5)
STEPS=[.34,1.62,2.30,2.98,3.28,4.64,6.98,8.60,10.30,12.30]
def foot(t,k,db=-15,pan=0.):at(t,'Footsteps_Grass_Sneaker',STEPS[k%10]-.02,.30,db,low(.90+.03*(k%3))+',lowpass=f=6500',.004,.10,pan=pan+.08*(-1)**k)
for k,t in enumerate((44.15,44.75,45.35)):foot(t,k)
# --- 10: the trunk, the pack
at(46.12,'Latchlocker_steel',.40,.35,-12,low(.85),.003,.1);at(46.36,'UCnS_BlockedDoor',2.68,1.1,-16,low(1.1),.05,.3);at(47.33,'cc0:doorclose',0,.3,-20,'lowpass=f=700',.002,.15)
at(48.35,'Leather_Creak_11',2.3,.9,-21,'',.05,.2);at(48.6,'Umbrella 2_Compact',.0,.7,-20,low(.8),.03,.2);at(49.55,'Umbrella 2_Compact',.2,1.4,-13,low(.85),.03,.4);at(50.35,'cc0:doorclose',0,.3,-22,'lowpass=f=420',.002,.2)
# --- 11: the wet seat, the prints, the one under the lamp
for k,t in enumerate((51.35,53.71,54.29,54.86)):foot(t,k+3)
at(51.7,'BloodDrips',4.60,.3,-22,'highpass=f=300',.003,.1);at(52.75,'BloodDrips',13.74,.3,-24,'highpass=f=300',.003,.1)
voice(52.95,'v_tr_06_steps',-6,'lowpass=f=8000');at(55.1,'Meridian_ASMR',8.6,2.6,-24,'highpass=f=120',.3,.8)
# --- 12: he goes after them. When he has stopped, one more step
for n in range(100,108):foot(n/1.75,n,-14)
at(60.4,'TM_CASSETTE TONE_Buttons',34.93,.16,-20,'highpass=f=900',.002,.05)
foot(62.55,1,-13,-.55)
# --- together
m=mix[:int(END*R)];k=np.tanh(m*1.15)/np.tanh(1.15);k=np.clip(k,-.98,.98).astype('<f4')
def measure(gain):
    r=subprocess.run(['ffmpeg','-hide_banner','-f','f32le','-ar',str(R),'-ac','2','-i','-','-af',f'volume={gain}dB,alimiter=limit=.84:level=0,ebur128=framelog=quiet','-f','null','-'],input=k.tobytes(),capture_output=True).stderr.decode('utf-8','replace');return float(re.findall(r'I:\s+(-?[\d.]+) LUFS',r)[-1])
g=0.
for _ in range(4):g+=-19-measure(g)
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(R),'-ac','2','-i','-','-af',f'volume={g}dB,alimiter=limit=.84:level=0','-b:a','128k',OUT],input=k.tobytes(),check=True)
json.dump({'crash':round(C,3),'say':sorted(say,key=lambda s:s[1])},open('src/film/voices.json','w',newline='\n'),separators=(',',':'))
print('gain %.1f dB, %.2f LUFS'%(g,measure(g)),os.path.getsize(OUT)//1024,'KB');print(say)
