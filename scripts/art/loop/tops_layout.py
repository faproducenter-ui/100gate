"""Table tops and boards of varnished veneer: sizes in metres and their place in the wear map (px of 2048, 412 px a metre). Shared by desk_texture.py and tops.py."""
SIZE,PPM=2048,412
# name: (width, depth, thickness, how worn, seed)
TOPS={'canteenA':(2.2,.75,.04,1.0,1),'canteenB':(2.2,.75,.04,1.0,3),'desk22':(2.2,.72,.035,1.15,5),'side':(2.1,.8,.045,.7,7),'desk19':(1.9,.72,.035,.8,12),'desk18':(1.8,.72,.035,.95,11),'desk17':(1.7,.72,.035,.85,10),'desk15':(1.5,.72,.035,.9,4),'desk14':(1.4,.72,.035,.8,6),'booth':(1.56,.42,.045,1.25,8),'notice':(1.7,1.1,.03,.45,2)}
def places():
    """name -> x, y, w, h in px, packed in rows; 'panel' is a square for the upright boards of a desk, stretched over each of them"""
    out={};x=y=8;row=0
    for k,(w,d,*_) in TOPS.items():
        W,H=round(w*PPM),round(d*PPM)
        if x+W+8>SIZE:x=8;y+=row+16;row=0
        out[k]=(x,y,W,H);x+=W+16;row=max(row,H)
    out['panel']=(8,y+row+16,220,220);assert y+row+16+228<=SIZE;return out
