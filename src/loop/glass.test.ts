import {describe,expect,it} from 'vitest';import {bent,FISH} from './glass';
describe('the bent glass',()=>{
  it('leaves the middle and the corners in place and is undone by the shader',()=>{
    const A=16/9;expect(bent(0,0,A)).toEqual([0,0]);const c=bent(1,1,A);expect(c[0]).toBeCloseTo(1,2);expect(c[1]).toBeCloseTo(1,2);
    for(const [x,y] of [[.3,.2],[-.6,.1],[.1,-.8]] as const){const [a,b]=bent(x,y,A),m=(1+FISH*(a*a*A*A+b*b)/(A*A+1))/(1+FISH);expect(a*m).toBeCloseTo(x,2);expect(b*m).toBeCloseTo(y,2);}
  });
});
