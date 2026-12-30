import * as THREE from 'three';
export const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
export const lerp=(a,b,t)=>a+(b-a)*t, clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), sstep=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const H=(x,y)=>{let h=Math.imul(x,374761393)+Math.imul(y,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
export function vnoise(x,y,p=0){const i=Math.floor(x),j=Math.floor(y);let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);const w=p?(a=>((a%p)+p)%p):(a=>a);return lerp(lerp(H(w(i),w(j)),H(w(i+1),w(j)),u),lerp(H(w(i),w(j+1)),H(w(i+1),w(j+1)),u),v)}
export function fbm(x,y,o=4,p=0){let s=0,a=.5,n=0;for(let i=0;i<o;i++){s+=a*vnoise(x,y,p);n+=a;x*=2;y*=2;p*=2;a*=.5;x+=p?0:17.3;y+=p?0:9.1}return s/n}
/** Merged box geometry with UVs in metres */
export class Geo{constructor(){this.p=[];this.n=[];this.u=[];this.i=[];this.boxes=[];/* every box, solid or only drawn */this.all=[]}
 quad(a,b,c,d,n,ua,ub,uc,ud){const o=this.p.length/3;this.p.push(...a,...b,...c,...d);for(let k=0;k<4;k++)this.n.push(...n);this.u.push(...ua,...ub,...uc,...ud);this.i.push(o,o+1,o+2,o,o+2,o+3)}
 box(x0,x1,y0,y1,z0,z1,vb=0,solid=true){if(x1-x0<1e-3||y1-y0<1e-3||z1-z0<1e-3)return;const a=y0-vb,b=y1-vb;
  this.quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1],[x0,a],[x1,a],[x1,b],[x0,b]);
  this.quad([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[0,0,-1],[x1,a],[x0,a],[x0,b],[x1,b]);
  this.quad([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[1,0,0],[z1,a],[z0,a],[z0,b],[z1,b]);
  this.quad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[-1,0,0],[z0,a],[z1,a],[z1,b],[z0,b]);
  this.quad([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[0,1,0],[x0,z1],[x1,z1],[x1,z0],[x0,z0]);
  this.quad([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[0,-1,0],[x0,z0],[x1,z0],[x1,z1],[x0,z1]);
  this.all.push([x0,x1,y0,y1,z0,z1]);if(solid)this.boxes.push([x0,x1,y0,y1,z0,z1])}
 build(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));g.setIndex(this.i);return g}}
export function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
