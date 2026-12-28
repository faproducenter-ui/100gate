"""Speaks the lines of one role in one voice: python speak.py <role> <out dir>. The voice is first made from its description (roles.py), then every line is spoken by a copy of that one
sample, so that it does not change from line to line. Several takes; the one speech recognition understands best is kept. Runs on GitHub (.github/workflows/voices.yml)."""
import sys,os,re,time,difflib,gc
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np,torch,soundfile as sf
from qwen_tts import Qwen3TTSModel
from faster_whisper import WhisperModel
from roles import BASE,TWIST,LINE
from lines import LINES,DRAFT
role,out=sys.argv[1:3];os.makedirs(out,exist_ok=True);T=int(os.environ.get('TAKES','3'));k=DRAFT[role];torch.set_num_threads(os.cpu_count() or 4)
hear=WhisperModel('small',device='cpu',compute_type='int8')
def words(t):return re.sub(r'[^а-я0-9 ]',' ',t.lower().replace('ё','е')).split()
def pcm(w,sr):n=int(len(w)*16000/sr);return np.interp(np.linspace(0,len(w)-1,n),np.arange(len(w)),w).astype(np.float32)
def score(w,sr,text):
    got=words(' '.join(s.text for s in hear.transcribe(pcm(w,sr),language='ru',beam_size=3)[0]));tail=float(np.sqrt((w[-int(sr*.06):]**2).mean())/(np.abs(w).max()+1e-6))
    return difflib.SequenceMatcher(None,''.join(words(text)),''.join(got)).ratio()-(.1 if tail>.08 else 0),' '.join(got)
def load(n):return Qwen3TTSModel.from_pretrained(n,device_map='cpu',dtype=torch.float32)
t=time.time();ref=f'{out}/{role}-voice.wav';m=load('Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign');best=None
for i in range(2):
    torch.manual_seed(1000+k*17+len(role)+i*100);w,sr=m.generate_voice_design(text=LINE[role],language='Russian',instruct=BASE[role]+' '+TWIST[role][k],max_new_tokens=400);s,g=score(np.asarray(w[0]),sr,LINE[role]);print('voice',i,round(s,2),g,round(time.time()-t),'s',flush=True)
    if best is None or s>best[0]:best=(s,np.asarray(w[0]))
    if s>.97:break
sf.write(ref,best[1],sr);del m;gc.collect();m=load('Qwen/Qwen3-TTS-12Hz-1.7B-Base');p=m.create_voice_clone_prompt(ref_audio=ref,ref_text=LINE[role])
for name,text in LINES[role].items():
    best=None
    for i in range(T):
        torch.manual_seed(i*31+len(text));w,sr=m.generate_voice_clone(text=text,language='Russian',voice_clone_prompt=p,max_new_tokens=300);w=np.asarray(w[0]);s,g=score(w,sr,text)
        if best is None or s>best[0]:best=(s,w,g)
        if s>.97 and i:break
    sf.write(f'{out}/{name}.wav',best[1],sr);print('SAID',name,round(best[0],2),round(len(best[1])/sr,1),'s |',best[2],'|',round(time.time()-t),'s',flush=True)
