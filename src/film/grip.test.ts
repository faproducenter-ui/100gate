import * as T from 'three';
import {expect,it} from 'vitest';
import {close,distance,FINGERS,samples,seat,type GripKind,type HandShape,type Solid} from './grip';

/** The hero's left hand, as measured from the model. */
const chain=(p:number[][],hinge=new T.Vector3(-1,0,0),radius=.0085)=>{const points=p.map(v=>new T.Vector3(...v));points.push(points[2]!.clone().addScaledVector(points[2]!.clone().sub(points[1]!),.85));return{points,hinges:[hinge,hinge,hinge],radius};};
const hand:HandShape={palm:.018,length:.123,index:1,fingers:{
  index:chain([[.025,.002,.118],[.025,.001,.149],[.024,.001,.177]]),middle:chain([[0,0,.123],[-.001,0,.157],[-.001,0,.187]]),
  ring:chain([[-.018,-.001,.114],[-.019,-.002,.147],[-.019,-.002,.175]]),pinky:chain([[-.034,.002,.1],[-.034,.001,.136],[-.035,.001,.156]]),
  thumb:chain([[.017,.012,.041],[.036,.031,.076],[.051,.047,.102]],new T.Vector3(-.62,0,.78),.0105)}};
const gaps=(s:Solid,kind:GripKind)=>{const at=seat(s,kind,hand),inv=at.clone().invert(),pose=close(s,at,hand,kind);
  return FINGERS.map(f=>Math.min(...samples(hand.fingers[f],pose.curl[f],f==='thumb'?pose.oppose:0).map(p=>distance(s,p.applyMatrix4(inv))-hand.fingers[f].radius)));};

it.each([['mug',.041,.041],['can',.0375,.049],['bottle',.036,.066]] as const)('closes every finger on the %s without going through it',(_,radius,half)=>{
  const g=gaps({kind:'cylinder',radius,half},'wrap');
  for(const x of g)expect(x).toBeGreaterThan(-.004);
  for(const x of g.slice(0,4))expect(x).toBeLessThan(.004);
  expect(g[4]).toBeLessThan(.012);
});
it('opens wider for a thicker thing',()=>{
  const curl=(radius:number)=>{const s:Solid={kind:'cylinder',radius,half:.05};return close(s,seat(s,'wrap',hand),hand,'wrap').curl.middle.reduce((a,b)=>a+b);};
  expect(curl(.02)).toBeGreaterThan(curl(.045));
});
it('keeps the fingers out of a box held from above',()=>{for(const x of gaps({kind:'box',half:new T.Vector3(.085,.055,.06)},'top'))expect(x).toBeGreaterThan(-.004);});
