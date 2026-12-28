/**
 * Two hands on a steering wheel. The wheel is turned by the road; the hands lead it, and when one of them has gone as far as an arm goes it
 * lets go, travels over the rim and takes hold again on the other side, never both at once. Worked out once for the whole drive, then read by time.
 * Angles are counted from the top of the wheel, + toward the driver's left, radians.
 */
export type Grip={/** where on the rim */angle:number;/** 0 on the rim .. 1 at the top of its way through the air */lift:number;/** 1 fist closed .. 0 open */hold:number};
export type Hands={l:Grip;r:Grip};
export type Drive={from:number;step:number;l:Grip[];r:Grip[]};
const R=Math.PI/180;
/** a quarter to three, how far each hand rides with the wheel to its own side and across, and where it takes hold when it comes back */
export const REST=78*R,OUT=110*R,IN=20*R,CHANGE=.44;
const ease=(x:number)=>x*x*x*(10-15*x+6*x*x);
export function drive(wheel:(t:number)=>number,from:number,to:number,step=1/60):Drive{
  const out:Drive={from,step,l:[],r:[]};
  // each hand as if it were the left one: s turns the picture round for the right
  const hands=[{s:1,at:REST,go:undefined as undefined|{t:number;a:number;b:number}},{s:-1,at:REST,go:undefined as undefined|{t:number;a:number;b:number}}];
  let last=wheel(from);
  for(let t=from;t<=to+1e-9;t+=step){
    const now=wheel(t),turn=now-last;last=now;const soon=wheel(t+.35)-now;
    for(const [i,h] of hands.entries()){
      const other=hands[1-i]!;
      if(!h.go)h.at+=turn*h.s;
      else if(t-h.go.t>=CHANGE){h.at=h.go.b;h.go=undefined;}
      if(!h.go&&!other.go){
        const way=soon*h.s;
        // gone too far out: it comes back over the top; gone too far across: it goes back to its own side
        if(h.at>OUT&&way>=-.02)h.go={t,a:h.at,b:46*R};
        else if(h.at<IN&&way<=.02)h.go={t,a:h.at,b:100*R};
        // the wheel stands still again and the hand is not where it rests
        else if(Math.abs(soon)<.02&&Math.abs(turn)<.002&&Math.abs(h.at-REST)>.62)h.go={t,a:h.at,b:REST};
      }
      const g=h.go,k=g?Math.min(1,(t-g.t)/CHANGE):0,angle=g?g.a+(g.b-g.a)*ease(k):h.at,up=g?Math.sin(Math.PI*Math.min(1,Math.max(0,k*1.04-.02))):0;
      (i?out.r:out.l).push({angle:angle*h.s,lift:Math.max(0,up),hold:g?Math.max(0,1-2.6*Math.min(k,1-k)*2):1});
    }
  }
  return out;
}
export function at(d:Drive,t:number):Hands{
  const n=d.l.length-1,f=Math.min(n,Math.max(0,(t-d.from)/d.step)),i=Math.min(n-1,Math.floor(f)),u=f-i,mix=(a:Grip,b:Grip):Grip=>({angle:a.angle+(b.angle-a.angle)*u,lift:a.lift+(b.lift-a.lift)*u,hold:a.hold+(b.hold-a.hold)*u});
  return n<1?{l:d.l[0]!,r:d.r[0]!}:{l:mix(d.l[i]!,d.l[i+1]!),r:mix(d.r[i]!,d.r[i+1]!)};
}
