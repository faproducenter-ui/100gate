from body import *
CFG={'spine_01':(1.04,.97,0),'spine_02':(1.04,.97,0),'spine_03':(1.0,1.0,0),'neck_01':(1.5,.92,20),'head':(1,1,-20),'clavicle':(1.03,1,0),'upperarm':(1.15,.98,0),'lowerarm':(1.3,1.0,0),'hand':(1.25,1.08,0),
 'thumb_01':(1.2,1,0),'thumb_02':(1.3,.95,0),'thumb_03':(1.35,.9,0),'thigh':(1.05,.95,0),'calf':(1.13,.97,0),'foot':(1.18,1.05,0),'ball':(1.2,1.05,0)}
for f in('index','middle','ring','pinky'):
    for i,l in((1,1.4),(2,1.42),(3,1.4)):CFG[f'{f}_0{i}']=(l,.98,0)
SHR={'pelvis':.006,'spine_01':.006,'spine_02':.005,'spine_03':.006,'neck_01':.007,'head':.01,'clavicle':.005,'upperarm':.0085,'lowerarm':.0062,'hand':.0026,'thigh':.017,'calf':.0135,'foot':.002,'ball':.001}
for f in('thumb','index','middle','ring','pinky'):
    for i in(1,2,3):SHR[f'{f}_0{i}']=.0016
TG=[('macrodetails/caucasian-male-old',1),('macrodetails/universal-male-old-minmuscle-minweight',1),('torso/torso-scale-horiz-incr',.35)]
def build():
    m,V0,V,T,W,J=base_body(CFG,TG,SHR);S=Shape();j=lambda b:J[b][0].copy();iw={b:i for i,b in enumerate(ORDER)}
    tw=W[:,[iw[b] for b in('pelvis','spine_01','spine_02','spine_03','neck_01','clavicle_l','clavicle_r')]].sum(1)+.6*W[:,[iw['thigh_l'],iw['thigh_r']]].sum(1);tt=T[(tw[T]>.45).all(1)];tr=Rays(V,tt);al=Rays(V,T)
    def limb(b):wt=W[:,[iw[k] for k in b]].sum(1);return Rays(V,T[(wt[T]>.3).any(1)])
    z=lambda k:J[k][0][2];Zn=z('neck_01');Z3=z('spine_03');Zp=z('pelvis');up=Zn-Z3  # chest height
    yc=lambda q:np.interp(q,[Zp,Z3,Zn],[-.005,-.02,-.01])
    def tor(phi,zz,push=0.):a=np.radians(phi);return tr.inn([0,yc(zz),zz],[np.sin(a),-np.cos(a),0],push)
    B=BONE;S.mat=SKIN
    # ---- belly falls in under the ribs
    S.ell([0,-.172,Zp+.085],[.085,.080,.105],k=.06,op=1,m=0,mat=SKIN)
    # ---- ribs 2..11: from the spine down and round, then gristle back up to the breastbone
    zt=Zn-.045;xiph=np.array([0,0,Z3+.105]);sup=Zn-.055
    for i in range(10):
        zb=zt-i*.0275*up/.333;drop=[.045,.068,.084,.094,.10,.103,.10,.092,.08,.06][i];r=[.0058,.0062,.0066,.0068,.007,.007,.0068,.0066,.006,.0052][i]
        ph=np.linspace(172,[34,36,38,41,46,52,60,70,84,104][i],26);f=np.clip((172-ph)/(172-45),0,1);f=np.sin(f*np.pi/2)**1.25
        pts=[tor(p,zb-drop*q,.0022*np.clip((p-30)/60,.2,1)-r*.72) for p,q in zip(ph,f)];S.chain(pts,r,k=.012,mat=SKIN,sub=1)
        if i<6:
            zf=np.interp(i,[0,5],[sup-.03,xiph[2]+.012]);a=np.linspace(ph[-1],7,8);zz=np.interp(np.linspace(0,1,8)**1.5,[0,1],[pts[-1][2],zf]);S.chain([tor(p,q,-r*.62) for p,q in zip(a,zz)],[r*1.05,r*.8],k=.014,mat=SKIN,sub=2)
        elif i<9:
            a=np.linspace(ph[-1],[14,26,40][i-6],7);e=[xiph[2]-.012,xiph[2]-.045,xiph[2]-.082][i-6];zz=np.interp(np.linspace(0,1,7)**1.3,[0,1],[pts[-1][2],e]);S.chain([tor(p,q,-r*.35) for p,q in zip(a,zz)],[r,r*.85],k=.015,mat=SKIN,sub=2)
    # spaces between ribs sink
    # breastbone
    f0=lambda zz,x=0,push=0.:tr.inn([x,yc(zz),zz],[0,-1,0],push)
    S.ell(f0(sup-.012,0,-.004),[.022,.007,.020],k=.012,m=0,mat=SKIN);S.chain([f0(q,0,-.005) for q in np.linspace(sup-.03,xiph[2]+.01,6)],[.0095,.012],k=.012,m=0,mat=SKIN);S.cap(f0(xiph[2],0,-.003),f0(xiph[2]-.02,0,.002),.005,.003,k=.010,m=0,mat=SKIN)
    # ---- collar bones
    sh=j('upperarm_l');ac=np.array([sh[0]-.006,sh[1]+.012,sh[2]+.05])
    c0=f0(sup+.004,.017,.002);c1=tr.inn([.062,yc(sup),sup+.012],[0,-1,.35],.008);c2=tr.inn([.115,0,sup+.022],[0,-1,.9],.008);c3=ac+[-.012,-.012,.004]
    u=np.linspace(0,1,15)[:,None];q=[c0,c0*.35+c1*.65+[0,-.004,0],c2,c3]
    bez=(1-u)**3*q[0]+3*u*(1-u)**2*q[1]+3*u*u*(1-u)*q[2]+u**3*q[3];S.chain(bez,np.interp(np.linspace(0,1,15),[0,.12,.5,.85,1],[.0105,.0078,.0062,.0068,.009]),k=.009,mat=SKIN)
    S.ell([.075,c1[1]+.036,sup+.040],[.034,.014,.017],k=.020,op=1,mat=SKIN);S.ell(f0(sup+.018,0,.004),[.011,.012,.013],k=.012,op=1,m=0,mat=SKIN)
    S.ell([.098,c2[1]-.012,sup-.030],[.028,.020,.020],k=.022,op=1,mat=SKIN)
    # ---- shoulder blade
    bk=lambda x,zz,push=0.:tr.inn([x,0,zz],[0,1,0],push);A_=bk(.060,Zn-.045,.004);B_=bk(.088,Zn-.205,.009);C_=bk(.140,Zn-.085,.002);D_=bk(.058,Zn-.085,.006)
    S.tri(A_,B_,C_,.0065,k=.026,mat=SKIN);S.chain([A_,D_,(D_+B_)/2+[-.003,.002,0],B_],[.006,.006,.0068,.0085],k=.020,mat=SKIN)
    S.chain([D_,bk(.098,Zn-.062,.006),bk(.135,Zn-.040,.007),ac+[.008,.012,-.002],ac+[.010,-.012,.0]],[.0055,.0066,.0078,.0095,.0085],k=.017,mat=SKIN)
    S.ell(bk(.104,Zn-.118,.014),[.022,.010,.030],k=.022,op=1,mat=SKIN)
    S.chain([B_,bk(.122,Zn-.140,.000),sh+[-.018,.024,-.045]],[.007,.0085,.011],k=.026,mat=SKIN)
    for t in(0,1,2):S.chain([bk(.020,Zn-.05-.035*t,-.004),bk(.045,Zn-.07-.045*t,-.003),D_*(1-t*.4)+B_*t*.4],[.004,.0045,.003],k=.010,mat=SKIN)
    for t in range(5):S.chain([f0(sup-.035-.026*t,.012,-.004),tr.inn([.075,yc(sup),sup-.030-.016*t],[.25,-1,0],-.002),sh+[-.022,-.022,-.040-.004*t]],[.0032,.0042,.0036],k=.009,mat=SKIN)
    # ---- backbone
    zz=[Zn+.010];st=[.0235]*8+[.0265]*4+[.031]*5+[.022]*4
    for s_ in st:zz.append(zz[-1]-s_)
    for i,q in enumerate(zz):
        r=[.0100,.0125][8<i<17] if i<17 else .008;S.ell(tr.inn([0,0,q],[0,1,0],.0035-r*.3+(.003 if i in(0,1) else 0)),[r*.72,r*1.0,r*1.12],k=.008,m=0,mat=SKIN)
        if 1<i<17:S.ell(tr.inn([.019,0,q-.006],[.1,1,0],-.003),[.0075,.005,.0055],k=.009,mat=SKIN)
    S.chain([tr.inn([.032,0,q],[.1,1,0],-.002) for q in np.linspace(Zp+.10,Zn-.24,7)],[.009,.012,.011,.007],k=.02,mat=SKIN)
    S.chain([tr.inn([0,0,q],[0,1,0],-.010) for q in np.linspace(Zp+.02,Zn-.02,14)],[.012,.016,.014,.012],k=.022,m=0,mat=SKIN);S.ell(f0(Zp+.115,0,.002),[.006,.007,.008],k=.010,op=1,m=0,mat=SKIN)
    # ---- pelvis
    hz=Zp;pf=lambda a,q,push:tor(a,q,push)
    asis=pf(52,hz+.047,.003);cr=[asis,pf(68,hz+.075,.004),pf(88,hz+.090,.002),pf(112,hz+.092,.001),pf(138,hz+.080,.001),pf(156,hz+.052,.004)]
    S.chain(cr,[.0125,.0115,.0105,.009,.008,.008],k=.026,mat=SKIN);S.ell(asis,[.012,.012,.015],k=.018,mat=SKIN)
    S.chain([asis,pf(34,hz+.005,-.002),pf(16,hz-.035,-.004)],[.005,.004,.005],k=.014,mat=SKIN)
    th=j('thigh_l');lg=limb(['thigh_l','calf_l','pelvis']);S.ell(lg.out(th+[0,.004,-.012],[1,.12,0],-.006),[.013,.019,.022],k=.030,mat=SKIN)
    S.ell(lg.out(th+[0,0,.045],[.75,1,0],.020),[.026,.024,.040],k=.045,op=1,mat=SKIN)
    # ---- neck cords, windpipe
    hd=j('head');nk=j('neck_01');SK=1.07;por=hd+np.array([0,-.012,.036]);sk=lambda *p:por+SK*rotx(0)@P(*p)
    mast=sk(54,16,-26);S.chain([mast,(mast+[.018,c0[1],c0[2]])/2+[.004,-.006,0],[.016,c0[1]+.002,c0[2]+.008]],[.0072,.0066,.0045],k=.007,mat=SKIN);S.chain([mast+[0,.006,0],(mast+c1)/2+[.004,.002,0],c1*.6+c0*.4+[0,.004,.004]],[.006,.0052,.0036],k=.007,mat=SKIN)
    lar=np.array([0,(c0[1]+hd[1])/2-.040,(c0[2]+hd[2])/2+.004]);
    base_n=np.array([0,c0[1]+.014,c0[2]+.004]);S.chain([base_n,(base_n+lar)/2+[0,.002,0],lar,lar+[0,.004,.028],hd+[0,-.040,-.012]],[.0105,.0098,.0115,.010,.014],k=.010,m=0,mat=SKIN);S.ell(lar+[0,-.007,.006],[.007,.007,.011],k=.008,m=0,mat=SKIN)
    for i in range(6):q=base_n+(lar-base_n)*(.1+i*.14);S.ell(q,[.0118,.0118,.0024],k=.004,m=0,mat=SKIN,z=lar-base_n)
    S.chain([hd+[.022,.032,-.004],nk+[.036,.026,.034],nk+[.074,.030,.004],ac+[-.02,.012,.004]],[.013,.017,.016,.009],k=.030,mat=SKIN)
    S.chain([hd+[.004,.018,-.01],nk+[.012,.010,.03],nk+[.02,.014,-.02]],[.026,.030,.034],k=.03,mat=SKIN)
    S.chain([hd+[.012,.034,.0],nk+[.012,.040,.02]],[.009,.010],k=.014,mat=SKIN)
    for i in range(3):S.chain([hd+[.022+.006*i,-.004+.012*i,-.02],nk+[.034+.012*i,-.008+.014*i,.018]],[.005,.0046],k=.007,mat=SKIN)
    # ---- arm
    el=j('lowerarm_l');wr=j('hand_l');ua=nrm(el-sh);fa=nrm(wr-el);hinge=nrm(np.cross(ua,fa));ole=nrm(ua-fa);ar=limb(['upperarm_l','lowerarm_l','clavicle_l','hand_l'])
    # hinge points to the inner side of the elbow or the outer; both ends get a knob
    def lf(a,b,ref):
        ax=nrm(b-a);e1=nrm(np.asarray(ref)-ax*(np.asarray(ref)@ax));e2=np.cross(ax,e1);return lambda t,th_,push=0.:ar.out(a+(b-a)*t,e1*np.cos(np.radians(th_))+e2*np.sin(np.radians(th_)),push)
    U=lf(sh,el,ole);  # 0 = back of the arm
    S.ell(sh+[.008,-.006,.022],[.027,.026,.026],k=.016,mat=SKIN)
    for a,t1,r in((-150,.40,.0062),(-115,.46,.007),(-78,.47,.0075),(-42,.44,.007),(-8,.40,.0062),(170,.36,.006)):S.chain([ac+[.004,.012*np.cos(np.radians(a)),-.002],U(.13,a,-r*.35),U(.27,a*.9-8,-r*.4),U(t1,-78,-.004)],[r*.7,r,r*.95,r*.6],k=.0075,mat=SKIN)
    for a,r in((168,.0085),(196,.007)):S.chain([U(.10,a,-.004),U(.35,a,-r*.4),U(.62,a,-r*.35),U(.80,a-4,-r*.6),el-ole*.012+fa*.03],[r*.6,r*.95,r,r*.62,r*.45],k=.009,mat=SKIN)
    for a,r in((18,.007),(-22,.0075)):S.chain([U(.18,a,-.004),U(.45,a,-r*.4),U(.72,a*.7,-r*.5),U(.93,a*.2,-.004)],[r*.6,r,r*.8,r*.6],k=.009,mat=SKIN)
    eo=ar.out(el,ole,-.0095);S.ell(eo,[.0125,.0115,.017],k=.013,mat=SKIN,z=fa);
    for sg in(1,-1):he=ar.out(el-ua*.006,hinge*sg,-.0065);S.ell(he,[.0095,.0095,.013],k=.014,mat=SKIN,z=ua);S.chain([he,ar.out(sh+(el-sh)*.70,hinge*sg,-.005)],[.0075,.005],k=.016,mat=SKIN)
    mc=nrm(j('middle_01_l')-wr);pl=nrm(np.cross(j('index_01_l')-wr,j('pinky_01_l')-wr))
    kn=(j('index_01_l')+j('pinky_01_l'))/2;tip=J['middle_03_l'][1]
    if (tip-j('middle_01_l')-mc*((tip-j('middle_01_l'))@mc))@pl>0:pl=-pl       # pl = back of the hand (fingers curl away from it)
    rad=nrm(j('index_01_l')-j('pinky_01_l'))                                      # towards the thumb
    F_=lf(el,wr,pl);un=[eo]+[ar.out(el+(wr-el)*t,pl*(.35*(1-t)+.55*t)-rad*(.9)+ole*(1-t),p_) for t,p_ in((.12,-.006),(.26,-.0025),(.45,-.0004),(.62,.0004),(.80,.0004))]+[wr-rad*.017+pl*.012-fa*.012]
    S.chain(un,[.0095,.0072,.006,.0054,.0052,.0055,.0085],k=.008,mat=SKIN);S.ell(wr-rad*.0165+pl*.0125-fa*.010,[.0085,.0085,.011],k=.008,mat=SKIN,z=fa)
    S.chain([ar.out(el+(wr-el)*t,rad+pl*.15,-.001) for t in(.45,.65,.85)]+[wr+rad*.017-fa*.004],[.0045,.0055,.0062,.0085],k=.010,mat=SKIN)
    for a,r,e in((-70,.0075,-.010),(-45,.0068,.0),(-18,.0062,.006),(150,.007,.008),(185,.0072,0),(215,.0066,-.008)):
        S.chain([ar.out(el+fa*.006,hinge*(1 if a>90 else -1),-.0095),F_(.22,a,-r*.45),F_(.48,a,-r*.35),F_(.75,a*.8 if a<90 else 180+(a-180)*.6,-.0012),wr+(pl if a<90 else -pl)*.0135+rad*e],[r*.6,r,r*.72,.0036,.003],k=.0065,mat=SKIN)
    # ---- hand: cords to every knuckle, big joints, thin bones, claws
    hn=limb(['hand_l']+[f'{f}_0{i}_l' for f in('thumb','index','middle','ring','pinky') for i in(1,2,3)]);claws=[]
    for f,rk in(('index',.0092),('middle',.0095),('ring',.0088),('pinky',.0078),('thumb',.0092)):
        P_=[j(f'{f}_0{i}_l') for i in(1,2,3)]+[J[f'{f}_03_l'][1].copy()];bend=nrm(np.cross(P_[1]-P_[0],P_[3]-P_[2])) if f!='thumb' else None
        fd=nrm(P_[2]-P_[0]);bk_=nrm(pl-fd*(pl@fd)) if f!='thumb' else nrm(np.cross(np.cross(fd,rad+pl*.2),fd)*1.0+pl*.4)
        if f!='thumb':S.chain([wr+pl*.012+rad*.012*{'index':.7,'middle':.25,'ring':-.2,'pinky':-.6}[f],hn.out(wr+(P_[0]-wr)*.5,pl,.0002),P_[0]+bk_*rk*.80],[.0026,.0027,.0031],k=.0055,mat=SKIN);S.chain([wr+(P_[0]-wr)*.18,wr+(P_[0]-wr)*.6,P_[0]],[.0066,.0052,rk*.8],k=.006,mat=SKIN)
        else:S.chain([wr+rad*.012,P_[0],P_[1]],[.0078,.0072,.0075],k=.008,mat=SKIN)
        S.ell(P_[0]+bk_*.0012,[rk*.98,rk*.98,rk*1.15],k=.006,mat=SKIN,z=fd)
        for i in(1,2):S.ell(P_[i]+bk_*.0006,np.array([.96,.93,1.08])*rk*[0,.93,.80][i],k=.005,mat=SKIN,z=P_[i+1]-P_[i-1])
        for i in range(3):S.cap(P_[i],P_[i+1] if i<2 else P_[3]-nrm(P_[3]-P_[2])*.004,rk*[.62,.56,.52][i],rk*[.58,.52,.46][i],k=.005,mat=SKIN)
        # claw: grows from the back of the tip and hooks down
        d=nrm(P_[3]-P_[2]);n_=nrm(bk_-d*(bk_@d));ln=.030 if f!='pinky' else .024;c=[P_[3]-d*.010+n_*rk*.30,P_[3]+d*ln*.30+n_*rk*.34,P_[3]+d*ln*.68+n_*rk*.02,P_[3]+d*ln-n_*rk*.62];S.chain(c,[rk*.40,rk*.36,rk*.23,.0006],k=.0012,mat=CLAW);claws.append(c)
    # ---- leg
    kn_=j('calf_l');an=j('foot_l');lr=limb(['thigh_l','calf_l','foot_l']);fr=np.array([0,-1.,0])
    def L_(a,b):
        ax=nrm(b-a);e1=nrm(fr-ax*(fr@ax));e2=np.cross(e1,ax);e2=e2 if e2[0]>0 else -e2;return lambda t,th_,push=0.:lr.out(a+(b-a)*t,e1*np.cos(np.radians(th_))+e2*np.sin(np.radians(th_)),push)
    TH=L_(th,kn_);SH=L_(kn_,an)
    for a0,a1,r in((8,4,.0105),(38,30,.0095),(68,48,.0092),(-28,-34,.0095),(-62,-58,.0085),(100,88,.0065),(150,135,.0088),(180,176,.009),(212,222,.0088),(-100,-92,.0072)):
        S.chain(([th+[-.012,.0,-.03],th*.86+kn_*.14+[-.006,.006,0],TH(.255,a0,-r*1.25)] if abs(a0)>90 else [TH(.03,a0,-r*2.6),TH(.15,a0,-r*1.0)])+[TH(.34,(a0*2+a1)/3,-r*.45),TH(.56,(a0+a1*2)/3,-r*.4),TH(.76,a1,-r*.55),TH(.93,a1*.8 if abs(a1)<90 else a1,-r*.55)],[r*.5,r*.8,r,r,r*.75,r*.45],k=.012,mat=SKIN)
    pt=lr.out(kn_+[0,0,.014],fr,.0035);S.ell(pt,[.0205,.0105,.0235],k=.009,mat=SKIN)
    for sx in(1,-1):S.ell(lr.out(kn_+[0,.004,.020],[sx,0,0],-.0095),[.013,.021,.020],k=.022,mat=SKIN);S.ell(lr.out(kn_+[0,-.002,-.024],[sx,0,0],-.0085),[.012,.018,.013],k=.020,mat=SKIN);S.ell(lr.out(kn_+[0,0,-.004],[sx*.7,-1,0],.003),[.0055,.0055,.010],k=.012,op=1,mat=SKIN)
    tb=lr.out(kn_+[0,0,-.048],fr,.0035);S.cap(pt+[0,0,-.018],tb,.0062,.0068,k=.007,mat=SKIN);S.ell(tb,[.010,.008,.013],k=.010,mat=SKIN)
    S.chain([tb]+[SH(t,-4-10*t,.0008) for t in(.2,.34,.48,.62,.76,.88)],[.0075,.0062,.0058,.0056,.0054,.0055,.006],k=.007,mat=SKIN)
    mm_=lr.out(an+[0,-.008,.008],[-1,0,0],-.006);lm=lr.out(an+[0,.010,-.008],[1,0,0],-.0055);S.ell(mm_,[.010,.0145,.017],k=.016,mat=SKIN);S.ell(lm,[.0092,.013,.019],k=.016,mat=SKIN)
    fh=lr.out(kn_+[0,.014,-.038],[1,0,0],-.0055);S.ell(fh,[.009,.011,.013],k=.015,mat=SKIN);S.chain([fh,SH(.4,84,-.002),SH(.72,92,-.0005),lm],[.006,.0045,.0048,.0065],k=.010,mat=SKIN)
    for a,r,e in((158,.0115,.40),(204,.012,.44),(120,.007,.55),(-96,.0068,.55),(40,.0062,.66)):S.chain([SH(.04,a,-r*.7),SH(.17,a,-r*.35),SH(.29,a,-r*.4),SH(e,a*.5+90 if a>90 else a,-.005)],[r*.7,r,r*.85,r*.4],k=.011,mat=SKIN)
    hl=an+np.array([.002,.050,-.050]);S.chain([SH(.46,180,-.006),SH(.66,180,-.001),SH(.84,180,.002),hl+[0,.004,.022]],[.008,.0062,.006,.009],k=.009,mat=SKIN);S.ell(hl,[.019,.019,.022],k=.014,mat=SKIN)
    for sx in(1,-1):S.ell(an+[sx*.020,.030,.018],[.006,.011,.028],k=.014,op=1,mat=SKIN)
    # foot: cords and joints to every toe
    ft=Rays(V,T[(W[:,[iw['foot_l'],iw['ball_l']]].sum(1)[T]>.5).all(1)]);Vw=m.world();toes=[]
    ank=ft.inn(an+[0,-.045,0],[0,-.35,1],-.002)
    for t in range(1,6):
        n=3 if t==1 else 4;P_=[m.move(Vw[list(m.groups[f'joint-l-toe-{t}-{i}'])].mean(0),'ball_l') for i in range(1,n+1)];r_=[.0125,.0088,.0084,.008,.0078][t-1];d=nrm(P_[-1]-P_[0]);u_=np.array([0,0,1.])
        mt=ft.inn((ank+P_[0])/2+[0,0,-.02],u_,-.0022);S.chain([ank+[(t-2.6)*.004,0,0],mt,P_[0]+u_*r_*.72],[.0030,.0032,.0036],k=.0065,mat=SKIN)
        S.chain([an*.45+P_[0]*.55+[0,0,.004],P_[0]],[r_*.55,r_*.75],k=.010,mat=SKIN);S.ell(P_[0]+u_*.001,[r_*1.08,r_*1.1,r_*1.02],k=.008,mat=SKIN)
        for i in range(1,n-1):S.ell(P_[i]+u_*.0016,np.array([1,1,.95])*r_*.86,k=.006,mat=SKIN)
        for i in range(n-1):S.cap(P_[i],P_[i+1],r_*.66,r_*.6,k=.006,mat=SKIN)
        e=nrm(P_[-1]-P_[-2]);e=nrm(e*[1,1,.3]);ln=[.026,.021,.020,.018,.016][t-1];c=[P_[-1]-e*.010+u_*r_*.38,P_[-1]+e*ln*.35+u_*r_*.30,P_[-1]+e*ln*.72-u_*r_*.12,P_[-1]+e*ln-u_*r_*.72];S.chain(c,[r_*.46,r_*.40,r_*.25,.0007],k=.0012,mat=CLAW);toes.append(c);D_z=c
    jt=None;q1=m.move(Vw[list(m.groups['joint-l-toe-1-1'])].mean(0),'ball_l');q5=m.move(Vw[list(m.groups['joint-l-toe-5-1'])].mean(0),'ball_l');S.tri(ank+[0,.006,-.0095],q1+[-.002,.012,.002],q5+[.002,.012,.003],.0088,k=.014,mat=SKIN)
    return dict(m=m,V0=V0,V=V,T=T,W=W,J=J,S=S,por=por,SK=SK,jt=jt,ft=ft,claws=claws,toes=toes,an=an,frames=dict(wr=wr,pl=pl,rad=rad))
def place(ps,s,R,t):
    ps=ps.copy();R=np.asarray(R,float)
    for i in range(len(ps)):
        p=ps[i];ty=p['type'];w=lambda q:(R@(q*s)+t)
        if ty in(1,3):
            M=p['m'].reshape(3,3)@R.T;p['m']=M.ravel();p['a']=w(p['a'].astype(float));p['b']=p['b']*s;P_=p['a'][None];e=np.abs(M.T)@p['b'] if ty==3 else np.sqrt((M.T**2)@(p['b']**2))
        else:
            for f in('a','b')+(('c',) if ty==2 else ()):p[f]=w(p[f].astype(float))
            P_=np.stack([p[f] for f in('a','b')+(('c',) if ty==2 else ())]);e=max(p['r1'],p['r2'])*s
        p['r1']*=s;p['r2']*=s;p['k']*=s;p['lo']=P_.min(0)-e;p['hi']=P_.max(0)+e
    return ps
def full():
    D=build();a=D['S'].arr();S=skull();b=S.arr();g=b['pad']>0;b['pad'][g]+=a['pad'].max()+1;D['nbody']=len(a);D['skull']=S
    D['ps']=np.concatenate([a,place(b,D['SK'],rotx(6),D['por'])]);D['Vs'],D['Ts']=smooth(D['V'],D['T'],2);D['F']=Field(D['Vs'],D['Ts']);return D
if __name__=='__main__':
    import time,pickle;t=time.time();D=full();F=D['F'];ps=D['ps'];nb=D['nbody'];out={}
    nc=ps[(ps['mat']!=CLAW)]
    V,T=F.mesh(nc,D['V'].min(0)-.05,D['V'].max(0)+.12,.0019);out['all']=(V,T);print('all',len(V),len(T),round(time.time()-t))
    J=D['J'];f=[];vb=lambda V,T,lo,hi:0
    han=[J[k][0] for k in J if k.endswith('_l') and any(q in k for q in('hand','index','middle','ring','pinky','thumb'))]+[J[k][1] for k in J if k.endswith('_03_l')];foo=[J['foot_l'][0],J['ball_l'][1]]
    for nm,P_,pad in(('hand',han,.035),('foot',foo,.07)):
        P_=np.array(P_);V,T=F.mesh(nc,P_.min(0)-pad,P_.max(0)+pad,.0011);out[nm]=(V,T);print(nm,len(V),round(time.time()-t))
    H=Field();hp=ps[nb:];V,T=H.mesh(hp,hp['lo'].min(0)-.01,hp['hi'].max(0)+.01,.00095);out['skull']=(V,T);print('skull',len(V),round(time.time()-t))
    C=Field();cp=ps[(ps['mat']==CLAW)&(ps['a'][:,0]>0)];V,T=C.mesh(cp,cp['lo'].min(0)-.01,cp['hi'].max(0)+.01,.0008,B=16);out['claw']=(V,T);print('claw',len(V),round(time.time()-t))
    D.pop('F');m=D.pop('m');D['F0']=m.F;D['S']=None;D['skull']=None;D['jt']=None;D['ft']=None;pickle.dump((D,out),open('high.pkl','wb'))
    V,T=out['all'];np.savez('m0.npz',V=V,T=T);sheet([shot(V,T,a,3,h=2.05,W=640,H=1100,ao=16) for a in(0,45,90,180)],'m0.jpg',88)
