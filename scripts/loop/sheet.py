"""Contact sheet: python scripts/loop/sheet.py <out.jpg> <cols> <tile width> <images...>"""
import sys,os
from PIL import Image,ImageDraw
out,cols,w,files=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4:]
ims=[Image.open(f).convert('RGB') for f in files]
h=max(round(i.height*w/i.width) for i in ims);rows=-(-len(ims)//cols)
S=Image.new('RGB',(cols*w,rows*h));d=ImageDraw.Draw(S)
for k,(f,i) in enumerate(zip(files,ims)):
    x,y=k%cols*w,k//cols*h;S.paste(i.resize((w,round(i.height*w/i.width)),Image.LANCZOS),(x,y));d.text((x+6,y+4),os.path.basename(f).rsplit('.',1)[0],fill=(255,230,60))
S.save(out,quality=88)
