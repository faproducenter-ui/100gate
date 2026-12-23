/** Hand lettering drawn with strokes (a felt marker on a tape's label): our own letters, so no font file is needed and it looks the same everywhere. */
type Stroke=readonly number[];
const L:Record<string,readonly Stroke[]>={
  А:[[0,10,3,0,6,10],[1.1,6.6,4.9,6.4]],Б:[[5.4,.2,.4,0,.2,10,4,10,5.6,8.3,5.2,5.6,3.4,4.7,.3,4.9]],В:[[.4,10,.2,.1,3.8,.3,4.9,2.2,3.6,4.5,.3,4.8,4.2,5,5.6,7.4,4.2,9.8,.3,10]],
  Г:[[.3,10,.2,.1,5.2,.2]],Д:[[0,11.4,.2,9.8,1.3,9.7,2.4,.1,5,.2,5.3,9.7,6.6,9.8,6.6,11.3],[1.3,9.7,5.3,9.7]],Е:[[5,.1,.3,0,.2,10,5.2,9.9],[.3,4.8,4.2,4.7]],
  Ж:[[0,.2,3.6,5,0,10],[7.4,.2,3.8,5,7.6,10],[3.7,0,3.7,10]],И:[[.2,0,.3,10,5.6,.2,5.6,10]],Й:[[.2,0,.3,10,5.6,.2,5.6,10],[1.6,-2.4,2.9,-1.6,4.2,-2.5]],
  К:[[.3,0,.2,10],[5.3,.1,.5,5.3,5.6,10]],Л:[[0,10,1.6,8,2.8,.1,5.4,.2,5.6,10]],М:[[0,10,.7,.1,3.6,6.4,6.6,0,7.2,10]],Н:[[.2,0,.3,10],[5.4,.1,5.5,10],[.3,5,5.4,4.8]],
  О:[[3.2,0,.8,1.6,.1,5,.9,8.6,3.1,10,5.5,8.5,6.2,5,5.3,1.4,3,0]],П:[[.2,10,.3,.1,5.5,.2,5.6,10]],Р:[[.3,10,.2,.1,4,.3,5.4,2.6,4.1,5.2,.4,5.5]],С:[[5.4,1.5,3.4,0,1,1.5,.1,5,.9,8.6,3.3,10,5.6,8.5]],
  Т:[[0,.2,6,.1],[3,.2,3.1,10]],У:[[.1,0,3,5.4],[5.8,0,2.2,9,.4,10]],Ы:[[.3,0,.2,9.9,3,9.7,3.9,7.4,2.8,5.2,.3,5.1],[6,0,6.1,10]],Ь:[[.3,0,.2,9.9,3.6,9.7,4.8,7.4,3.4,5.1,.3,5]],
  Э:[[.3,1.3,2.4,0,4.8,1.6,5.6,5,4.7,8.6,2.3,10,.1,8.7],[1.6,5,5.5,4.9]],Я:[[5.3,10,5.4,.1,1.8,.3,.4,2.6,1.6,5,5.3,5.2],[2.8,5.1,.1,10]],
  // the same hand in Latin letters
  N:[[.2,10,.3,0,5.5,10,5.6,.2]],W:[[0,0,1.6,10,3.8,3.4,5.8,10,7.6,.1]],G:[[5.4,1.6,3.2,0,.8,1.8,.1,5,.9,8.6,3.2,10,5.6,8.4,5.6,5.6,3.4,5.7]],S:[[5,1.4,2.8,0,.5,1.5,.8,4,4.6,5.8,5.2,8.4,2.7,10,.1,8.6]],
  I:[[.4,0,.3,10]],F:[[5,.1,.3,0,.2,10],[.3,4.8,4.2,4.7]],U:[[.2,0,.2,7.4,2.8,10,5.4,7.6,5.6,.1]],L:[[.3,0,.2,9.9,4.8,9.8]],R:[[.2,10,.3,.1,4,.3,5.4,2.6,4.1,5,.4,5.2],[2.4,5.2,5.7,10]],D:[[.3,.1,.2,10,3.4,9.6,5.8,5.2,3.8,.6,.1,.1]],
};
for(const [a,b] of ['AА','EЕ','MМ','OО','CС','TТ'].map(p=>[...p]))L[a!]=L[b!]!;
const width=(c:string)=>L[c]?Math.max(...L[c].flatMap(s=>s.filter((_,i)=>i%2===0))):c===' '?3.2:4;
/** Letters of height h, the text centred on x. The hand is not a plotter: every letter sits, leans and is pressed a little differently. */
export function marker(g:CanvasRenderingContext2D,text:string,x:number,y:number,h:number,color:string,seed=1,maxWidth=Infinity){
  let r=seed*7919%233280;const rnd=()=>(r=(r*9301+49297)%233280)/233280-.5;
  const chars=[...text.toUpperCase()],gap=2.3,total=chars.reduce((s,c)=>s+width(c)+gap,-gap);
  const k=h/10,sx=Math.min(k*.82,maxWidth/total);let at=x-total*sx/2;
  g.save();g.strokeStyle=color;g.lineCap=g.lineJoin='round';
  for(const c of chars){
    const dy=rnd()*h*.07,lean=rnd()*.07,big=1+rnd()*.06;
    for(const s of L[c]??[]){
      for(const [off,w,a] of [[0,.135,.92],[h*.012,.09,.55]] as const){
        g.globalAlpha=a;g.lineWidth=h*w*(1+rnd()*.16);g.beginPath();
        for(let i=0;i<s.length;i+=2){
          const py=y+dy+s[i+1]!*k*big+off,px=at+s[i]!*sx*big-(s[i+1]!-5)*k*lean+off;
          if(!i)g.moveTo(px,py);else if(i+2<s.length){const nx=at+s[i+2]!*sx*big-(s[i+3]!-5)*k*lean+off,ny=y+dy+s[i+3]!*k*big+off;g.quadraticCurveTo(px,py,s.length>8?(px+nx)/2:px,s.length>8?(py+ny)/2:py);if(s.length<=8)g.lineTo(px,py);}
          else g.lineTo(px,py);
        }
        g.stroke();
      }
    }
    at+=(width(c)+gap)*sx;
  }
  g.restore();
}
