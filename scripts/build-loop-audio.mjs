// Builds the sounds of the hundred gates from recordings with ffmpeg. No oscillators, no noise: only recordings, cut and laid over each other.
// node scripts/build-loop-audio.mjs review [names]   every variant, for /audio-review.html (audio-review/, not in the repository)
import {readdirSync,mkdirSync,writeFileSync,existsSync,readFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import path from 'node:path';
import {RECIPES} from './audio/recipes.mjs';
const SRC=process.env.SOUND_SRC??'C:/Users/libde/100gate-tools/sound',DIRS=[`${SRC}/src`,`${SRC}/oga`,'public/assets/zone/audio'],OUT='audio-review';
const files=DIRS.flatMap(d=>existsSync(d)?readdirSync(d).map(f=>`${d}/${f}`):[]);
const find=n=>{const l=files.filter(f=>path.basename(f).includes(n));if(l.length!==1)throw new Error(`"${n}" matches ${l.length} files`);return l[0];};
const run=args=>new Promise((ok,no)=>{const p=spawn('ffmpeg',['-hide_banner','-nostdin','-y',...args]);let e='';p.stderr.on('data',d=>e+=d);p.on('close',c=>c?no(new Error(e.slice(-900))):ok(e));});
/** rooms, by a few short reflections; `drift`: the pitch wanders like a worn tape */
const FX={hall:'aecho=0.9:0.55:47|83|131|197:0.30|0.24|0.17|0.10',room:'aecho=0.92:0.6:23|41|67:0.22|0.15|0.09',
 drift:'vibrato=f=0.6:d=0.55,aecho=0.9:0.6:90|170|290|430:0.45|0.34|0.24|0.15,lowpass=f=3400',driftlong:'vibrato=f=0.4:d=0.8,aecho=0.9:0.7:120|260|420|640|900:0.55|0.46|0.36|0.26|0.18,lowpass=f=2600',
 helmet:'equalizer=f=320:t=q:w=3:g=8,equalizer=f=860:t=q:w=5:g=6,lowpass=f=3600,aecho=0.9:0.6:9|17|29:0.35|0.25|0.15'};
export function graph(layers,len,fx){
  const args=[],chains=layers.map((l,i)=>{
    args.push('-ss',String(l.s),'-t',String(l.d),'-i',find(l.f));const r=l.r??1,d=l.d/r,c=['aresample=48000','aformat=channel_layouts=stereo'];
    if(r!==1)c.push(`asetrate=${Math.round(48000*r)}`,'aresample=48000');if(l.rev)c.push('areverse');
    if(l.hp)c.push(`highpass=f=${l.hp}`);if(l.lp)c.push(`lowpass=f=${l.lp}`);
    c.push(`afade=t=in:d=${l.fi??.004}`,`afade=t=out:st=${Math.max(0,d-(l.fo??.03)).toFixed(3)}:d=${l.fo??.03}`,`volume=${l.g??0}dB`);if(l.at)c.push(`adelay=${Math.round(l.at*1000)}:all=1`);
    return`[${i}:a]${c.join(',')}[l${i}]`;});
  const mix=`${layers.map((_,i)=>`[l${i}]`).join('')}amix=inputs=${layers.length}:normalize=0:duration=longest,highpass=f=30${fx?','+fx:''},atrim=0:${len},afade=t=out:st=${len-.12}:d=0.12`;
  return{args,filter:`${chains.join(';')};${mix}`};
}
const DB=(e,k)=>+(e.match(new RegExp(k+': (-?[\\d.]+) dB'))?.[1]??0);
async function build(out,layers,len,fx){
  const {args,filter}=graph(layers,len,fx),e=await run([...args,'-filter_complex',`${filter},volumedetect[o]`,'-map','[o]','-f','null','-']),gain=-3-DB(e,'max_volume');
  await run([...args,'-filter_complex',`${filter},volume=${gain.toFixed(2)}dB[o]`,'-map','[o]','-ac','2','-b:a','128k',out]);
  return{mean:+(DB(e,'mean_volume')+gain).toFixed(1)};
}
/** how a voice sounds in the game (section 14): the bands and the room of the machine it comes from */
export const VOICE={
 tape:'highpass=f=180,lowpass=f=5200,vibrato=f=0.9:d=0.06,acompressor=threshold=-20dB:ratio=3,volume=1.5,asoftclip=type=tanh',
 phone:'highpass=f=300,highpass=f=300,lowpass=f=3400,lowpass=f=3400,acompressor=threshold=-24dB:ratio=5,volume=2.2,asoftclip=type=atan',
 horn:'highpass=f=400,highpass=f=400,lowpass=f=4000,volume=3,asoftclip=type=atan,aecho=0.85:0.7:90|190|330|520|800|1150:0.5|0.38|0.28|0.2|0.12|0.07',
 dry:'highpass=f=70'};
const ROLES={ilya:['Илья, герой','Плёнки, трейлер, короткие реплики','tape'],kovalchuk:['Ковальчук, голос в телефоне','Восемь звонков и ворота 70','phone'],dispatcher:['Диспетчер','Громкоговоритель','horn'],lecturer:['Лектор','Ворота 21–30','dry'],entertainer:['Затейник','Громкоговорители парка, ворота 41–50','horn']};
const TAKES={ilya:['Почти шёпот','Глубже, вымотанный','Ровный, сдерживает страх','Моложе, голос дрожит','Прокуренный, глотает слова'],kovalchuk:['Очень низкий, с хрипом','Тонкий старческий, мягкий','Тёплый, как у деда','Монотонный, полусонный','Хриплый, с тихой усмешкой'],
 dispatcher:['Низкий и холодный','Чистый, как на вокзале','Казённый, скучающий','Мягкий и вежливый','Сухой, по слогам'],lecturer:['Высокий и скрипучий','Глухой, пыльный','Почти без дыхания','Педантичный, чёткий','Дрожащий, терпеливый'],entertainer:['Звонкий, тянет гласные','Бархатный баритон','Охрипший, но улыбается','Слишком приветливый','Зазывала, как сломанная игрушка']};
if(process.argv[2]==='voices'){
  const dir=process.env.VOICES??'C:/Users/libde/100gate-tools/voices',list=[];mkdirSync(OUT,{recursive:true});
  await Promise.all(Object.entries(ROLES).map(async([id,[title,where,fx]])=>{const item={id:'voice_'+id,title,where,variants:[]};list.push(item);
    for(let k=1;k<=5;k++){const src=`${dir}/${id}-${k}.wav`;if(!existsSync(src))continue;const f=`${id}-${k}.mp3`,g=`${id}-${k}-game.mp3`,trim='silenceremove=start_periods=1:start_threshold=-50dB';
      await run(['-i',src,'-af',`${trim},loudnorm=I=-18:TP=-2`,'-ar','48000','-b:a','96k',`${OUT}/${f}`]);if(fx!=='dry')await run(['-i',src,'-af',`${trim},loudnorm=I=-20:TP=-3,${VOICE[fx]},apad=pad_dur=0.8,loudnorm=I=-18:TP=-2`,'-ar','48000','-b:a','96k',`${OUT}/${g}`]);
      item.variants.push({file:f,name:TAKES[id][k-1],...fx!=='dry'?{game:g}:{}});}}));
  const order=Object.keys(ROLES);list.sort((a,b)=>order.indexOf(a.id.slice(6))-order.indexOf(b.id.slice(6)));writeFileSync(`${OUT}/voices.json`,JSON.stringify(list,null,1));console.log(list.map(i=>i.id+' '+i.variants.length).join(', '));
}
if(process.argv[2]==='review'){
  const only=process.argv[3]?.split(','),jobs=[],list=[];mkdirSync(OUT,{recursive:true});
  for(const [id,r] of Object.entries(RECIPES)){const item={id,title:r.title,where:r.where,variants:[]};list.push(item);
    r.v.forEach(([name,layers,fx],i)=>{const file=`${id}-${i+1}.mp3`;item.variants.push({file,name,sources:[...new Set(layers.map(l=>path.basename(find(l.f))))]});if(!only||only.includes(id))jobs.push([file,layers,r.len,FX[fx??r.echo]]);});}
  let bad=0;await Promise.all(Array.from({length:4},async()=>{for(let j;j=jobs.shift();){try{const m=await build(`${OUT}/${j[0]}`,j[1],j[2],j[3]);console.log(j[0],m.mean,'dB mean');}catch(e){bad++;console.log('FAIL',j[0],e.message.slice(0,200));}}}));
  writeFileSync(`${OUT}/sounds.json`,JSON.stringify(list,null,1));process.exitCode=bad?1:0;
}
