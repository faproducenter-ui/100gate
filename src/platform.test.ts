import {describe,expect,it} from 'vitest';
import {CLOUD_KEYS,mergeCloud} from './platform';

describe('cloud saves',()=>{
  const [save,settings]=CLOUD_KEYS;
  it('fills in only what this device does not have',()=>{
    expect(mergeCloud({[save]:'here'},{[save]:'old',[settings]:'cloud'})).toEqual({[settings]:'cloud'});
  });
  it('ignores foreign keys and broken values',()=>{
    expect(mergeCloud({},{[save]:12,other:'x'})).toEqual({});
  });
});
