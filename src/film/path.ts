/**
 * The road of the opening as plain numbers, in metres: where its axis runs, how high it is and what the ground does beside it. The picture
 * (road.ts) and the crash (tools/film/crash.ts) are both built from these functions, so the wheels stand on exactly what is drawn.
 * s runs along the axis, d across it: d > 0 is the right-hand side for the player's car. y is up, a body with yaw 0 faces +z.
 */
export const LENGTH=330,HALF=3.6,REACH=34;
/** the guard rail stands on the valley side */
export const RAIL={from:98,to:222,d:4.75,post:2};
/** the abandoned house beside the road past the place of the crash: its porch door, which looks at the road */
export const HOUSE={s:243,d:-15.5};
const BENDS:[number,number,number][]=[[24,74,-1/72],[92,134,1/95],[150,205,1/420],[226,292,-1/78]];
const N=LENGTH*2+1,px=new Float64Array(N),pz=new Float64Array(N),ph=new Float64Array(N);
const ease=(x:number)=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};
{
  const bend=(s:number)=>{let k=0;for(const [a,b,v] of BENDS)k+=v*ease((s-a+7)/14)*(1-ease((s-b+7)/14));return k;};
  for(let i=1;i<N;i++){const h=ph[i-1]!+bend((i-.5)*.5)*.5;ph[i]=h;const m=(h+ph[i-1]!)/2;px[i]=px[i-1]!+Math.sin(m)*.5;pz[i]=pz[i-1]!+Math.cos(m)*.5;}
}
const table=(a:Float64Array,s:number)=>{const f=Math.min(N-1.001,Math.max(0,s*2)),i=Math.floor(f),u=f-i;return a[i]!*(1-u)+a[i+1]!*u;};
export const heading=(s:number)=>table(ph,s);
const hash=(x:number,y:number)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v);};
export const noise2=(x:number,y:number)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return(hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v;};
/** height of the road's middle */
export const crest=(s:number)=>1.5*Math.sin((s-40)/46)+.5*Math.sin(s/19+1);
export function height(s:number,d:number){
  const a=Math.abs(d);let y=-.018*Math.min(a,HALF);
  if(a>HALF)y-=.085*(Math.min(a,5.2)-HALF);
  if(d<-5.2)y+=-.62*ease((a-5.2)/1.3)+(a>7?.62*ease((a-7)/1.6)+.30*Math.max(0,a-7.6):0);
  if(d>5.4)y-=.36*(a-5.4)+.5*ease((a-5.4)/3);
  const rough=ease((a-5)/4);y+=rough*((noise2(s*.21,d*.21)-.5)*1.1+(noise2(s*.7+9,d*.7)-.5)*.35);
  // the yard of the house is level
  const yard=Math.hypot((s-HOUSE.s)/11,(d-HOUSE.d+2)/10),k=1-ease((yard-.8)/.55);
  return crest(s)+y*(1-k)+.12*k;
}
export function at(s:number,d=0){
  const h=heading(s),x=table(px,s)-Math.cos(h)*d,z=table(pz,s)+Math.sin(h)*d;
  return{x,y:height(s,d),z,h};
}
/** The nearest point of the axis: back from the ground to s and d. */
export function locate(x:number,z:number,near:number){
  let s=near;
  for(let i=0;i<8;i++){const h=heading(s),dx=x-table(px,s),dz=z-table(pz,s);s=Math.min(LENGTH,Math.max(0,s+(dx*Math.sin(h)+dz*Math.cos(h))));}
  const h=heading(s);return{s,d:-(x-table(px,s))*Math.cos(h)+(z-table(pz,s))*Math.sin(h)};
}
/** Where the strip of ground is cut across: close together on the road and the shoulders, wide in the forest. */
export const CUTS=[-REACH,-27,-21,-17,-14,-11.5,-9.6,-8.4,-7.4,-6.6,-5.9,-5.2,-4.4,-HALF,-2.4,-1.2,0,1.2,2.4,HALF,4.4,5.2,5.9,6.7,7.8,9.4,11.6,14.5,18.5,23.5,REACH];
