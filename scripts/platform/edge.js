import routes from 'ilc-routes';

async function rpc(name, body) {
  const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const res=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/rpc/'+name,{
    method:'POST',redirect:'error',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify(body)
  });
  if (!res.ok) throw new Error('Database unavailable');
  return res.json();
}
globalThis.ilcStore={
  read:()=>rpc('ilc_read',{}),
  commit:(expected,changes)=>rpc('ilc_commit',{expected,changes}),
};

async function handle(req) {
  const url = new URL(req.url);
  const parts = url.pathname.replace(/^\/(?:functions\/v1\/)?ilc\//,'').split('/');
  const route = routes.find(([partsToMatch])=>partsToMatch.length===parts.length &&
    partsToMatch.every((item,i)=> item===parts[i] || (item==='[id]' && !!parts[i])));
  const handler = route?.[1]?.[req.method];
  if (!handler) return Response.json({error:'Unknown route.'},{status:404});
  const headers = new Headers(req.headers);
  headers.delete('authorization');
  const session=headers.get('x-ilc-session');
  if (session) headers.set('authorization',session);
  req = new Request(req,{headers});
  const cookies = new Map((req.headers.get('cookie')||'').split(/;\s*/).map(pair=>pair.split('=')));
  Object.assign(req,{nextUrl:url,cookies:{get:name=>cookies.has(name)?{value:cookies.get(name)}:undefined}});
  return handler(req,{params:{id:decodeURIComponent(parts.at(-1))}});
}

Deno.serve(async req=>{
  const origin=req.headers.get('origin');
  let result;
  try {
    if (req.method==='OPTIONS') {
      result=new Response(null,{status:204});
    } else if (req.method==='POST' && new URL(req.url).pathname.endsWith('/analytics')) {
      // Explore can report an app open and a banner impression together. Replay
      // only a rejected analytics commit, with a fresh snapshot and deduplication.
      for (let attempt=0; attempt<3; attempt++) {
        result=await handle(attempt===2 ? req : req.clone());
        if (result.status!==409 || attempt===2) break;
        await result.body?.cancel();
        await new Promise(resolve=>setTimeout(resolve,40*(attempt+1)+Math.random()*75));
      }
    } else {
      result=await handle(req);
    }
  } catch(e) {
    console.error('Route failed',e.name);
    result=Response.json({error:'Request failed. Please retry.'},{status:500});
  }
  const headers = new Headers(result.headers);
  headers.set('Cache-Control','private, no-store');
  headers.set('Vary','Origin');
  if(['https://ilc-app.expo.app','https://app.islandlivingchannel.tv','http://localhost:8081'].includes(origin)){
    headers.set('Access-Control-Allow-Origin',origin);
    headers.set('Access-Control-Allow-Methods','GET,POST,PUT,DELETE,PATCH,OPTIONS');
    headers.set('Access-Control-Allow-Headers','content-type, authorization, accept, x-ilc-session, apikey');
  }
  return new Response(result.body,{status:result.status,headers});
});
