import { it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';

// Load real handlers with isolated private storage, never the project database.
it('saves a viewer application and admin change, but rejects a stale write', async () => {
  let version = 1;
  let stored;
  class BlobPreconditionFailedError extends Error {}
  const storage = {
    BlobPreconditionFailedError,
    async get() {
      if (!stored) return null;
      return { stream: new Response(stored).body, blob: { etag: 'W/"v' + version + '"' } };
    },
    async put(key, value, options) {
      if (stored) {
        assert.equal(options.ifMatch, '"v' + version + '"');
        if (conflict) throw new BlobPreconditionFailedError();
      }
      version++;
      stored = value;
    },
  };
  let conflict = false;
  function load(file, imports) {
    const url = new URL('../apps/cms/src/' + file, import.meta.url);
    const local = createRequire(url);
    const js = ts.transpileModule(readFileSync(url, 'utf8'), {
      compilerOptions: {module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022, esModuleInterop:true},
    }).outputText;
    const exports = {};
    new Function('require', 'exports', 'process', js)(
      key => imports[key] ?? local(key), exports,
      {cwd:process.cwd,env:{VERCEL:'1',BLOB_READ_WRITE_TOKEN:'test',ILC_INITIAL_ADMIN_HASH:'scrypt:fixture'}}
    );
    return exports;
  }
  const db = load('lib/db.ts', {'@vercel/blob':storage});
  const modules = {
    '@/lib/db':db,
    '@/lib/auth':{requireAdmin:()=>({user:{id:'test-admin'}}),getUserFromRequest:()=>null},
    '@/lib/rateLimit':{checkRateLimit:()=>({allowed:true,success:true})},
  };
  const applications = load('app/api/partner-applications/route.ts',modules);
  const categories = load('app/api/categories/route.ts',modules);
  const request = (method,body) => new Request('https://example.org/api/',{
    method,body:JSON.stringify(body),headers:{'content-type':'application/json'},
  });
  const first = (await (await categories.GET(request('GET'))).json()).categories[0];
  assert.equal((await categories.PUT(request('PUT',{id:first.id,is_visible:false}))).status,200);
  assert.equal(JSON.parse(stored).categories.find(c=>c.id===first.id).is_visible,false);
  const {cities,provinces} = JSON.parse(stored);
  const city = cities.find(c=>c.is_active);
  const province = provinces.find(p=>p.id===city.province_id);
  const response = await applications.POST(request('POST',{
    business_name:'Test Cafe',business_category:'Food & Dining',owner_representative:'Test Owner',
    email:'demo@example.org',contact_number:'09171234567',business_address:'123 Example Street',
    city_id:city.id,province_id:province.id,region_id:province.region_id,
    business_description:'Isolated test of the viewer merchant form.',
  }));
  assert.equal(response.status,201,await response.text());
  assert.equal(JSON.parse(stored).partner_applications.length,1);
  conflict = true;
  assert.equal((await categories.PUT(request('PUT',{id:first.id,is_visible:true}))).status,409);
  assert.equal(JSON.parse(stored).categories.find(c=>c.id===first.id).is_visible,false);
});
