"""The sounds of the first gates, cut from recordings (docs/specs/GATE-100-HORROR.md, section 9): one file and the span of every take in it.
python scripts/audio/shift1.py <folder with the unpacked recordings> -> public/assets/loop/audio/shift-1.mp3, src/loop/clips.json
Sources: Sonniss GDC Game Audio Bundle (royalty free); the heartbeat: OpenGameArt, CC0. The recordings themselves are in the private archive."""
import array,glob,json,os,subprocess,sys,tempfile
SRC,R=sys.argv[1],44100
# name: [(file, from, length, ffmpeg filters, peak dB)]; "loop" beds are folded over by the player
C={
 'beat':[('heart',0,.55,'lowpass=f=420',-6),('heart',.88,.55,'lowpass=f=420',-6)],
 'in':[('ASMR_loop',9.0,1.85,'highpass=f=180',-13),('ASMR_loop',17.15,2.0,'highpass=f=180',-13)],
 'out':[('ASMR_loop',12.15,2.6,'highpass=f=160',-11),('ASMR_loop',21.5,2.6,'highpass=f=160',-11)],
 'pant':[('ASMR_loop',12.4,1.2,'highpass=f=220,atempo=1.35',-12),('ASMR_loop',21.8,1.2,'highpass=f=220,atempo=1.4',-12),('ASMR_loop',26.5,1.2,'highpass=f=220,atempo=1.35',-13)],
 'gasp':[('ASMR_loop',34.45,1.5,'highpass=f=260,atempo=1.8',-8)],
 'paper':[('Crumpling',.2,.9,'highpass=f=300',-13),('Crumpling',1.2,.9,'highpass=f=300',-13),('Pergament',0,.95,'highpass=f=300',-12)],
 'stamp':[('Levers_Sliders',3.55,.34,'asetrate=44100*0.62,aresample=44100,lowpass=f=1500',-7)],
 'hood':[('soviet_elevator',.02,2.4,'asetrate=44100*0.85,aresample=44100,lowpass=f=2600',-8)],
 'clamp':[('Latchlocker',.40,.42,'',-9),('Lock01',.45,.62,'',-10)],
 'spark':[('PanelBreaker',0,.26,'highpass=f=700',-6)],
 'lift':[('Barrel_Bolt',.03,.75,'asetrate=44100*0.8,aresample=44100,lowpass=f=3500',-11)],
 'putdown':[('Metal_Door_Medium',3.42,.6,'asetrate=44100*0.9,aresample=44100,lowpass=f=1100',-7)],
 'lock':[('Lock03',3.85,.9,'',-7),('Lock03',5.85,1.0,'',-7)],
 'buzz':[('50Hz_hum',10,2.2,'highpass=f=240,lowpass=f=3800',-9)],
 'blow':[('Metal_Door_Medium',.12,.95,'',-4),('Metal_Door_Medium',6.45,.8,'',-5)],
 'vibr':[('Bluezone',0,3.1,'lowpass=f=1400',-7)],
 'groan':[('sheet metal low groan',.05,5.8,'lowpass=f=1100',-9)],
 'hang':[('Levers_Sliders',2.08,.36,'lowpass=f=900',-12)],
 'rattle':[('Metal Light Rattle',.3,2.4,'',-12)],
 'boot':[('BOOT_CONC',t,.42,'lowpass=f=3200',-8) for t in(.57,1.07,1.57,2.07,2.57,3.05,4.07,5.02)],
 'hum':[('Circuits_006',12,8,'lowpass=f=900',-14)],
}
out,at=array.array('h'),{}
for name,takes in C.items():
    at[name]=[]
    for f,a,n,flt,peak in takes:
        src=[p for p in glob.glob(SRC+'/*.wav') if f in os.path.basename(p)]
        assert len(src)==1,(f,src)
        w=array.array('h');w.frombytes(subprocess.run(['ffmpeg','-v','error','-ss',str(a),'-t',str(n),'-i',src[0],'-ac','1','-ar',str(R),*(['-af','aresample=44100,'+flt] if flt else []),'-f','s16le','-'],capture_output=True,check=True).stdout)
        top=max(1,max(abs(x) for x in w));g=10**(peak/20)*32767/top;m=len(w);i0,i1=int(R*.004),int(R*min(.12,n*.2))
        w=array.array('h',(int(x*g*min(1,i/i0,(m-i)/i1)) for i,x in enumerate(w)))
        at[name].append([round(len(out)/R,4),round(m/R,4)]);out.extend(w);out.extend([0]*int(R*.06))
os.makedirs('public/assets/loop/audio',exist_ok=True)
with tempfile.NamedTemporaryFile(suffix='.raw',delete=False) as t:t.write(out.tobytes())
subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(R),'-ac','1','-i',t.name,'-b:a','96k','public/assets/loop/audio/shift-1.mp3'],check=True);os.remove(t.name)
json.dump(at,open('src/loop/clips.json','w',newline='\n'),separators=(',',':'))
print(round(len(out)/R,1),'s',os.path.getsize('public/assets/loop/audio/shift-1.mp3')//1024,'KB',len(at),'sounds')
