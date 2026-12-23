import type {Settings} from './settings';

type Quality=Settings['quality'];
/** The tallest picture each setting renders, in device pixels. Below that the picture has the screen's own resolution. */
const MAX_LINES:Record<Quality,number>={low:576,medium:864,high:1296};
/** What the frame governor takes off when the computer cannot keep up (perf 0..3). */
const STEP=[1,.84,.7,.56];
export const pixelRatio=(s:Settings)=>Math.max(1,Math.min(globalThis.devicePixelRatio||1,{low:1,medium:1.5,high:2}[s.quality]));
/** Height of the 3D picture for a canvas `cssHeight` tall. Never under 324 lines, where small print stops being readable. */
export function pictureLines(s:Settings,cssHeight:number,perf=0){
  const full=Math.min(MAX_LINES[s.quality],cssHeight*pixelRatio(s));
  return Math.max(324,Math.round(full*Math.min(1,s.scale)*STEP[Math.min(3,Math.max(0,perf))]!/2)*2);
}
export const antialias=(q:Quality)=>({low:0,medium:2,high:4})[q];

/** Trades picture size for speed when frames keep arriving late, and gives it back once there is room. */
export class Governor {
  perf:number;
  private sum=0;private n=0;private hold=0;private patience=12000;
  constructor(start=0){this.perf=start;}
  /** ms: time since the previous frame; fps: the rate the game is paced to. */
  frame(ms:number,fps:number){
    this.sum+=Math.min(ms,100);this.n++;this.hold=Math.max(0,this.hold-ms);
    if(this.n<45)return;
    const avg=this.sum/this.n,want=1000/fps;this.sum=this.n=0;
    if(this.hold>0)return;
    if(avg>want*1.28&&this.perf<3){this.perf++;this.hold=2500;}
    else if(avg<want*1.08&&this.perf>0){this.perf--;this.hold=this.patience;this.patience=Math.min(120000,this.patience*2);}   // every time it was too early it waits twice as long
  }
}

/**
 * The graphics card works behind the page's back: when a frame takes it longer than the page needs to ask for the next one, the queue grows
 * until everything stands still for seconds. So a new frame is only drawn once the card is done with all but the last one. A late card then
 * shows as late frames, which is what the governor needs to see.
 */
export class FrameQueue {
  private readonly marks:WebGLSync[]=[];
  busy(gl:WebGL2RenderingContext){
    while(this.marks.length){const s=gl.clientWaitSync(this.marks[0]!,0,0);if(s===gl.TIMEOUT_EXPIRED)break;gl.deleteSync(this.marks.shift()!);}
    return this.marks.length>1;
  }
  drawn(gl:WebGL2RenderingContext){const f=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);if(f){this.marks.push(f);gl.flush();}}
}
