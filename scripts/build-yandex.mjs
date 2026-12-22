// The build for Yandex Games: `node scripts/build-yandex.mjs` -> dist-yandex/ and 100gate-yandex.zip next to it.
// 100gate.online is built by the usual `npm run build` and is not touched by anything here.
import {spawnSync} from 'node:child_process';
import {cp,mkdir,readdir,readFile,rm,stat} from 'node:fs/promises';
import path from 'node:path';

const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'dist-yandex'),zip=path.join(root,'100gate-yandex.zip');
/** Only what the game loads. antique-book.glb is CC BY-NC: it must never be in a build that carries advertising.
 * gait-*.json stay local until their licence has been read in full. */
const ASSETS=['favicon.svg','assets/iso/draco','assets/iso/tex','assets/iso/trailer-audio',
  ...['road','car','backpack','house'].map(n=>`assets/iso/trailer/${n}-lite.glb`),
  ...['alexei-10.glb','flashlight.glb','backpack-2.glb','key-tag.glb','viewmodel-9.glb','door-kit.glb','phone-sfm.glb','cctv-cam.glb','fusebox.glb','battery9v.glb','paper-inspect-2.glb','station-1.glb',
    'station-1.json','station-walk-1.png','grip.json'].map(n=>`assets/iso/${n}`)];
const run=(cmd,args,cwd=root)=>{const r=spawnSync(cmd,args,{cwd,stdio:'inherit'});if(r.status!==0)throw new Error(`${path.basename(cmd)} failed`);};

await rm(out,{recursive:true,force:true});await rm(zip,{force:true});   // both are made by this script only
run(process.execPath,[path.join(root,'node_modules/vite/bin/vite.js'),'build','--mode','yandex','--outDir',out,'--logLevel','warn']);
for(const a of ASSETS){const to=path.join(out,a);await mkdir(path.dirname(to),{recursive:true});await cp(path.join(root,'public',a),to,{recursive:true});}

// --- what the moderators' rules ask of the archive
const files=(await readdir(out,{recursive:true,withFileTypes:true})).filter(f=>f.isFile()).map(f=>path.relative(out,path.join(f.parentPath,f.name)).replaceAll('\\','/'));
const problems=[];let bytes=0;
for(const f of files){bytes+=(await stat(path.join(out,f))).size;if(!/^[\w./-]+$/.test(f))problems.push(`file name: ${f}`);if(/\.map$|antique-book|gait-/.test(f))problems.push(`must not ship: ${f}`);}
if(bytes>100*1024*1024)problems.push(`${(bytes/1048576).toFixed(1)} MB is over the 100 MB limit`);
const html=await readFile(path.join(out,'index.html'),'utf8');
if(!(html.indexOf('src="/sdk.js"')>0&&html.indexOf('src="/sdk.js"')<html.indexOf('type="module"')))problems.push('sdk.js is not loaded before the game');
for(const f of files.filter(f=>f.endsWith('.js')))for(const host of ['//sketchfab.com','//mocap.cs.cmu.edu','railway.app','100gate.online'])if((await readFile(path.join(out,f),'utf8')).includes(host))problems.push(`external address ${host} in ${f}`);
if(problems.length){console.error('NOT READY:\n - '+problems.join('\n - '));process.exit(1);}

const names=await readdir(out);
if(process.platform==='win32')run('C:/Windows/System32/tar.exe',['-a','-c','-f',zip,...names],out);else run('zip',['-qr',zip,...names],out);
console.log(`OK: ${files.length} files, ${(bytes/1048576).toFixed(1)} MB; archive ${((await stat(zip)).size/1048576).toFixed(1)} MB`);
