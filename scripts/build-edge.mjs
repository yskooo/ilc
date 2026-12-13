import {build} from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
const root='apps/cms/src/app/api/';
const paths=fs.readdirSync(root,{recursive:true}).map(p=>p.replaceAll('\\','/')).filter(p=>p.endsWith('/route.ts'));
const routes=paths.map((p,i)=>'import * as r'+i+' from "./'+root+p+'";').join('\n')+
  '\nexport default ['+paths.map((p,i)=>'['+JSON.stringify(p.split('/').slice(0,-1))+',r'+i+']').join(',')+'];';
await build({
  entryPoints:['scripts/platform/edge.js'],outfile:'supabase/functions/ilc/index.ts',
  format:'esm', platform:'neutral',target:'es2022',bundle:true,mainFields:['module','main'],
  banner:{js:"import { Buffer } from 'node:buffer'; import process from 'node:process'; const signingKey=Deno.env.get('ILC_SIGNING_KEY');"},
  alias:{'next/server':'./scripts/platform/response.js','@ilc/shared':'./packages/shared/src/index.ts',
    'fs':'node:fs','path':'node:path','crypto':'node:crypto'},
  define:{'process.env.NODE_ENV':'"production"','process.env.VERCEL':'true','process.env.JWT_SECRET':'signingKey',
    'process.env.BLOB_READ_WRITE_TOKEN':'undefined','process.env.ILC_ALLOW_DEV_SEED_PASSWORDS':'undefined'},
  external:['node:*'],tsconfig:'apps/cms/tsconfig.json',
  plugins:[{name:'routes',setup(b){
    b.onResolve({filter:/^ilc-routes$/},()=>({path:'routes',namespace:'ilc'}));
    b.onLoad({filter:/.*/,namespace:'ilc'},()=>({contents:routes,resolveDir:path.resolve('.')}));
    b.onResolve({filter:/^@vercel\/blob$/},()=>({path:'unused',namespace:'no-blob'}));
    b.onLoad({filter:/.*/,namespace:'no-blob'},()=>({contents:'throw new Error("Legacy storage disabled");'}));
  }}]
});
console.log('Bundled',paths.length,'ILC routes');
