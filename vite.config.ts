import path from "path"
import {readFileSync,writeFileSync} from "fs"
import react from "@vitejs/plugin-react"
import { defineConfig, loadEnv } from "vite"
import gameBuildOutput from "./scripts/build-output"

// https://vite.dev/config/
export default defineConfig(({mode})=>({
  base: './',
  // The production story mode uses the same public backup endpoint as the
  // deployed game. Do not copy any other env variables into the bundle.
  define: mode==='story-production' ? {
    'import.meta.env.VITE_SAVE_API':JSON.stringify(process.env.VITE_SAVE_API??
      loadEnv('production',process.cwd(),'VITE_SAVE_API').VITE_SAVE_API??''),
  }:undefined,
  plugins: [react(), gameBuildOutput(), {
    // /audio-review.html, development only: what the player's ear has chosen goes to docs/audio-choices.json
    name: 'audio-choices',
    apply: 'serve' as const,
    configureServer(server) {
      const file=path.resolve(__dirname,'docs/audio-choices.json');
      server.middlewares.use('/__audio-choices',(req,res)=>{
        res.setHeader('Content-Type','application/json');
        if(req.method!=='POST'){try{res.end(readFileSync(file));}catch{res.end('{}');}return;}
        let body='';req.on('data',d=>{body+=d;if(body.length>2e5)req.destroy();});
        req.on('end',()=>{try{writeFileSync(file,JSON.stringify(JSON.parse(body),null,1)+'\n');res.end('{}');}catch{res.statusCode=400;res.end('{}');}});
      });
    },
  }, ...(mode==='yandex' ? [{
    // Yandex Games serves its SDK from the game's own address; it has to be there before the game's script
    name: 'yandex-sdk',
    transformIndexHtml: () => [{ tag: 'script', attrs: { src: '/sdk.js' }, injectTo: 'head-prepend' as const }],
  }] : [])],
  // the archive for Yandex carries only the files the game uses: scripts/build-yandex.mjs copies them
  ...(mode==='yandex' ? { build: { copyPublicDir: false } } : {}),
  server: {
    port: 3000,
    // Blender and evidence writers lock large binary files on Windows. These
    // are not source modules: watching them caused an EBUSY dev-server crash.
    // They remain available via HTTP; refresh asset review pages after export.
    watch: { ignored: ['**/*.blend', '**/*.blend[0-9]*', '**/*.glb', '**/outputs/**', '**/art/**'] },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
