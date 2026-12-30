import {expect,test} from 'vitest';
import {mayHaunt} from './glimpses';
import {THIN} from './monsters/thin';
import {newZoneSave,readZone} from '../zone/story';

test('somebody stands on a print only from the sixth gate on, one of eight at the most, never on a paper or a piece of the case',()=>{
  expect(mayHaunt(6,undefined,8,.1)).toBe(true);expect(mayHaunt(5,undefined,8,.1)).toBe(false);expect(mayHaunt(6,undefined,7,.1)).toBe(false);
  expect(mayHaunt(9,'doc:board',20,.1)).toBe(false);expect(mayHaunt(9,'mark:palm',20,.1)).toBe(false);expect(mayHaunt(9,undefined,20,.9)).toBe(false);
});
test('the thin one sees a face lit by the screen from nearer than a lamp and from further than a dark one',()=>{expect(THIN.seesScreen).toBe(9);expect(THIN.seesScreen).toBeGreaterThan(THIN.seesDark);expect(THIN.seesScreen).toBeLessThan(THIN.seesLit);});
test('the save keeps the list of photographs; one from before the camera opens as it was',()=>{
  const old=newZoneSave({x:6,y:0,z:57,yaw:0}),photos=[{n:1,gate:2,t:740,tag:'doc:guardNote'},{n:3,gate:2,t:900}];
  expect(readZone(JSON.stringify(old))!.photos).toBeUndefined();expect(readZone(JSON.stringify({...old,photos}))!.photos).toEqual(photos);expect(readZone(JSON.stringify({...old,photos:'all'}))!.photos).toBeUndefined();
});
