"""CC0 surfaces (Poly Haven, ambientCG) and the sky -> small webp. Usage: python tools/zone/textures.py <source game folder>"""
import sys,os,re,struct,math
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
src=os.path.join(sys.argv[1],'public/assets');out='public/assets/zone/tex'
sets='asphalt_02 forest_leaves_04 grass_path_2 worn_mossy_plasterwall cracked_concrete_wall concrete_wall_008 concrete_layers_02 peeling_painted_wall damaged_plaster worn_tile_floor old_wood_floor concrete_debris rust_coarse_01 rusty_metal_04 bark_brown_02 square_tiled_wall'.split()
def one(a):
    n,k=a;p=f'{src}/tex/{n}_{k}.jpg'
    if not os.path.exists(p):return
    im=Image.open(p).convert('RGB');s=512 if k=='arm' else 1024
    im=im.resize((s,s),Image.LANCZOS) if im.size!=(s,s) else im
    im.save(f'{out}/{n}_{k}.webp',quality={'d':80,'n':84,'arm':74}[k],method=5)
jobs=[(n,k) for n in sets for k in ('d','n','arm')]+[('rusty_metal_02','d')]
with ThreadPoolExecutor(6) as e:list(e.map(one,jobs))
for n in ('leaf014','leaf022','leaf024'):
    im=Image.open(f'{src}/tex/{n}.png').convert('RGBA');im.thumbnail((768,768),Image.LANCZOS);im.save(f'{out}/{n}.webp',quality=82,method=5)
# the sky only lights the scene: a small copy of it is enough
f=open(f'{src}/hdri/overcast_soil_puresky.hdr','rb').read();i=f.index(b'\n\n')+2;e=f.index(b'\n',i);_,H,_,W=f[i:e].split();H=int(H);W=int(W);p=e+1
rows=[]
for y in range(H):
    assert f[p]==2 and f[p+1]==2;p+=4;row=[]
    for c in range(4):
        ch=bytearray()
        while len(ch)<W:
            n=f[p];p+=1
            if n>128:ch+=bytes([f[p]])*(n-128);p+=1
            else:ch+=f[p:p+n];p+=n
        row.append(ch)
    rows.append(row)
k=W//256;w,h=W//k,H//k;o=bytearray()
for y in range(h):
    for x in range(w):
        s=[0,0,0]
        for yy in range(y*k,y*k+k):
            r=rows[yy]
            for xx in range(x*k,x*k+k):
                m=2.0**(r[3][xx]-136)
                for c in range(3):s[c]+=r[c][xx]*m
        s=[v/k/k for v in s];M=max(s)
        if M<1e-9:o+=bytes(4);continue
        q,ex=math.frexp(M);g=q*256/M;o+=bytes([min(255,int(s[0]*g)),min(255,int(s[1]*g)),min(255,int(s[2]*g)),ex+128])
open('public/assets/zone/sky.hdr','wb').write(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n'+f'-Y {h} +X {w}\n'.encode()+bytes(o))
print(W,H,'->',w,h)
