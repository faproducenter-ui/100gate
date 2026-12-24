// The page of audio-review.html as one file with every sound inside, to listen away from the computer: node scripts/audio/one-file.mjs <out.html>
import {readFileSync,writeFileSync} from 'node:fs';
const A='audio-review/',J=f=>JSON.parse(readFileSync(A+f)),voices=J('voices.json'),sounds=J('sounds.json'),data={};
for(const i of [...voices,...sounds])for(const v of i.variants)for(const f of [v.file,v.game])if(f)data[f]='data:audio/mpeg;base64,'+readFileSync(A+f).toString('base64');
let h=readFileSync('audio-review.html','utf8');const r=(a,b)=>{if(h.split(a).length!==2)throw new Error('not once: '+a.slice(0,50));h=h.replace(a,()=>b);};
r("const get=(u,d)=>fetch(u,{cache:'no-store'}).then(r=>r.ok?r.json():d).catch(()=>d);",`const DATA=${JSON.stringify(data)};let kept={};try{kept=JSON.parse(localStorage.getItem('100gate-choices')||'{}');}catch{}`);
r(/const \[voices,sounds,saved\]=.*?;\n/s.exec(h)[0],`const voices=${JSON.stringify(voices)},sounds=${JSON.stringify(sounds)},saved=kept;\n`);
r("player.src='/audio-review/'+v.file","player.src=DATA[v.file]");r("player.src='/audio-review/'+v.game","player.src=DATA[v.game]");
r(/let timer;const save=.*?\n/s.exec(h)[0],`const box=document.getElementById('answer'),save=()=>{count();try{localStorage.setItem('100gate-choices',JSON.stringify(choice));}catch{}
box.value=[...voices,...sounds].filter(i=>choice[i.id]?.pick!==undefined||choice[i.id]?.note).map(i=>{const c=choice[i.id];return i.title+': '+(c.pick===undefined?'не выбрано':c.pick==='none'?'ни один':i.variants.findIndex(v=>v.file===c.pick)+1)+(c.note?' ('+c.note+')':'');}).join('\\n');};\n`);
r('</main>\n','</main>\n<main><h2>Твой выбор</h2><p class="where">Скопируй и отправь в чат.</p><textarea id="answer" rows="8" readonly aria-label="Твой выбор текстом"></textarea><button id="copy">Скопировать</button></main>\n');
r("count();\n</script>","save();document.getElementById('copy').onclick=async e=>{box.select();try{await navigator.clipboard.writeText(box.value);}catch{document.execCommand('copy');}e.target.textContent='Скопировано';setTimeout(()=>e.target.textContent='Скопировать',1500);};\n</script>");
h=h.replace('Сохраняется само.','Внизу страницы текст для чата.').replace('Можно вернуться в чат.','Скопируй текст внизу и отправь в чат.');
writeFileSync(process.argv[2],h);console.log((h.length/1e6).toFixed(1),'MB');
