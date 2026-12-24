"""Five candidate voices for every role. Run with the Python of the voice tools (outside the repository):
python scripts/audio/design_voices.py <out dir> [role ...]   env LIMIT=1 makes one phrase and measures the time"""
import sys,os,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import torch,soundfile as sf
from qwen_tts import Qwen3TTSModel
from roles import BASE,TWIST,LINE
out=sys.argv[1];roles=sys.argv[2:] or list(BASE);limit=int(os.environ.get('LIMIT','99'));os.makedirs(out,exist_ok=True)
t=time.time();m=Qwen3TTSModel.from_pretrained(os.environ['MODEL'],device_map=os.environ.get('DEV','cuda:0'),dtype=torch.bfloat16)
print('loaded',round(time.time()-t),'s, card memory',round(torch.cuda.memory_allocated()/1e9,2),'GB',flush=True)
n=0
for k in range(5):
    for r in roles:
        f=f'{out}/{r}-{k+1}.wav'
        if os.path.exists(f) or n>=limit:continue
        torch.manual_seed(1000+k*17+len(r));t=time.time()
        w,sr=m.generate_voice_design(text=LINE[r],language='Russian',instruct=BASE[r]+' '+TWIST[r][k],max_new_tokens=400)
        sf.write(f,w[0],sr);n+=1;print(os.path.basename(f),round(len(w[0])/sr,1),'s of speech in',round(time.time()-t),'s',flush=True)
