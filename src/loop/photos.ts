/** The photographs. The tape is wound back, doors and things return to their places, but what the camera has kept stays: the only thing he carries out of a circle. */
export type Photo={/** the number on the print; never used twice */n:number;gate:number;/** seconds of the recording */t:number;/** what is on it: `doc:<id>` a paper that can be read, `mark:<id>` a piece of the case */tag?:string};
/** frames for one shift */
export const ROOM=24;
/** the flash is given with the sixth shift, three charges for a circle */
export const FLASH={from:6,charges:3};
export const shiftOf=(gate:number)=>Math.min(10,Math.max(1,Math.ceil(gate/10)));
/** how many frames of this shift are used */
export const used=(l:readonly Photo[],gate:number)=>l.filter(p=>shiftOf(p.gate)===shiftOf(gate)).length;
export const nextNumber=(l:readonly Photo[])=>l.reduce((m,p)=>Math.max(m,p.n),0)+1;
export const marksOf=(l:readonly Photo[])=>new Set(l.flatMap(p=>p.tag?.startsWith('mark:')?[p.tag.slice(5)]:[]));
/** from a save, which may be old, foreign or damaged */
export function readPhotos(v:unknown):Photo[]{
  if(!Array.isArray(v))return[];const num=(x:unknown,max:number):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=max,seen=new Set<number>(),out:Photo[]=[];
  for(const p of v as Partial<Photo>[]){if(!p||typeof p!=='object'||!num(p.n,1e6)||!Number.isInteger(p.n)||p.n<1||seen.has(p.n)||!num(p.gate,100)||!num(p.t,1e9))continue;seen.add(p.n);out.push({n:p.n,gate:Math.max(1,Math.round(p.gate)),t:p.t,...(typeof p.tag==='string'&&p.tag.length<60?{tag:p.tag}:{})});}
  return out.slice(-ROOM*10);
}
export const clock=(t:number)=>[t/3600,t/60%60,t%60].map(v=>String(Math.floor(v)).padStart(2,'0')).join(':');

/** Where the pictures themselves lie: in the browser's own store, 20-30 KB each. If it is shut (a private window), they live until the page is closed. */
export class Album{
  private db?:Promise<IDBDatabase|undefined>;private readonly loose=new Map<number,Blob>();
  constructor(private readonly name='100gate-photos'){}
  private open(){
    return this.db??=new Promise(done=>{
      try{const q=indexedDB.open(this.name,1);q.onupgradeneeded=()=>{q.result.createObjectStore('p');};q.onsuccess=()=>{q.result.onversionchange=()=>{q.result.close();this.db=undefined;};done(q.result);};q.onerror=q.onblocked=()=>done(undefined);}catch{done(undefined);}
    });
  }
  private async run<R>(mode:IDBTransactionMode,f:(s:IDBObjectStore)=>IDBRequest<R>):Promise<R|undefined>{
    const d=await this.open();if(!d)return undefined;
    return new Promise((done,no)=>{try{const t=d.transaction('p',mode),q=f(t.objectStore('p'));t.oncomplete=()=>done(q.result);t.onerror=t.onabort=()=>no(t.error??new Error('photos'));}catch(e){no(e as Error);}});
  }
  /** true when it is written for good */
  async put(n:number,picture:Blob):Promise<boolean>{
    try{if(await this.run('readwrite',s=>s.put(picture,n))!==undefined){this.loose.delete(n);return true;}}catch{/* no room, or shut */}
    this.loose.set(n,picture);return false;
  }
  async get(n:number):Promise<Blob|undefined>{
    const l=this.loose.get(n);if(l)return l;try{const b=await this.run<unknown>('readonly',s=>s.get(n));return b instanceof Blob?b:undefined;}catch{return undefined;}
  }
  async drop(n:number){this.loose.delete(n);try{await this.run('readwrite',s=>s.delete(n));}catch{/* nothing was there */}}
  async clear(){this.loose.clear();try{await this.run('readwrite',s=>s.clear());}catch{/* nothing was there */}}
  /** throws away pictures no save knows of */
  async keep(list:readonly number[]){try{const all=await this.run('readonly',s=>s.getAllKeys());for(const k of all??[])if(!list.includes(k as number))await this.drop(k as number);}catch{/* they stay */}}
}
export const blobOf=(c:HTMLCanvasElement)=>new Promise<Blob|null>(done=>c.toBlob(done,'image/webp',.82));
/** the one of this game */
export const album=new Album();
