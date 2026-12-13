// Serve the existing dashboards as static Pages assets. Keep cookies first-party.
export default {
  async fetch(request, env) {
    const url=new URL(request.url);
    if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(request);
    const origin=request.headers.get('Origin');
    if(origin && origin!==url.origin && !['GET','HEAD'].includes(request.method))
      return new Response('Invalid origin',{status:403});
    const headers=new Headers();
    for(const name of ['content-type','accept','cookie']){
      const value=request.headers.get(name);
      if(value)headers.set(name,value);
    }
    headers.set('Authorization','Bearer '+PUBLIC_ANON);
    if(request.headers.has('authorization'))headers.set('x-ilc-session',request.headers.get('authorization'));
    const response=await fetch(ILC_ENDPOINT+url.pathname.slice(4)+url.search,{
      method:request.method,headers,body:request.body ? await request.arrayBuffer() : undefined,redirect:'manual',
    });
    const output=new Headers({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});
    for(const name of ['content-type','content-disposition','set-cookie']){
      const value=response.headers.get(name);
      if(value)output.set(name,value);
    }
    return new Response(response.body,{status:response.status,headers:output});
  }
};
