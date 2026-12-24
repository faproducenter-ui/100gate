"""Hears every spoken file and compares it with its text: python check_voices.py <dir of wav> [size]. Prints what differs."""
import sys,os,re,glob,difflib,subprocess
import soundfile as sf,numpy as np
from faster_whisper import WhisperModel
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import roles
def words(t):return re.sub(r'[^а-я0-9 ]',' ',t.lower().replace('ё','е')).split()
def pcm(f):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True,check=True).stdout,np.float32)
m=WhisperModel(sys.argv[2] if len(sys.argv)>2 else 'small',device='cpu',compute_type='int8',cpu_threads=4)
for f in sorted(glob.glob(sys.argv[1]+'/*.wav')):
    role=os.path.basename(f).rsplit('-',1)[0];want=words(roles.LINE[role]);got=words(' '.join(s.text for s in m.transcribe(pcm(f),language='ru',beam_size=3)[0]))
    r=difflib.SequenceMatcher(None,want,got).ratio();x,sr=sf.read(f);x=x if x.ndim==1 else x.mean(1);tail=20*np.log10(np.sqrt((x[-int(sr*.06):]**2).mean())+1e-7);top=20*np.log10(np.abs(x).max()+1e-7)
    print(f'{os.path.basename(f)} {r:.2f} {len(x)/sr:.1f}s end {tail:.0f} dB peak {top:.0f} dB','' if r>.93 else '| '+' '.join(got),flush=True)
