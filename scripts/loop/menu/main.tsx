// The three looks of the pause over a kept frame of the game: /scripts/loop/menu/?look=tape|stencil|hand&open=settings&lang=en&frame=<url>
import {createRoot} from 'react-dom/client';import {useState} from 'react';
import {PauseMenu,type MenuItem,type MenuLook,type MenuSettings} from '../../../src/loop/PauseMenu';import {DEFAULTS} from '../../../src/zone/settings';import {setLang} from '../../../src/zone/lang';
const q=new URLSearchParams(location.search);setLang(q.get('lang')==='en'?'en':'ru');
const img=new Image();img.src=q.get('frame')??'/docs/menu/frame.jpg';await img.decode();
await Promise.all(['Type','Hand','Pen','Stencil'].map(f=>document.fonts.load(`20px "Gate ${f}"`,'АбвAbc')));
function App(){const [open,setOpen]=useState<MenuItem|null>(q.get('open') as MenuItem|null),[s,setS]=useState<MenuSettings>({...DEFAULTS,bright:1,textScale:+(q.get('ts')??1)});
  return <div style={{position:'fixed',inset:0}}><PauseMenu frame={img} look={(q.get('look')??'tape') as MenuLook} goal={q.get('goal')??'Найти: предохранитель, касса автодрома'} open={open} calm={q.has('calm')||s.reducedFlicker} settings={s} patch={v=>setS(o=>({...o,...v}))} choose={i=>setOpen(i==='settings'?i:null)} licences={()=>{}}/></div>;}
createRoot(document.getElementById('r')!).render(<App/>);document.body.dataset.ready='1';
