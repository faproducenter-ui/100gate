/** Ways over the ground floor for a body that walks by itself: a net of squares, asked of the physics once and a little at a time. No three.js, no Rapier. */
export type Spot=readonly [x:number,z:number];
export class Nav{
  /** 0 not asked yet, 1 free, 2 free but close to a wall, 3 solid */readonly cells:Uint8Array;private at=0;private tidy=0;
  constructor(readonly x0:number,readonly z0:number,readonly nx:number,readonly nz:number,readonly size:number,private readonly free:(x:number,z:number)=>boolean){this.cells=new Uint8Array(nx*nz);}
  get ready(){return this.tidy>=this.cells.length;}
  /** asks about the next `n` squares; true when all is known */
  fill(n:number){
    for(;n>0&&this.at<this.cells.length;n--,this.at++){const [x,z]=this.mid(this.at);this.cells[this.at]=this.free(x,z)?1:3;}
    // a square beside something solid is taken only when there is no better one
    for(;n>0&&this.at>=this.cells.length&&this.tidy<this.cells.length;n--,this.tidy++){const i=this.tidy;if(this.cells[i]!==1)continue;const x=i%this.nx,z=(i-x)/this.nx;if([[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>this.get(x+a!,z+b!)===3))this.cells[i]=2;}
    return this.ready;
  }
  mid(i:number):[number,number]{const x=i%this.nx;return[this.x0+(x+.5)*this.size,this.z0+((i-x)/this.nx+.5)*this.size];}
  private get(x:number,z:number){return x<0||z<0||x>=this.nx||z>=this.nz?3:this.cells[z*this.nx+x]!;}
  /** the square of a point, or the nearest free one within half a metre and a bit */
  cell(x:number,z:number){
    const a=Math.floor((x-this.x0)/this.size),b=Math.floor((z-this.z0)/this.size);let best=-1,d0=9e9;
    for(let i=-3;i<=3;i++)for(let k=-3;k<=3;k++){const v=this.get(a+i,b+k);if(v!==1&&v!==2)continue;const d=i*i+k*k;if(d<d0){d0=d;best=(b+k)*this.nx+a+i;}}
    return best;
  }
  /** may one walk straight from a to b? */
  clear(a:Spot,b:Spot){const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/this.size*2);for(let i=0;i<=n;i++){const k=n?i/n:0;if(this.get(Math.floor((a[0]+(b[0]-a[0])*k-this.x0)/this.size),Math.floor((a[1]+(b[1]-a[1])*k-this.z0)/this.size))%3===0)return false;}return true;}
  /** the way from one point to another, corners only; nothing if there is none. `shut`: a square that is closed just now, a door */
  way(from:Spot,to:Spot,shut:(x:number,z:number)=>boolean=()=>false):Spot[]|null{
    const a=this.cell(...from),b=this.cell(...to);if(a<0||b<0)return null;const nx=this.nx,bx=b%nx,bz=(b-bx)/nx,g=new Map<number,number>([[a,0]]),up=new Map<number,number>(),open:[number,number][]=[[0,a]],done=new Set<number>();
    const push=(f:number,c:number)=>{let i=open.length;open.push([f,c]);while(i){const p=(i-1)>>1;if(open[p]![0]<=f)break;open[i]=open[p]!;i=p;}open[i]=[f,c];},pop=()=>{const r=open[0]!,l=open.pop()!;if(open.length){let i=0;for(;;){let c=2*i+1;if(c>=open.length)break;if(c+1<open.length&&open[c+1]![0]<open[c]![0])c++;if(open[c]![0]>=l[0])break;open[i]=open[c]!;i=c;}open[i]=l;}return r[1];};
    while(open.length){
      const c=pop();if(done.has(c))continue;done.add(c);if(c===b)break;const x=c%nx,z=(c-x)/nx,gc=g.get(c)!;
      for(let i=-1;i<=1;i++)for(let k=-1;k<=1;k++){
        if(!i&&!k)continue;const v=this.get(x+i,z+k);if(v!==1&&v!==2)continue;if(i&&k&&(this.get(x+i,z)%3===0||this.get(x,z+k)%3===0))continue;
        const n=(z+k)*nx+x+i;if(done.has(n))continue;const [mx,mz]=this.mid(n);if(shut(mx,mz))continue;const w=gc+Math.hypot(i,k)*(v===2?2.2:1);if(w<(g.get(n)??9e9)){g.set(n,w);up.set(n,c);push(w+Math.hypot(x+i-bx,z+k-bz),n);}
      }
    }
    if(!done.has(b))return null;const out:number[]=[];for(let c:number|undefined=b;c!==undefined;c=up.get(c))out.push(c);out.reverse();
    // only where it turns
    const keep=out.filter((c,i)=>{const p=out[i-1],n=out[i+1];return p===undefined||n===undefined||n-c!==c-p;});return keep.map(c=>this.mid(c));
  }
}
