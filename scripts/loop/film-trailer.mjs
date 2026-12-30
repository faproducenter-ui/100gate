// The whole opening and ten seconds of the game after it, with its sound: node scripts/loop/film-trailer.mjs <out.mp4>
import {launch,open} from './lib.mjs';import {reel} from './reel.mjs';
const b=await launch(process.env.GPU??'strong'),r=reel(b),{page,errors}=await open(b,{width:1280,height:720,quality:'medium',seed:false});
await page.getByTestId('iso-start').click();const yes=page.getByTestId('iso-confirm');if(await yes.isVisible().catch(()=>false))await yes.click();
await page.waitForFunction(()=>window.zone?.state.mode==='film'&&window.zone.state.filmT>=0,null,{timeout:30000});await r.start(page,process.argv[2]);
await page.waitForFunction(()=>window.zone.state.mode==='play',null,{timeout:110000});const T=Date.now();
await page.mouse.click(640,360);await page.waitForTimeout(1500);await page.keyboard.down('KeyW');await page.waitForTimeout(6500);await page.keyboard.up('KeyW');await page.waitForTimeout(Math.max(0,10000-(Date.now()-T)));
const s=await r.stop();console.log('errors',errors.length,errors.slice(0,3));process.exit(s);
