"""One file with every short recording of the game: public/assets/zone/audio/bank-1.mp3 and where each take lies in it (src/zone/bank.json).
Sources stay outside the repository (assets-src/); who recorded what is written in public/assets/zone/credits.txt."""
import array,json,math,os,re,subprocess
R=44100;S='assets-src/';M=S+'gas-audio/m/';N=S+'audio-new/';Z='public/assets/zone/audio/';O=S+'audio-zone-old/'
def pcm(f,ss=0,t=None,af=None):
    c=['ffmpeg','-v','error']+(['-ss',str(ss)] if ss else [])+(['-t',str(t)] if t else [])+['-i',f]+(['-af',af] if af else [])+['-ac','1','-ar',str(R),'-f','s16le','-']
    a=array.array('h');b=subprocess.run(c,capture_output=True,check=True).stdout;a.frombytes(b[:len(b)//2*2]);return [x/32768 for x in a]
def trim(a,lo=.02,peak=.9):
    m=max(map(abs,a));i=next(k for k,x in enumerate(a) if abs(x)>m*lo);j=len(a)-next(k for k,x in enumerate(reversed(a)) if abs(x)>m*.006)
    a=[x*peak/m for x in a[max(0,i-90):j+200]];f=min(90,len(a)//4);g=min(900,len(a)//3)
    for k in range(f):a[k]*=k/f
    for k in range(g):a[-1-k]*=k/g
    return a
foley=dict((m[1],[tuple(map(float,x.split(','))) for x in re.findall(r'\[([\d., ]+)\]',m[2])]) for m in re.finditer(r'"(\w+)": \[(.*?)\n  \]',open('src/episode/foley-cues.ts',encoding='utf-8').read(),re.S))
def fol(name,ids):return [pcm('public/assets/chapter1/foley-bank.wav',*foley[name][i]) for i in ids]
def files(p,ids):return [pcm(p%i) for i in ids]
W=N+'surfaces/x/footsteps/';D=N+'doors/x/qubodup-DoorSet/flac/qubodup-Door'
def bell():
    # the hammer of the telephone runs between two real struck bells, 21 blows a second
    a=trim(pcm(S+'audio/clink1_0.wav'));b=trim(pcm(S+'audio/clink2.wav'));n=int(R*1.55);o=[0.]*n
    for i in range(24):
        s=a if i%2 else b;at=int(i*R/21);v=.8+.2*math.sin(i*2.3)
        for k,x in enumerate(s):
            if at+k<n:o[at+k]+=x*v
    return [o]
C={
 'hard':[pcm(N+f'fantozzi/x/Fantozzi-footsteps/flac/Fantozzi-Stone{s}{i}.flac') for i in (1,2,3) for s in 'LR'],
 'sand':[pcm(N+f'fantozzi/x/Fantozzi-footsteps/flac/Fantozzi-Sand{s}{i}.flac') for i in (1,2,3) for s in 'LR'],
 'heel':files(W+'boots/%d.ogg',range(6)),'tile':files(W+'tile/%d.ogg',range(6)),'grass':files(W+'grass/%d.ogg',range(6)),'grit':files(W+'gravel/%d.ogg',range(8)),
 'plate':files(W+'metal/%d.ogg',range(6)),'water':files(W+'water/%d.ogg',range(5)),
 'thud':[pcm(M+'wood_hit_07.ogg'),pcm(M+'wood_hammer_02.ogg'),pcm(S+'audio/thud3.wav')],'boom':[pcm(S+'audio/thud2.wav')],
 'open':files(D+'Open%02d.flac',(1,5,6)),'shut':files(D+'Close%02d.flac',(1,3,4)),'latch':files(D+'Open%02d.flac',(3,7)),
 'lever':[pcm(M+'metal_slam_01.ogg'),pcm(M+'metal_close_01.ogg')],'clack':files(M+'metal_hit_%02d.ogg',(1,4,5)),'lock':[pcm(M+'lock_open_01.ogg')],'stuck':[pcm(S+'gas-audio/rattle1.wav')],
 'keys':files(M+'keys_%02d.ogg',(1,2,3,4,5))+fol('keyPickup',(0,1,2)),'pick':[pcm(M+'misc_10.ogg'),pcm(M+'metal_spring_02.ogg')],'paper':fol('paper',range(4)),'key':fol('key',(0,1)),
 'button':[pcm(S+'gas-audio/squeakyclick1.wav',.19,.1)],'type':[pcm(M+'misc_12.ogg',0,.12),pcm(M+'wood_cracking_04.ogg',0,.1),pcm(M+'hammer_03.ogg',0,.09)],'relay':[pcm(M+'misc_13.ogg'),pcm(M+'tools_05.ogg')],
 'creak':files(M+'wood_squeak_%02d.ogg',(1,2))+[pcm(O+f'squeak{i}.mp3') for i in (1,2)] if os.path.exists(O+'squeak1.mp3') else [],'drag':fol('chair',range(5)),'bell':bell(),
}
for name,k in (('mhit',5),('sheet',5),('whit',4),('splash',5),('crack',4),('leaves',2)):C[name]=[pcm(f'{O}{name}{i}.mp3') for i in range(1,k+1)]
for name in ('crow','fall','slam','mud'):C[name]=[pcm(f'{O}{name}.mp3')]
out=[0.]*int(R*.05);at={}
for name,takes in C.items():
    at[name]=[]
    for a in takes:
        a=trim(a);at[name].append([round(len(out)/R,4),round(len(a)/R,4)]);out+=a+[0.]*int(R*.06)
raw=array.array('h',(int(max(-1,min(1,x))*32767) for x in out)).tobytes()
subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(R),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','96k',Z+'bank-1.mp3'],input=raw,check=True)
json.dump(at,open('src/zone/bank.json','w'),separators=(',',':'))
print(round(len(out)/R,1),'s',os.path.getsize(Z+'bank-1.mp3'),'bytes',sum(map(len,at.values())),'takes')
