// node scripts/loop/menu/shots.mjs <folder> [WxH] [extra query]  -> pause and settings of each look, taken side by side
import {launch} from '../lib.mjs';import {mkdirSync} from 'node:fs';
const [out,size='1920x1080',extra='']=process.argv.slice(2),[width,height]=size.split('x').map(Number);mkdirSync(out,{recursive:true});const b=await launch('strong');
await Promise.all(['tape','stencil','hand'].map(async look=>{const p=await b.newPage({viewport:{width,height}}),err=[];p.on('pageerror',e=>err.push(e.message));p.on('console',m=>m.type()==='error'&&err.push(m.text()));
 await p.goto(`http://localhost:5173/scripts/loop/menu/?look=${look}${extra}`);await p.waitForSelector('body[data-ready] .pm-list');await p.waitForTimeout(1500);await p.screenshot({path:`${out}/${look}-1.jpg`,type:'jpeg',quality:92});
 await p.keyboard.press('ArrowDown');await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');await p.waitForSelector('.pm-panel');await p.waitForTimeout(500);await p.screenshot({path:`${out}/${look}-2.jpg`,type:'jpeg',quality:92});
 const o=await p.evaluate(()=>{const s=document.querySelector('.pm-scroll');return `scroll ${s.scrollHeight}/${s.clientHeight}`;});console.log(look,o,err.length?err.slice(0,3):'no errors');}));await b.close();
