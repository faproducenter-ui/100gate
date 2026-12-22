import {describe,expect,it} from 'vitest';
import {CLOUD_KEYS,mergeCloud} from './platform';

describe('cloud saves',()=>{
  const [admin,station]=CLOUD_KEYS;
  it('fills in only what this device does not have',()=>{
    expect(mergeCloud({[admin]:'here'},{[admin]:'old',[station]:'cloud'})).toEqual({[station]:'cloud'});
  });
  it('ignores foreign keys and broken values',()=>{
    expect(mergeCloud({},{[admin]:12,other:'x'})).toEqual({});
  });
});
