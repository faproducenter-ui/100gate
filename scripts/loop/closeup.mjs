// Every small thing and every table top from 30-40 cm: in front, from the side, from below (what lies on a table: from the level of the table).
// node scripts/loop/closeup.mjs <folder> [?engine=lite] [names,...]   one picture per thing, three views in a row; the dev server must be running.
import {launch,open} from './lib.mjs';import {mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';import {spawnSync} from 'node:child_process';import {join} from 'node:path';import {tmpdir} from 'node:os';
const [dir,query='',only='']=process.argv.slice(2);mkdirSync(dir,{recursive:true});
const b=await launch('strong'),{page,errors}=await open(b,{quality:process.env.QUALITY??'high',query,width:960,height:720});
const all=await page.evaluate(async only=>{window.requestAnimationFrame=()=>0;const w=window.zone.w,V=w.cam.position.constructor;w.auto=1e9;w.wi=0;for(let i=0;i<40;i++)w.weather(5);w.setPower(true,true);{const no=()=>{};for(let i=0;i<240;i++)w.physics(1/60,{step:no,land:no,jump:no,hit:no});}for(let i=0;i<60;i++)w.lightStreet?.(1/30);
  const Y0=.12,FH=3.5,inn=(lx,ly,lz)=>new V(54-lz,ly,lx+4),list={},T=w.items.take;
  // what is seen: the middle of the drawn thing, its front direction
  const lie=(k,ry,d=.34)=>{const o=T[k];o.updateWorldMatrix(true,true);const c=o.position.clone(),f=new V(Math.sin(ry),0,Math.cos(ry)),s=new V(f.z,0,-f.x);
    list[k]=[[c.clone().addScaledVector(f,d*.72).setY(c.y+d*.70),c],[c.clone().addScaledVector(s,d*.80).setY(c.y+d*.5),c],[c.clone().addScaledVector(f,d*.98).setY(c.y+.045),c]]};
  lie('fuse',.25);for(const [k,ry] of[['battery1',.05],['battery2',1.57],['battery3',Math.PI/2+.0],['tape1',.5],['tape2',.9],['tape3',1.1],['tape5',-.3],['tape4',.4],['tape6',.9]])lie(k,ry,.32);
  // cassette 2 lies under a bench: seen from its open side, below the seat
  {const c=T.tape2.position.clone(),at=(ry,d,h)=>[c.clone().add(new V(Math.sin(ry)*d,h,Math.cos(ry)*d)),c];list.tape2=[at(2.47,.30,.20),at(1.95,.30,.14),at(2.47,.34,.06)]}
  {const c=T.switchKey.position.clone();c.y-=.045;const ry=.12,f=new V(Math.sin(ry),0,Math.cos(ry)),s=new V(f.z,0,-f.x);list.switchKey=[[c.clone().addScaledVector(f,.32),c],[c.clone().addScaledVector(s,.27).addScaledVector(f,.14),c],[c.clone().addScaledVector(f,.20).setY(c.y-.25),c]]}
  // what is left when the key is taken; the fuse in its clips
  list.hook=[list.switchKey[0],list.switchKey[1],list.switchKey[2]].map(([e,t])=>[e.clone().setY(e.y+.055),t.clone().setY(t.y+.055)]);
  {const o=w.inn.fuse;o.updateWorldMatrix(true,true);const c=new V().setFromMatrixPosition(o.matrixWorld),f=new V(0,0,1).transformDirection(o.parent.matrixWorld),q=new V(f.z,0,-f.x);list.socket=[[c.clone().addScaledVector(f,.42),c],[c.clone().addScaledVector(q,.24).addScaledVector(f,.26),c],[c.clone().addScaledVector(f,.24).setY(c.y-.28),c]]}
  // a table: the middle of its near edge, the direction to the one who stands at it
  const table=(k,p,fx,fz)=>{const f=new V(fx,0,fz).normalize(),s=new V(f.z,0,-f.x),e=p.clone();list[k]=[[e.clone().addScaledVector(f,.20).setY(e.y+.30),e.clone().addScaledVector(f,-.12)],[e.clone().addScaledVector(s,.32).addScaledVector(f,.10).setY(e.y+.12),e.clone()],[e.clone().addScaledVector(f,.26).setY(e.y-.24),e.clone()]]};
  const r=.25,B=(x,y,z)=>new V(19.4+x*Math.cos(r)+z*Math.sin(r),w.items.spots.fuse.y-1.066+y,-1.3-x*Math.sin(r)+z*Math.cos(r));table('booth',B(-.25,1.0325,.73),Math.sin(r),Math.cos(r));
  const D=w.con.root?null:null;{const cx=55.8,cz=-7.7,top=.12+3.5,s=-1,ry=.52,x=cx+s*3.35,z=cz+.75,q=(px,pz)=>new V(x+px*Math.cos(ry)+pz*Math.sin(ry),top+.7625,z-px*Math.sin(ry)+pz*Math.cos(ry));table('sidedesk',q(.2,.40),Math.sin(ry),Math.cos(ry))}
  // furniture of the institute stands in the house's own axes: world x=54-lz, z=lx+4
  const dir=(lx,lz)=>[-lz,lx],H=(x,y,z,ry,px,pz)=>{const lx=x+px*Math.cos(ry)+pz*Math.sin(ry),lz=z-px*Math.sin(ry)+pz*Math.cos(ry);return[inn(lx,y,lz),...dir(Math.sin(ry),Math.cos(ry))]};
  table('desk',...H(-7.2,Y0+.7625,2.9,Math.PI*1.5,.0,.36));table('canteen',...H(-21.5,Y0+.76,1.4,.05,.55,.375));table('workbench',...H(-9.4,Y0+.7625,-8.2,0,.5,.36));
  const out={};for(const k in list){if(only&&!only.split(',').includes(k))continue;out[k]=[];w.inn.fuse.visible=k==='socket';T.switchKey.visible=k!=='hook';for(const [e,t] of list[k]){for(let i=0;i<36;i++)w.render(1/60,{torch:.05,shot:c=>{c.position.copy(e);c.lookAt(t);},fov:52,cut:i===0});out[k].push(w.canvas.toDataURL('image/jpeg',.93));await new Promise(q=>setTimeout(q,0));}}return out;},only);
await b.close();const tmp=mkdtempSync(join(tmpdir(),'close-'));let bad=0;
for(const k in all){all[k].forEach((s,i)=>writeFileSync(join(tmp,`${k}-${i}.jpg`),Buffer.from(s.split(',')[1],'base64')));const r=spawnSync('ffmpeg',['-v','error','-y','-framerate','1','-i',join(tmp,`${k}-%d.jpg`),'-vf','scale=800:-2,tile=3x1','-frames:v','1','-q:v','3',join(dir,k+'.jpg')],{stdio:'inherit'});bad+=r.status?1:0;}
rmSync(tmp,{recursive:true,force:true});console.log(`${Object.keys(all).length} things in ${dir}; errors ${errors.length} ${errors.slice(0,2).join(' | ').slice(0,300)}`);process.exit(bad||errors.length?1:0);
