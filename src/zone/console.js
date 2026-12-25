import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {canvasTex,rng} from './engine/util.js';
import {LITE,patch} from './engine/mats.js';
import {tex} from './wood.js';
import {boxes,inHouse,FH,Y0} from './build.js';

/** The control room's furniture: the operator's desk with four live flat panels, the board on the wall, side desks and cabinets. World coordinates. */
export const FLOOR=Y0+FH;
export const DESK={x:55.8,z:-7.7,top:FLOOR+.76};
/** middle of the main screen and its size: a flat 16:10 panel */
export const SCREEN={x:DESK.x,y:DESK.top+.315,z:DESK.z-.14,w:.608,h:.38};
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const std=p=>new THREE.MeshStandardMaterial({roughness:.7,metalness:0,...p});
/** Painted, moulded and sewn surfaces of the furniture. Everything on them is as sharp as a scratch: aQ (sharpen) is the place on the thing in metres and its rubbed edge, so nothing is stretched or repeats
 * from one thing to the next. kind: 'paint' over steel, chipped to it; 'plastic', polished on the edges; 'leather', cracked; 'tick', the striped cloth of a mattress. dust: how much lies on top. */
const SKIN={
 paint:`float k=nA.r*.40+nB.g*.36+nC.b*.24+aE*.12; float chip=smoothstep(.645,.655,k),halo=smoothstep(.595,.645,k); vec3 fe=mix(vec3(.17,.16,.15)*(.7+.6*nC.r),vec3(.11,.048,.022)*(.5+nB.r),smoothstep(.42,.60,nB.b*.6+nC.r*.4));
  c*=mix(.86,1.06,nA.g)*mix(.93,1.05,nB.r); c=mix(c,c*vec3(.66,.52,.42),halo*.6); c=mix(c,c*1.5+.03,sc*.55); c=mix(c,fe,chip); r=mix(r+.18*(nB.b-.5)-.08*sc,.82,chip); h=(1.-chip)*.9+nF.g*.10;`,
 plastic:`c*=mix(.84,1.08,nB.r)*mix(.95,1.05,nF.r); c=mix(c,c*1.8+.018,clamp(sc*.65+aE*.40*(.4+nC.g),0.,1.)); r=clamp(r+.22*(nB.g-.5)+.10*(nF.r-.5)-.18*aE+.10*sc,.12,1.); float gr=smoothstep(.50,.62,nB.b*.45+nA.b*.35+nC.b*.20); c+=vec3(.017,.015,.011)*gr; c*=1.-.18*gr; h=nF.g*.35;`,
 leather:`float cr=min(abs(nC.r-.5),abs(nC.g-.5)*1.2); float cx=smoothstep(.030,.004,cr)*smoothstep(.40,.58,nB.r); c*=mix(.80,1.15,nB.g); c=mix(c,vec3(.075,.060,.045),clamp(cx*.55+aE*.35*nC.b+sc*.25,0.,1.)); r=clamp(r+.25*(nB.r-.5)+cx*.35,.2,1.); h=(1.-cx)*.8+nF.r*.45;`,
 tick:`float w=max(fwidth(P2.x),1e-5),s1=abs(fract(P2.x/.055)-.5)*.055,s2=abs(fract(P2.x/.055+.5)-.5)*.055; float st=smoothstep(.0085+w,.0085,s1)*.85+smoothstep(.0016+w,.0016,s2)*.7; c=mix(vec3(.36,.335,.27),vec3(.10,.115,.16),clamp(st,0.,1.)); float th=(sin(P2.x*5200.)+sin(P2.y*5200.))*.25*smoothstep(.0008,.0002,w); c*=1.+th*.5; float so=smoothstep(.50,.53,nA.r*.55+nB.r*.35+nC.r*.10),rim=so*(1.-smoothstep(.53,.60,nA.r*.55+nB.r*.35+nC.r*.10)); c=mix(c,c*vec3(.52,.40,.26),so*.6+rim*.4); c*=mix(.75,1.05,nB.g); r=.95; h=th+nC.g*.8;`};
export const dusty=(color,rough=.6,dust=.35,kind='paint')=>{const m=patch(std({color,roughness:rough}),{uniforms:{uDu:{value:new THREE.Vector2(rough,dust)},tS:{value:tex('veneer_arm'+(LITE?'_1k':''))}},vhead:'attribute vec3 aQ; varying vec3 vQ;',vert:'vQ=aQ;',head:'uniform vec2 uDu; uniform sampler2D tS; varying vec3 vQ;',color:`
  vec2 P2=vQ.xy; float aE=vQ.z,r=uDu.x,h=0.; vec4 nA=texture(uNoise,P2*.62),nB=texture(uNoise,P2*3.1+.4),nC=texture(uNoise,P2*7.3+.2),nF=texture(uNoise,P2*31.); float sc=texture(tS,P2.yx*1.3).r; vec3 c=diffuseColor.rgb;
  ${SKIN[kind]}
  float du=smoothstep(.38,.62,nA.g*.4+nB.r*.35+nC.g*.25)*smoothstep(.55,.95,WN.y)*uDu.y; c=mix(c,vec3(.27,.25,.21)*(.8+.4*nF.b),du*.75); gRough=mix(r,.95,du); diffuseColor.rgb=c;`,
  normal:`{ float hh=h*${kind==='paint'?'.00022':kind==='plastic'?'.00006':'.00030'}; vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx); float dt=dot(sx,r1); vec3 g=sign(dt)*(dFdx(hh)*r1+dFdy(hh)*r2); normal=normalize(abs(dt)*normal-g*smoothstep(3.,.8,length(vViewPosition))); }`,wetK:0});m.userData.skin=1;return m};
/** gives every thing with such a surface its aQ, before things are merged: each side is laid flat by itself, no two things alike */
export function sharpen(scene){let seed=0;const done=new Set;scene.traverse(o=>{if(!o.isMesh||!o.material?.userData?.skin||done.has(o.geometry)&&o.geometry.attributes.aQ)return;
 let g=o.geometry;if(g.attributes.aQ)return;const p=g.attributes.position,n=g.attributes.normal,ix=g.index,q=new Float32Array(p.count*3),round=/RoundedBox/.test(g.type)||g.type==='BoxGeometry'&&g.parameters?.radius,ox=(++seed*.618)%1,oy=(seed*.377)%1;
 const lay=(i,x,y,z)=>{const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i);const [u,v]=y>=x&&y>=z?[X,Z]:x>=z?[Z,Y]:[X,Y];q[i*3]=u+ox;q[i*3+1]=v+oy;q[i*3+2]=round?Math.min(1,Math.max(0,(1-Math.max(Math.abs(n.getX(i)),Math.abs(n.getY(i)),Math.abs(n.getZ(i))))/.2)):0};
 if(ix)for(let i=0;i<p.count;i++)lay(i,Math.abs(n.getX(i)),Math.abs(n.getY(i)),Math.abs(n.getZ(i)));
 else for(let i=0;i<p.count;i+=3){const s=f=>Math.abs(f.call(n,i)+f.call(n,i+1)+f.call(n,i+2)),x=s(n.getX),y=s(n.getY),z=s(n.getZ);for(let k=0;k<3;k++)lay(i+k,x,y,z)}
 g.setAttribute('aQ',new THREE.BufferAttribute(q,3));done.add(g)})}

const rr=(w,h,r,Sh=THREE.Shape)=>{const s=new Sh,x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s};
const mesh=(g,m,o={})=>{const q=new THREE.Mesh(g,m);q.castShadow=o.cast!==false;q.receiveShadow=true;return q};

/** The picture on a flat panel: a canvas (and a live camera inside a window of it), a cursor, a little of the room on the glass. Off: dark glass. */
export function screenMaterial(tex,w,h){return new THREE.ShaderMaterial({uniforms:{t:{value:tex},cam:{value:null},rect:{value:new THREE.Vector4(0,0,0,0)},cur:{value:new THREE.Vector3(.5,.5,0)},on:{value:0},gain:{value:1},time:{value:0},res:{value:new THREE.Vector2(w,h)},noise:{value:0}},
 vertexShader:'varying vec2 u;varying vec3 n,v;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=-p.xyz;gl_Position=projectionMatrix*p;}',
 fragmentShader:`varying vec2 u;varying vec3 n,v;uniform sampler2D t,cam;uniform vec4 rect;uniform vec3 cur;uniform float on,gain,time,noise;uniform vec2 res;
 float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
 bool arrow(vec2 p){if(p.x<0.||p.y<0.)return false;bool head=p.x<=p.y*.72&&p.y<=15.-max(0.,p.x)*.42;bool tail=p.y>10.&&p.y<20.&&abs(p.x-(p.y-8.)*.46)<1.7;return head||tail;}
 void main(){vec2 q=u;float lit=smoothstep(.12,.75,on),f=max(dot(normalize(n),normalize(v)),0.);vec3 col=vec3(0.);
  if(on>.01){q.x+=noise*(h(vec2(floor(q.y*200.),floor(time*30.)))-.5)*.05;vec4 a4=texture2D(t,q);vec3 a=a4.rgb;
   if(rect.z>0.&&q.x>rect.x&&q.x<rect.x+rect.z&&q.y>rect.y&&q.y<rect.y+rect.w){vec2 k=(q-rect.xy)/rect.zw;vec3 b=texture2D(cam,k).rgb;float l=dot(b,vec3(.3,.59,.11));l=pow(clamp(l*1.7,0.,1.),.78);l+=(h(floor(k*vec2(320.,240.))+floor(time*14.))-.5)*.085;l*=.92+.08*step(.5,fract(k.y*120.));l+=.05*smoothstep(.05,0.,abs(fract(k.y+time*.09)-.5));vec3 g=vec3(l*.86,l*.95,l*.97);a=mix(g,a,a4.a);}
   if(cur.z>.5){vec2 d=(vec2(q.x,1.-q.y)-vec2(cur.x,1.-cur.y))*res/1.15;if(arrow(d))a=vec3(.96);else if(arrow(d+vec2(1.3,0.))||arrow(d-vec2(1.3,0.))||arrow(d+vec2(0.,1.3))||arrow(d-vec2(0.,1.3)))a=vec3(.01);}
   col=(a+vec3(.0035,.0045,.0055))*lit*mix(.62,1.,pow(f,.7));}
  float fr=pow(1.-f,4.);col+=vec3(.006,.007,.008)+vec3(.035,.04,.045)*fr;gl_FragColor=vec4(col*gain,1.);}`})}

/** One flat monitor on its foot. w,h: the lit part; b: the frame's width; chin: the lower edge; the middle of the picture is the root's origin,
 * facing +z. drop: how far below the middle the desk is (0: hung on an arm, no foot). tilt: only the panel leans, the foot stands straight. */
function monitor(M,{w,h,b,chin,tilt=0,drop=0},tex,shell,sign){const g=new THREE.Group,p=new THREE.Group,W=w+2*b,H=h+b+chin,dy=(b-chin)/2;p.rotation.x=tilt;g.add(p);
 const fr=rr(W,H,.007);fr.holes.push(new THREE.Path(rr(w,h,.0015,THREE.Path).getPoints(3).map(q=>new THREE.Vector2(q.x,q.y-dy))));
 const bez=new THREE.ExtrudeGeometry(fr,{depth:.016,bevelEnabled:true,bevelSize:.0014,bevelThickness:.0014,bevelSegments:2,curveSegments:5});bez.translate(0,dy,-.0125);p.add(mesh(bez,shell));
 const back=new RoundedBoxGeometry(W*.985,H*.98,.014,2,.005).translate(0,dy,-.0185),hump=new RoundedBoxGeometry(W*.56,H*.52,.030,3,.012).translate(0,dy-.01,-.038);p.add(mesh(back,shell),mesh(hump,shell));
 const vents=[];for(let i=0;i<14;i++)vents.push(new THREE.BoxGeometry(.005,H*.10,.002).translate((i-6.5)*.012,dy+H*.36,-.0262));p.add(mesh(mergeGeometries(vents),M.black,{cast:false}));
 const img=tex.image,mat=screenMaterial(tex,img.width,img.height),s=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);s.position.z=.0006;s.userData.noVis=true;p.add(s);
 const led=new THREE.Mesh(new THREE.PlaneGeometry(.007,.0018),new THREE.MeshBasicMaterial({color:0x102010}));led.position.set(W/2-b-.012,-h/2-chin*.55,.0054);p.add(led);
 if(sign){const t=canvasTex(256,40,(c,cw,ch)=>{c.clearRect(0,0,cw,ch);c.fillStyle='rgba(205,212,214,.8)';c.font='600 21px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(sign,cw/2,ch/2)}),l=new THREE.Mesh(new THREE.PlaneGeometry(.10,.0156),patch(std({map:t,transparent:true,depthWrite:false}),{wetK:0}));l.position.set(0,-h/2-chin*.52,.0055);l.userData.noVis=true;p.add(l)}
 if(drop){const neck=mesh(new RoundedBoxGeometry(.062,drop-.02,.018,2,.005),shell);neck.position.set(0,-drop/2+.0,-.072);g.add(neck);const arm=mesh(new RoundedBoxGeometry(.058,.058,.034,2,.006),shell);arm.position.set(0,dy-.01,-.063);g.add(arm);const foot=mesh(new RoundedBoxGeometry(Math.min(.25,W*.5),.010,.185,3,.0045),shell);foot.position.set(0,-drop+.0052,-.035);g.add(foot)}
 return {root:g,panel:p,screen:s,mat,led,W,H}}

/** Keyboard with real caps and Russian letters: low and black. */
function keyboard(M,shell){const g=new THREE.Group;const base=mesh(new RoundedBoxGeometry(.46,.013,.165,3,.0045),shell);base.position.y=.0085;g.add(base);
 const rows=[['Esc','F1','F2','F3','F4','F5','F6','F7','F8','F9','F10','F11','F12'],['Ё','1','2','3','4','5','6','7','8','9','0','-','=','←'],['Tab','Й','Ц','У','К','Е','Н','Г','Ш','Щ','З','Х','Ъ'],['Caps','Ф','Ы','В','А','П','Р','О','Л','Д','Ж','Э','Ввод'],['Shift','Я','Ч','С','М','И','Т','Ь','Б','Ю','.','Shift'],['Ctrl','Alt','','Alt','Ctrl']];
 const caps=[],lab=[];rows.forEach((r,j)=>{let x=-.216;const z=-.062+j*.0245;const wide={Tab:1.45,Caps:1.7,Shift:2.05,Ввод:2.0,'←':1.9,Ctrl:1.5,Alt:1.3,'':7.6,Esc:1};const sum=r.reduce((a,k)=>a+(wide[k]||1),0),u=.345/Math.max(sum,.01);r.forEach(k=>{const w=(wide[k]||1)*u;const c=new RoundedBoxGeometry(w-.0032,.007,.0205,2,.0018);c.translate(x+w/2,.0178,z);caps.push(c);lab.push([k,x+w/2,z]);x+=w})});
 for(let i=0;i<4;i++)for(let k=0;k<4;k++){const c=new RoundedBoxGeometry(.0195,.007,.0205,2,.0018);c.translate(.148+k*.0235,.0178,-.0375+i*.0245);caps.push(c);lab.push([['789+','456-','123=','0 . '][i][k],.148+k*.0235,-.0375+i*.0245])}
 g.add(mesh(mergeGeometries(caps),M.key));
 const t=canvasTex(1024,368,(c,w,h)=>{c.clearRect(0,0,w,h);c.fillStyle='rgba(206,212,212,.85)';c.textAlign='center';c.textBaseline='middle';for(const [k,x,z] of lab){c.font=`${k.length>1?15:24}px Arial`;c.fillText(k,(x+.23)/.46*w,(z+.0825)/.165*h)}});
 const l=new THREE.Mesh(new THREE.PlaneGeometry(.46,.165).rotateX(-Math.PI/2),patch(std({map:t,transparent:true,roughness:.8,depthWrite:false}),{wetK:0}));l.position.y=.0216;l.userData.noVis=true;g.add(l);return g}
function mouse(M,shell){const g=new THREE.SphereGeometry(1,24,16),p=g.attributes.position;for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);y=Math.max(y,-.15);const s=.031*(1-.12*z*z);p.setXYZ(i,x*s,(y+.15)*.030*(1-.25*Math.max(0,-z)),z*.054)}g.computeVertexNormals();const o=new THREE.Group;o.add(mesh(g,shell));const b=mesh(new RoundedBoxGeometry(.0015,.004,.040,1,.0006),M.black,{cast:false});b.position.set(0,.0265,-.030);b.rotation.x=.38;o.add(b);return o}
const cable=(pts,r,m)=>mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>V(...p))),40,r,7),m);

export function buildConsole(M,scene,P,loop,tex){
 const out={screens:[],lamps:[],glow:[]};const root=new THREE.Group;scene.add(root);
 M.black=dusty(0x141513,.55,.25,'plastic');M.key=dusty(0x202225,.62,.10,'plastic');M.frame=dusty(0x101214,.42,.10,'plastic');M.silver=dusty(0x9aa1a6,.38,.12,'plastic');M.navy=dusty(0x18243f,.42,.12,'plastic');M.top=dusty(0x3b4042,.50,.12);M.beige=dusty(0x9f9a84,.5,.35);M.desk=dusty(0x5d665c,.50,.3);M.chrome=dusty(0x8b8d8a,.32,.2,'plastic');M.leather=dusty(0x1f1d1a,.5,.12,'leather');
 const add=(g,m,x,y,z,ry=0,rx=0)=>{const o=g.isObject3D?g:mesh(g,m);o.position.set(x,y,z);o.rotation.set(rx,ry,0,'YXZ');root.add(o);return o};
 const solid=(x,y,z,hx,hy,hz,ry=0,s)=>boxes.push({p:[x,y,z],h:[hx,hy,hz],q:new THREE.Quaternion().setFromAxisAngle(V(0,1,0),ry),s});
 const {x:cx,z:cz,top}=DESK,fy=FLOOR;
 // --- the operator's desk: two pedestals and a long plain top
 const box=(w,h,d,r=.006)=>new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/3,h/3,d/3));
 add(box(3.9,.036,.98,.008),M.top,cx,top-.018,cz);add(box(3.80,.09,.86),M.desk,cx,top-.081,cz-.01);
 for(const s of[-1,1]){add(box(.62,.634,.82),M.desk,cx+s*1.55,fy+.317,cz-.01);for(let i=0;i<3;i++){add(box(.55,.185,.012),M.desk,cx+s*1.55,fy+.12+i*.2,cz+.406);add(box(.13,.014,.016,.004),M.chrome,cx+s*1.55,fy+.165+i*.2,cz+.418)}}
 add(box(2.48,.56,.03),M.desk,cx,fy+.354,cz-.40);solid(cx,fy+.38,cz,1.95,.38,.49);
 // --- monitors: a black one in the middle, two silver ones turned to the operator, a blue one hung above
 const mon=(id,o,x,y,z,ry,shell,sign)=>{const m=monitor(M,o,tex[id],shell,sign);add(m.root,null,x,y,z,ry);m.id=id;out.screens.push(m);return m};
 const main=mon('main',{w:SCREEN.w,h:SCREEN.h,b:.011,chin:.024,drop:SCREEN.y-top},cx,SCREEN.y,SCREEN.z,0,M.frame,'ГОРИЗОНТ');
 mon('log',{w:.40,h:.28,b:.028,chin:.040,drop:.235,tilt:-.03},cx-.565,top+.235,cz-.055,.56,M.silver);
 mon('state',{w:.285,h:.38,b:.022,chin:.030,drop:.262,tilt:-.03},cx+.525,top+.262,cz-.055,-.56,M.silver);
 mon('term',{w:.43,h:.269,b:.020,chin:.034,tilt:.14},cx,top+.715,cz-.135,0,M.navy);
 // the arm the upper one hangs on: a post clamped to the back of the desk
 add(new THREE.CylinderGeometry(.016,.016,.80,16),M.frame,cx+.11,top+.40,cz-.36);add(box(.07,.016,.10),M.frame,cx+.11,top+.008,cz-.36);add(box(.15,.030,.030),M.frame,cx+.055,top+.715,cz-.36);add(box(.030,.030,.17),M.frame,cx,top+.715,cz-.275);
 solid(cx,top+.32,SCREEN.z-.03,.315,.21,.04);for(const [x,ry] of[[cx-.565,.56],[cx+.525,-.56]])solid(x,top+.24,cz-.08,.19,.24,.05,ry);solid(cx,top+.715,cz-.16,.235,.165,.05);
 // --- keyboard, mouse, cables, mat
 const kb=keyboard(M,M.frame);add(kb,null,cx-.06,top,cz+.29);
 add(box(.25,.003,.21,.001),M.leather,cx+.36,top+.0015,cz+.29);out.mouse=mouse(M,M.frame);add(out.mouse,null,cx+.35,top+.003,cz+.30,.08);out.mouse.userData.home=out.mouse.position.clone();
 add(cable([[cx-.1,top+.005,cz+.20],[cx-.12,top+.004,cz+.14],[cx-.16,top+.004,cz+.02],[cx-.15,top+.004,cz-.20],[cx-.12,top+.004,cz-.42]],.0022,M.black),null,0,0,0);
 // --- a lamp on a bent neck, a telephone, a mug, papers
 {const bx=cx+1.24,bz=cz-.24;add(new THREE.CylinderGeometry(.07,.08,.02,24),M.black,bx,top+.01,bz);add(cable([[bx,top+.01,bz],[bx+.01,top+.22,bz-.02],[bx-.02,top+.40,bz+.04],[bx-.10,top+.45,bz+.14]],.006,M.chrome),null,0,0,0);
  const c=new THREE.LatheGeometry([[.018,.06],[.024,.055],[.03,.03],[.075,-.035],[.077,-.04],[.073,-.036],[.028,.026]].map(p=>new THREE.Vector2(...p)),28);const sh=add(c,M.black,bx-.12,top+.44,bz+.17,0,.5);sh.material=sh.material.clone?M.black:M.black;out.bulb=new THREE.Mesh(new THREE.SphereGeometry(.024,14,10),new THREE.MeshBasicMaterial({color:0x100d08}));out.bulb.position.set(bx-.12,top+.425,bz+.18);root.add(out.bulb);out.lampAt=V(bx-.12,top+.36,bz+.22)}
 const papers=canvasTex(1024,512,(g,w,h)=>{const r=rng(3);for(let k=0;k<4;k++){const X=k*256;g.fillStyle=['#c9bf9f','#d2cab0','#bdb291','#cbc3a8'][k];g.fillRect(X,0,256,h);g.fillStyle='rgba(38,36,34,.72)';g.font='700 15px "Courier New"';g.fillText(['СМЕННЫЙ ЖУРНАЛ','РАСПОРЯЖЕНИЕ','СХЕМА ПИТАНИЯ','ВЕДОМОСТЬ'][k],X+34,40);g.font='11px "Courier New"';for(let y=70;y<470;y+=16){let s='';while(s.length<26)s+=(r()<.2?String(r()*900|0):'абвгдежиклмнопрстуф'.slice(r()*9|0,9+r()*9|0))+' ';if(r()<.9)g.fillText(s.slice(0,28),X+22,y)}for(let i=0;i<14;i++){g.fillStyle=`rgba(96,66,30,${r()*.16})`;g.beginPath();g.ellipse(X+r()*256,r()*h,r()*60,r()*50,0,0,7);g.fill()}}});
 {const pm=patch(std({map:papers,side:2,roughness:.92}),{wetK:0});[[-1.42,.20,.2,0],[-1.50,.12,-.35,1],[.98,.24,.12,2],[-1.12,.28,.08,3],[1.50,.22,-.3,0]].forEach(([dx,dz,ry,k],i)=>{const g=new THREE.PlaneGeometry(.21,.297,4,4).rotateX(-Math.PI/2),u=g.attributes.uv,p=g.attributes.position;for(let q=0;q<u.count;q++){u.setX(q,(u.getX(q)+k)/4);p.setY(q,.004*Math.sin(p.getX(q)*22+i)*Math.cos(p.getZ(q)*17))}g.computeVertexNormals();add(g,pm,cx+dx,top+.004+i*.0012,cz+dz,ry).castShadow=false})}
 const mug=(x,y,z,c)=>{const g=new THREE.LatheGeometry([[0,0],[.036,0],[.039,.004],[.040,.09],[.041,.094],[.038,.094],[.036,.008],[0,.007]].map(p=>new THREE.Vector2(...p)),28),h=new THREE.TorusGeometry(.024,.0052,8,18,Math.PI*1.1).rotateZ(-Math.PI/2-.15).translate(.040,.048,0);const o=new THREE.Group;const m=dusty(c,.28,.2,'plastic');m.side=2;o.add(mesh(g,m),mesh(h,m));o.position.set(x,y,z);o.rotation.y=x*7;scene.add(o);P.add(o,.32,{re:.18,fr:.6,ccd:true});return o};
 mug(cx+.70,top+.002,cz+.30,0x2f3a3d);mug(cx+1.36,top+.002,cz-.02,0x5d2018);
 // --- the operator's chair, pushed back; it rolls when it is bumped
 {const g=new THREE.Group;const a=(q,m,x,y,z,rx=0,ry=0)=>{const o=mesh(q,m);o.position.set(x,y,z);o.rotation.set(rx,ry,0);g.add(o)};a(new RoundedBoxGeometry(.48,.09,.46,4,.035),M.leather,0,.47,0);a(new RoundedBoxGeometry(.44,.46,.08,4,.034),M.leather,0,.86,.22,.16);a(new THREE.BoxGeometry(.05,.34,.015),M.black,0,.62,.245,.10);a(new THREE.CylinderGeometry(.026,.03,.34,14),M.chrome,0,.27,0);
  for(let i=0;i<5;i++){const q=i/5*Math.PI*2;a(new RoundedBoxGeometry(.045,.035,.30,2,.01),M.black,Math.sin(q)*.15,.085,Math.cos(q)*.15,0,q);a(new THREE.CylinderGeometry(.027,.027,.03,12).rotateZ(Math.PI/2),M.black,Math.sin(q)*.29,.03,Math.cos(q)*.29,0,q+.7)}
  for(const s of[-1,1]){a(new RoundedBoxGeometry(.05,.028,.27,3,.012),M.black,s*.27,.68,.02);a(new THREE.BoxGeometry(.03,.22,.03),M.black,s*.27,.57,.10)}
  g.position.set(cx+.92,fy+.01,cz+1.12);g.rotation.y=-.7;scene.add(g);P.add(g,11,{ld:2.2,ad:3,fr:.5});out.chair=g}
 // --- side desks without monitors, standing at an angle
 for(const s of[-1,1]){const x=cx+s*3.35,z=cz+.75,ry=-s*.52;const g=new THREE.Group;const a=(q,m,px,py,pz)=>{const o=mesh(q,m);o.position.set(px,py,pz);g.add(o)};{const t=loop.tops.getObjectByName('side').clone();t.position.set(0,.74,0);g.add(t)}a(box(2.06,.7075,.05),M.desk,0,.36375,-.33);for(const k of[-1,1])a(box(.05,.7075,.70),M.desk,k*1.0,.36375,0);a(box(2.0,.36,.26),M.desk,0,.9435,-.26);g.position.set(x,fy,z);g.rotation.y=ry;root.add(g);solid(x,fy+.38125,z,1.05,.38125,.4,ry);
  {const q=V(0,.9435,-.26).applyAxisAngle(V(0,1,0),ry);solid(x+q.x,fy+.9435,z+q.z,1.0,.18,.13,ry)}
  const p=canvasTex(1024,192,(c,w,h)=>{const r=rng(20+s);c.fillStyle='#6d7268';c.fillRect(0,0,w,h);for(let i=0;i<10;i++){c.fillStyle='#191a18';c.fillRect(16+i*101,14,84,84);c.fillStyle='#cfc9b0';c.beginPath();c.arc(58+i*101,56,36,0,7);c.fill();c.strokeStyle='#8a1712';c.lineWidth=3;c.beginPath();c.moveTo(58+i*101,62);const q=-2.4+r()*1.6;c.lineTo(58+i*101+Math.cos(q)*30,62+Math.sin(q)*30);c.stroke()}for(let i=0;i<20;i++){c.fillStyle=['#26261f','#7a1812','#b7ae8c'][r()*3|0];c.beginPath();c.arc(38+i*50,140,11,0,7);c.fill()}});
  const f=mesh(new THREE.PlaneGeometry(1.96,.33),patch(std({map:p,roughness:.5}),{wetK:0}),{cast:false});f.position.set(0,.9435,-.128);g.add(f)}
 // --- the board on the wall: a line diagram of the zone's power net; its lamps come on with the current
 const seg=(g,lit)=>{const w=2048,h=512,r=rng(12);g.fillStyle=lit?'#000':'#59645d';g.fillRect(0,0,w,h);const L=(c,lw,pts)=>{g.strokeStyle=c;g.lineWidth=lw;g.beginPath();pts.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.stroke()};const col=lit?['#4c1810','#123a1a','#40340c']:['#8d3a2a','#355f3a','#a08a3a'];
  if(!lit){for(let i=0;i<1400;i++){g.fillStyle=`rgba(${r()<.5?'20,24,22':'150,160,150'},${r()*.07})`;g.fillRect(r()*w,r()*h,r()*90,1+r()*2)}g.strokeStyle='rgba(0,0,0,.18)';for(let x=0;x<w;x+=64){g.beginPath();g.moveTo(x,0);g.lineTo(x,h);g.stroke()}for(let y=0;y<h;y+=64){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke()}g.fillStyle='#d5d0b9';g.font='700 40px "Arial Narrow",Arial';g.textAlign='center';g.fillText('МНЕМОСХЕМА ЭНЕРГОСНАБЖЕНИЯ · ПЕРИМЕТР ЗОНЫ',w/2,46)}
  L(col[0],9,[[70,130],[1980,130]]);L(col[1],9,[[70,300],[1980,300]]);L(col[2],7,[[250,420],[1800,420]]);
  for(let i=0;i<13;i++){const x=130+i*150;L(col[i%3],5,[[x,130],[x,i%2?300:420]]);if(!lit){g.fillStyle='#c7c2ab';g.fillRect(x-34,196,68,44);g.fillStyle='#22241f';g.font='700 22px "Arial Narrow",Arial';g.fillText(['ТП-','В-','РУ-'][i%3]+(i*7+11),x,226)}g.beginPath();g.fillStyle=lit?(i==9?'#ff2a14':i%4==1?'#ffb52a':'#4dff74'):'#1d211d';g.arc(x,172,11,0,7);g.fill();g.beginPath();g.fillStyle=lit?(i%5==2?'#ff2a14':'#4dff74'):'#1d211d';g.arc(x,266,11,0,7);g.fill()}
  if(!lit){g.strokeStyle='#d5d0b9';g.lineWidth=4;g.strokeRect(1540,352,300,118);g.fillStyle='#d5d0b9';g.font='700 46px "Arial Narrow",Arial';g.fillText('ВОРОТА 100',1690,426)}else{g.fillStyle='#ff2a14';g.beginPath();g.arc(1870,410,15,0,7);g.fill()}};
 const base=canvasTex(2048,512,g=>seg(g,false)),lit=canvasTex(2048,512,g=>seg(g,true));out.board=patch(std({map:base,emissiveMap:lit,emissive:0xffffff,emissiveIntensity:0,roughness:.55}),{wetK:0});
 {const n=6,w=2.02,bz=-12.45;let x=cx-n*w/2;for(let i=0;i<n;i++){const d=Math.abs(i-2.5),ry=-(i-2.5)*.085,zz=bz+d*d*.07,g=new THREE.PlaneGeometry(w-.03,2.0),u=g.attributes.uv;for(let k=0;k<u.count;k++)u.setX(k,(i+u.getX(k))/n);const X=x+w/2+i*w*.985;add(g,out.board,X,fy+1.75,zz+.062,ry).castShadow=false;add(box(w-.004,2.12,.10,.01),M.desk,X,fy+1.75,zz,ry);add(box(w-.004,.68,.34,.01),M.desk,X,fy+.34,zz+.05,ry);solid(X,fy+1.4,zz,w/2,1.4,.2,ry)}}
 // --- cabinets along the back wall
 {const face=canvasTex(512,1024,(g,w,h)=>{const r=rng(31);g.fillStyle='#7b8078';g.fillRect(0,0,w,h);g.fillStyle='#22241f';g.fillRect(36,40,w-72,250);for(const x of[150,362]){g.fillStyle='#8f9189';g.beginPath();g.arc(x,165,92,0,7);g.fill();g.fillStyle='#2b1a12';g.beginPath();g.arc(x,165,78,0,7);g.fill();g.fillStyle='#8f9189';g.beginPath();g.arc(x,165,34,0,7);g.fill();g.fillStyle='#22241f';for(let i=0;i<3;i++){g.beginPath();g.arc(x+Math.cos(i*2.09)*20,165+Math.sin(i*2.09)*20,7,0,7);g.fill()}}
   g.fillStyle='#2a2c28';g.fillRect(36,320,w-72,120);for(let i=0;i<40;i++){g.fillStyle=r()<.2?'#6a1a12':'#3c3f38';g.fillRect(60+i%10*40,340+(i/10|0)*24,24,12)}for(let i=0;i<16;i++){g.fillStyle='rgba(15,16,14,.75)';g.fillRect(70,500+i*22,w-140,9)}g.fillStyle='#d5d0b9';g.fillRect(180,900,152,44);g.fillStyle='#22241f';g.font='700 28px "Arial Narrow",Arial';g.textAlign='center';g.fillText('ЕС-1045',256,932);for(let i=0;i<300;i++){g.fillStyle=`rgba(${r()<.4?'90,50,26':'20,20,18'},${r()*.16})`;g.fillRect(r()*w,r()*h,1+r()*5,r()*70)}});
  const fm=patch(std({map:face,roughness:.55}),{wetK:0}),X=62.35;for(let i=0;i<7;i++){const z=-11.4+i*.94;add(box(.62,2.0,.9,.012),M.desk,X,fy+1.0,z);const f=new THREE.PlaneGeometry(.88,1.97);add(f,fm,X-.313,fy+1.0,z,-Math.PI/2).castShadow=false}solid(X,fy+1.0,-11.4+3*.94,.31,1.0,3.3)}
 out.root=root;out.main=main;return out}
