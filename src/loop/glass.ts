/** The wide glass of his camera bends the edges of the picture a little; its corners stay where they are (the shader is in zone/engine/post.js). */
export const FISH=.30;
/** where a point of the straight picture, -1..1 each way, is seen through that glass */
export function bent(x:number,y:number,aspect:number,k=FISH):[number,number]{
  let a=x,b=y;for(let i=0;i<8;i++){const m=(1+k)/(1+k*(a*a*aspect*aspect+b*b)/(aspect*aspect+1));a=x*m;b=y*m;}return [a,b];
}
