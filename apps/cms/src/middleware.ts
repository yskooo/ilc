import { NextRequest, NextResponse } from 'next/server';

const DEFAULT_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:8081',
  'http://localhost:19006',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:8081',
  'https://app.islandlivingchannel.tv',
  'https://merchant.islandlivingchannel.tv',
  'https://admin.islandlivingchannel.tv',
];

function getAllowedOrigins(): string[] {
  const fromEnv = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_ORIGINS, ...fromEnv]));
}

export function middleware(req: NextRequest) {
  const origin = req.headers.get('origin') || '';
  const allowed = getAllowedOrigins();
  const isAllowedOrigin = origin && allowed.includes(origin);

  if (req.method === 'OPTIONS') {
    const preflight = new NextResponse(null, { status: 204 });
    if (isAllowedOrigin) {
      preflight.headers.set('Access-Control-Allow-Origin', origin);
      preflight.headers.set('Access-Control-Allow-Credentials', 'true');
    }
    preflight.headers.set('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
    preflight.headers.set(
      'Access-Control-Allow-Headers',
      'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization'
    );
    return preflight;
  }

  // Forward legacy dashboard traffic during the DNS transition. The gateway
  // verifies the public project key. ILC handlers verify the actual user session.
  const gateway = process.env.ILC_PUBLIC_ANON;
  const forwarded = new Headers(req.headers);
  forwarded.delete('x-ilc-session');
  if (req.headers.has('authorization')) forwarded.set('x-ilc-session',req.headers.get('authorization')!);
  if(gateway) forwarded.set('authorization','Bearer '+gateway);
  const res = gateway
    ? NextResponse.rewrite('https://dcbzmaavsbevytffodhk.supabase.co/functions/v1/ilc'+req.nextUrl.pathname.slice(4)+req.nextUrl.search,
        {request:{headers:forwarded}})
    : NextResponse.next();
  if (isAllowedOrigin) {
    res.headers.set('Access-Control-Allow-Origin', origin);
    res.headers.set('Access-Control-Allow-Credentials', 'true');
  }
  res.headers.set('Vary', 'Origin');
  return res;
}

export const config = {
  matcher: '/api/:path*',
};
