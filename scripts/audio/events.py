"""Where the separate events are in long recordings: start, length, peak, brightness. python events.py <files...>"""
import sys,os,numpy as np,soundfile as sf
for f in sys.argv[1:]:
    try:x,sr=sf.read(f,always_2d=True)
    except Exception as e:print('BAD',os.path.basename(f));continue
    x=x.mean(1);h=int(sr*.01);n=len(x)//h;e=20*np.log10(np.sqrt((x[:n*h].reshape(n,h)**2).mean(1))+1e-7)
    e=np.convolve(e,np.ones(3)/3,'same');top=np.percentile(e,99.5);floor=np.percentile(e,10);th=max(floor+8,top-32);on=e>th;ev=[];i=0
    while i<n:
        if on[i]:
            j=i;gap=0
            while j<n and gap<12:
                gap=0 if on[j] else gap+1;j+=1
            j-=gap;ev.append((i,j));i=j
        i+=1
    out=[]
    for a,b in ev:
        if b-a<3:continue
        s=x[a*h:b*h];S=np.abs(np.fft.rfft(s*np.hanning(len(s))));fr=np.fft.rfftfreq(len(s),1/sr);c=(S*fr).sum()/(S.sum()+1e-9)
        out.append(f'{a/100:.2f}+{(b-a)/100:.2f}({20*np.log10(np.abs(s).max()+1e-7):.0f},{c/1000:.1f}k)')
    print(f'{os.path.basename(f)[:70]} {len(x)/sr:.1f}s floor {floor:.0f}: '+' '.join(out[:26]))
