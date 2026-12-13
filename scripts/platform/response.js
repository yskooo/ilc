// Fetch-compatible subset used by the shared route handlers.
export class NextResponse extends Response {
  static json(value, init={}) {
    const headers = new Headers(init.headers);
    headers.set('Content-Type','application/json; charset=utf-8');
    return new NextResponse(JSON.stringify(value), {...init, headers});
  }
  get cookies() {
    const set = (name, value, options={}) => {
      this.headers.append('Set-Cookie',name+'='+encodeURIComponent(value)+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+(options.maxAge??0));
    };
    return {set, delete:name=>set(name,'')};
  }
}
