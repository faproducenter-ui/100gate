/**
 * The burnt feed of the administration, as two small puzzles without any drawing in them:
 *  diagnosis - each of the three lines is dead from some point on; a probe says whether there is voltage at a point;
 *  repair    - a board of wire pieces that turn; the feed must reach all three outputs.
 */
export const N=1,E=2,S=4,W=8;
const DIRS=[[N,0,-1,S],[E,1,0,W],[S,0,1,N],[W,-1,0,E]] as const;
export type Board={w:number;h:number;/** wire arms of each piece as it lies now */arms:number[];/** the cell the current comes into, from the left */source:number;/** cells the current leaves from, to the right */outputs:number[]};

const random=(seed:number)=>()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
/** A quarter turn clockwise. */
export const turn=(arms:number)=>((arms<<1)|(arms>>3))&15;

/** A tree over the whole board, then every piece turned at random: always solvable, never solved at the start. */
export function makeBoard(seed:number,w=6,h=4):Board{
  const rnd=random(seed),arms=new Array<number>(w*h).fill(0),source=Math.floor(h/2)*w,outputs=[w-1,2*w-1,h*w-1].filter((v,i,a)=>a.indexOf(v)===i);
  const seen=new Set([source]),stack=[source];
  while(stack.length){
    // mostly from the newest cell: long winding wires; sometimes from an older one: branches
    const at=stack[rnd()<.78?stack.length-1:Math.floor(rnd()*stack.length)]!,x=at%w,y=Math.floor(at/w);
    const open=DIRS.filter(([,dx,dy])=>x+dx>=0&&x+dx<w&&y+dy>=0&&y+dy<h&&!seen.has((y+dy)*w+x+dx));
    if(!open.length){stack.splice(stack.indexOf(at),1);continue;}
    const [d,dx,dy,back]=open[Math.floor(rnd()*open.length)]!,to=(y+dy)*w+x+dx;
    arms[at]!|=d;arms[to]!|=back;seen.add(to);stack.push(to);
  }
  arms[source]!|=W;for(const o of outputs)arms[o]!|=E;
  const board:Board={w,h,arms,source,outputs};
  do{for(let i=0;i<arms.length;i++)for(let n=Math.floor(rnd()*4);n>0;n--)arms[i]=turn(arms[i]!);}while(solved(board));
  return board;
}
export const turnPiece=(b:Board,i:number):Board=>({...b,arms:b.arms.map((a,k)=>k===i?turn(a):a)});
/** Cells the current reaches from the source. */
export function live(b:Board):Set<number>{
  const out=new Set<number>();if(!(b.arms[b.source]!&W))return out;
  const queue=[b.source];out.add(b.source);
  while(queue.length){
    const at=queue.pop()!,x=at%b.w,y=Math.floor(at/b.w);
    for(const [d,dx,dy,back] of DIRS){
      if(!(b.arms[at]!&d)||x+dx<0||x+dx>=b.w||y+dy<0||y+dy>=b.h)continue;
      const to=(y+dy)*b.w+x+dx;if(b.arms[to]!&back&&!out.has(to)){out.add(to);queue.push(to);}
    }
  }
  return out;
}
export const reached=(b:Board)=>{const l=live(b);return b.outputs.map(o=>l.has(o)&&!!(b.arms[o]!&E));};
export function solved(b:Board){return reached(b).every(Boolean);}

/** Points 0..POINTS-1 along a line; the voltage is there up to the break and gone after it. */
export const POINTS=6;
export const makeBreaks=(seed:number)=>{const rnd=random(seed);return [0,1,2].map(()=>1+Math.floor(rnd()*(POINTS-1)));};
export const voltage=(brk:number,point:number)=>point<brk;
/** The burnt section is found when the points on both sides of it have been measured. */
export const located=(brk:number,measured:readonly number[])=>measured.includes(brk-1)&&measured.includes(brk);
