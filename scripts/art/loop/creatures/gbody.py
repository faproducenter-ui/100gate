from body import *;from rigm import Rig,qe,qax,qmul,qrot
G_CFG={'neck_01':(1.12,.95,0),'upperarm':(1.05,1,0),'lowerarm':(1.10,1,0),'hand':(1.12,1.0,0),'thigh':(1.03,1,0),'calf':(1.05,1,0),'head':(.97,.97,0)}
for f in('index','middle','ring','pinky'):
    for i in(1,2,3):G_CFG[f'{f}_0{i}']=(1.16,.97,0)
G_SH={'hand':.0008,'thumb_01':.0006}
def ghost_body():
    m,V0,V,T,W,J=base_body(G_CFG,[('macrodetails/caucasian-male-old',.6),('macrodetails/caucasian-male-young',.4),('macrodetails/universal-male-old-minmuscle-minweight',.55),('macrodetails/universal-male-young-averagemuscle-averageweight',.45)],G_SH)
    V=V0;par={b:m.rig()[b]['parent'] or None for b in ORDER};names=[b for b in ORDER if b!='Root'];par['pelvis']=None
    W=W[:,1:];R=Rig(names,par,{b:J[b][0] for b in names});fj=lambda b:J[b][0]
    # slumped: weight on one leg, head hangs, arms down
    R.turn('spine_01',qe(4,0,0));R.turn('spine_02',qe(6,0,1));R.turn('spine_03',qe(9,1.5,-1));R.turn('neck_01',qe(12,2,0));R.turn('head',qe(16,7,-5))
    for s,x in(('l',1),('r',-1)):
        R.turn(f'clavicle_{s}',qe(0,x*7,0));R.aim(f'upperarm_{s}',f'lowerarm_{s}',[x*(.37 if x>0 else .39),.05 if x>0 else .01,-1],0);R.aim(f'lowerarm_{s}',f'hand_{s}',[x*(.06 if x>0 else .12),-.24 if x>0 else -.16,-1],-x*28)
        R.aim(f'hand_{s}',f'middle_01_{s}',[x*.05,-.18,-1],0)
        for i,f in enumerate(('index','middle','ring','pinky')):
            h=nrm(np.cross(fj(f'index_01_{s}')-fj(f'hand_{s}'),fj(f'pinky_01_{s}')-fj(f'hand_{s}')));fd=nrm(fj(f'{f}_02_{s}')-fj(f'{f}_01_{s}'));hg=nrm(np.cross(h,fd))
            for k,a in((1,8+3*i),(2,14+3*i),(3,9)):R.turn(f'{f}_0{k}_{s}',qax(hg,(a)*(1 if x>0 else -1)))
    for s,x,f in(('l',1,-.055),('r',-1,.03)):R.aim(f'thigh_{s}',f'calf_{s}',[x*.035,f,-1],0);R.aim(f'calf_{s}',f'foot_{s}',[x*.02,.045 if x>0 else .06,-1],0);R.world(f'foot_{s}',qe(0,0,x*9))
    P=R.skin(V,W);JJ={b:R.w[b].copy() for b in names};tip={}
    M=R.mats()
    for b in names:tip[b]=M[b][0]@J[b][1]+M[b][1]
    z=P[:,2].min();P[:,2]-=z
    for d in(JJ,tip):
        for k in d:d[k]=d[k]-[0,0,z]
    return m,P,T,W,names,par,JJ,tip
if __name__=='__main__':
    m,P,T,W,names,par,J,tip=ghost_body();print(P.min(0),P.max(0));sheet([shot(P,T,a,4,h=2.0,W=480,H=900) for a in(0,45,90,180)],'g0.jpg');cv2.imwrite('g0h.jpg',np.hstack([shot(P,T,a,4,center=J['middle_01_l'],h=.42,W=520,H=520) for a in(20,90,200)]))
