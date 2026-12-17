import {build} from 'esbuild';
import fs from 'node:fs';
const anon=process.env.ILC_PUBLIC_ANON || fs.readFileSync('.vercel/ilc-public-anon','utf8').trim();
if(JSON.parse(Buffer.from(anon.split('.')[1],'base64url')).role!=='anon')throw Error('Expected public role');
const endpoint='https://dcbzmaavsbevytffodhk.supabase.co/functions/v1/ilc';
for(const app of ['cms','merchant']){
  const folder='apps/'+app;
  const out='dist/cloudflare/'+app;
  fs.mkdirSync(out,{recursive:true});
  fs.cpSync(folder+'/public',out,{recursive:true});
  const title = app==='cms'?'ILC Admin':'ILC Merchant Dashboard';
  await build({stdin:{contents:`
      import { createRoot } from 'react-dom/client';
      import App from './${folder}/src/app/page';
      createRoot(document.getElementById('root')).render(<App />);
    `,loader:'tsx',resolveDir:process.cwd()},bundle:true,minify:true,platform:'browser',
    jsx:'automatic',tsconfig:folder+'/tsconfig.json',outfile:out+'/app.js',
    alias:{'next/image':'./scripts/platform/image.jsx','@ilc/shared':'./packages/shared/src/index.ts'},
    define:{'process.env.NEXT_PUBLIC_ADDRESS_SEARCH_URL':JSON.stringify(process.env.NEXT_PUBLIC_ADDRESS_SEARCH_URL||''),'process.env.NODE_ENV':'"production"','process.env.NEXT_PUBLIC_VIEWER_URL':'"https://ilc-app.expo.app"'}});
  fs.copyFileSync(folder+'/src/app/globals.css',out+'/app.css');
  await build({entryPoints:['scripts/platform/pages.js'],bundle:true,format:'esm',outfile:out+'/_worker.js',
    define:{PUBLIC_ANON:JSON.stringify(anon),ILC_ENDPOINT:JSON.stringify(endpoint)}});
  fs.writeFileSync(out+'/_routes.json',JSON.stringify({version:1,include:['/api/*'],exclude:[]}));
  fs.writeFileSync(out+'/_headers','/*\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  Referrer-Policy: strict-origin-when-cross-origin\n  Cache-Control: no-cache\n');
  fs.writeFileSync(out+'/index.html',`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><link rel="icon" type="image/png" href="${app==='cms'?'/brand/ilc-logo.png':'/ilc-light.png'}"><link rel="stylesheet" href="/app.css"></head><body><div id="root"></div><script defer src="/app.js"></script></body></html>`);
  console.log('Built',out);
}
