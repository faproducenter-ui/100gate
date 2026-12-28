import {readFileSync} from 'node:fs';
import {afterEach,describe,expect,it} from 'vitest';
import {pickLang,setLang,tr} from './lang';
import {newZoneSave,objective,type ZoneSave} from './story';
import {newShift} from '../loop/gates';
/** the way through the switchroom and the computer, which waits behind the first gates */
const oldWay=(at:Parameters<typeof newZoneSave>[0]):ZoneSave=>({...newZoneSave(at),shift:{...newShift(),n:100,accu:{at:'shelf',x:0,z:0}}});

afterEach(()=>setLang('ru'));
describe('the second language',()=>{
  it('has a twin for every Russian text in the code',()=>{
    setLang('en');const missing:string[]=[];
    // pieces of longer texts (see PATTERNS), and what is never shown
    const parts=new Set(['Плёнка ','Замкнуть линейные ящики на площади: ','Найти: ',' МБ','Aя1','АбвAbc','Русский']);
    for(const f of ['story.ts','os.ts','ui.tsx','ZonePage.tsx','titleMenu.ts','feed.js','../film/intro.ts','../boot/screen.ts','../loop/Menu.tsx','../loop/start.ts','../loop/slides.ts','../loop/gates.ts','../loop/orders.ts','../loop/shift.ts','../loop/paper.ts']){
      const src=readFileSync(new URL(f,import.meta.url),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
      for(const m of src.matchAll(/(?:'|=")((?:[^'"\\\n]|\\.)*)['"]/g)){const t=m[1]!.replaceAll('\\n','\n');if(/[а-яё]/i.test(t)&&!parts.has(t)&&/[а-яё]/i.test(tr(t)))missing.push(f+': '+t);}
    }
    expect(missing).toEqual([]);
  });
  it('translates texts put together from pieces',()=>{
    setLang('en');const s={...oldWay({x:0,y:0,z:0,yaw:0}),power:true,fuse:true,login:true};
    expect(tr(objective(s))).toBe('Close the line boxes on the square: by the wheel, by the kiosk, by the tram');
    for(const t of ['Линия замкнута. Осталось ящиков: 2.','Плёнка 3',objective({...oldWay({x:0,y:0,z:0,yaw:0}),read:['guardNote']})])expect(tr(t)).not.toMatch(/[а-яё]/i);
  });
  it('speaks Russian where Russian is read, English everywhere else',()=>{for(const [c,l] of [['ru','ru'],['ru-RU','ru'],['kk','ru'],['en','en'],['tr','en'],['',"ru"]] as const)expect(pickLang(c)).toBe(l);});
});
