"""One picture of many sounds, to see what cannot be heard here: python spectra.py <out.png> <files...>"""
import sys,os,subprocess,numpy as np
from PIL import Image,ImageDraw
W,H,cols=470,150,4;fs=sys.argv[2:];im=Image.new('RGB',(W*cols,-(-len(fs)//cols)*(H+16)));d=ImageDraw.Draw(im)
for k,f in enumerate(fs):
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar','32000','-f','f32le','-'],capture_output=True).stdout,np.float32)
    n=1024;hop=max(1,(len(x)-n)//W);S=np.array([np.abs(np.fft.rfft(x[i*hop:i*hop+n]*np.hanning(n))) for i in range(W) if i*hop+n<=len(x)]).T
    idx=np.geomspace(1.2,n//2,H).astype(int);D=20*np.log10(S[idx][::-1]+1e-4);D=np.clip((D+40)/85,0,1)
    a=np.stack([np.clip(D*2.2,0,1),np.clip(D*2-.6,0,1),np.clip(.25+D*1.2-2*np.abs(D-.35),0,1)],-1)
    env=np.array([np.abs(x[i*hop:i*hop+hop]).max() for i in range(S.shape[1])]);t=Image.fromarray((a*255).astype('uint8'));X,Y=k%cols*W,k//cols*(H+16);im.paste(t,(X,Y+16))
    for i,e in enumerate(env):d.line([(X+i,Y+16+H-e*34),(X+i,Y+16+H)],fill=(230,230,230))
    d.text((X+4,Y+2),f'{os.path.basename(f)} {len(x)/32000:.1f}s',fill=(255,230,60))
im.save(sys.argv[1])
