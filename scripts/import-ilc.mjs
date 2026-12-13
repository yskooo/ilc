// Usage: pipe the Supabase CLI's projects api-keys JSON to this script.
import fs from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import crypto from 'node:crypto';
const [ref,file] = process.argv.slice(2);
if (!/^[a-z]{20}$/.test(ref)) throw Error('Invalid project');
const keys = JSON.parse(fs.readFileSync(0,'utf8').replace(/^\uFEFF/,''));
const token = keys.find(k=>k.name==='service_role')?.api_key;
if (!token) throw Error('Missing project key');
const raw = fs.readFileSync(file);
if (!file.endsWith('backup-'+crypto.createHash('sha256').update(raw).digest('hex')+'.json')) throw Error('Backup checksum mismatch');
const source=JSON.parse(raw);
async function rpc(name,body) {
  const res=await fetch('https://'+ref+'.supabase.co/rest/v1/rpc/'+name,{
    method:'POST', redirect:'error', headers:{apikey:token, Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify(body)
  });
  if(!res.ok) throw Error(name+' failed '+res.status);
  return res.json();
}
let {data}=await rpc('ilc_read',{});
if(data===null){
  if (!await rpc('ilc_commit',{expected:{},changes:source})) throw Error('Database changed');
  data=(await rpc('ilc_read',{})).data;
}
if(!isDeepStrictEqual(source,data)) {
  console.log('Mismatch in',Object.keys(source).filter(k=>!isDeepStrictEqual(source[k],data[k])));
  throw Error('Import differs. Refusing to overwrite.');
}
console.log('Verified every field and record in',Object.keys(source).length,'collections.');
