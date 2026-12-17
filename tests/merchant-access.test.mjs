import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

test('Merchant links require admin, expire, are single-use and revoke old sessions', async()=>{
  const root=fileURLToPath(new URL('../',import.meta.url));
  const out=await build({absWorkingDir:root,stdin:{contents:`
    export {GET,POST} from './apps/cms/src/app/api/merchant/password/route';
    export {generateToken,hashPassword,verifyPassword,getUserFromRequest} from './apps/cms/src/lib/auth';
  `,resolveDir:root},bundle:true,platform:'node',format:'cjs',write:false,
    alias:{'next/server':'./scripts/platform/response.js','@ilc/shared':'./packages/shared/src/index.ts'},
    tsconfig:'apps/cms/tsconfig.json',external:['@vercel/blob'],
    define:{'process.env.VERCEL':'true','process.env.JWT_SECRET':JSON.stringify('a-local-only-secret-for-testing-123456789')}});
  const mod={exports:{}};
  new Function('module','require',out.outputFiles[0].text)(mod,createRequire(import.meta.url));
  const {GET,POST,generateToken,hashPassword,verifyPassword}=mod.exports;
  const email='store@example.test';
  const account={id:'m',email,role:'merchant',account_status:'active',password_hash:hashPassword('initial password')};
  const admin={id:'a',email:'boss@example.test',role:'admin',account_status:'active'};
  let data={users:[account,admin],audit_events:[]};
  globalThis.ilcStore={read:async()=>({data:structuredClone(data),versions:{}}),commit:async(_,changes)=>{Object.assign(data,changes);return true}};
  const request=(input,token)=>({headers:new Headers({authorization:'Bearer '+(token||'none')}),json:async()=>({email,...input})});
  const send=async(input,token)=>POST(request(input,token));
  const auth=generateToken(admin),old=generateToken(account);
  try {
    assert.equal((await send({action:'issue'},old)).status,403);
    assert.equal((await send({action:'request'})).status,200);
    const list=await (await GET(request({},auth))).json();
    assert.ok(list.accounts[0].requested);
    assert.equal(list.accounts[0].password_hash,undefined);
    const issue=async()=> (await (await send({action:'issue'},auth)).json()).key;
    const expired=await issue();
    data.users[0].reset_until=Date.now()-1;
    const reset={action:'reset',password:'the fresh password'};
    assert.equal((await send({...reset,key:expired})).status,400);
    const key=await issue();
    assert.equal(key.length,64);
    assert.ok(!JSON.stringify(data).includes(key));
    assert.equal((await send({...reset,key})).status,200);
    assert.ok(verifyPassword(reset.password,data.users[0].password_hash));
    assert.equal((await send({...reset,key})).status,400);
    const change={action:'change',current:reset.password,password:'one more password'};
    assert.equal((await send(change,old)).status,400);
    const fresh=generateToken(data.users[0]);
    assert.equal((await send({...change,current:'incorrect'},fresh)).status,400);
    assert.equal((await send(change,fresh)).status,200);
    assert.ok(verifyPassword(change.password,data.users[0].password_hash));
  }finally{delete globalThis.ilcStore}
});
