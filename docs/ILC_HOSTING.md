# Island Living hosting

## Production data

The Supabase project `dcbzmaavsbevytffodhk` runs in Singapore in the Island Living Channel Free organization. The `ilc` Edge Function serves the shared route handlers with Supabase gateway verification and ILC authorization. Sign in again after the cutover. Matching an email address alone does not grant merchant access.

The migration stores each original array element as one JSONB record in `ilc_private.records`, keyed by collection and position. The original IDs and hashes remain intact. Settings and scalar values have one row each. Access to `ilc_read` and `ilc_commit` is restricted to the server. A version conflict aborts the entire save. This transitional adapter reads the full snapshot per request. Monitor egress and analytics growth before a large campaign. Move high-volume events to append-only tables with targeted queries as traffic grows.

Do not apply the historical prototype schema or seed to the hosted database. The private Blob store and the checksum-named backup under the ignored local `.vercel` folder are pre-cutover copies. They no longer receive new edits. Never restore them over current data without reconciling writes made since cutover. Back up the hosted project before changing schema. The one-time import script checks the input digest and refuses to overwrite a populated database.

## Release

1. Run `npm ci`, `npm run --prefix packages/shared build` and `node --test tests/backend.test.mjs tests/hosted-storage.test.mjs`.
2. Run `npm run build:edge`. Deploy the generated file with `supabase functions deploy ilc --remote=dcbzmaavsbevytffodhk --use-api`. Keep gateway JWT verification enabled. The function uses the existing private signing key and the Supabase-managed service credential. Never put those keys in the dashboards or Expo.
3. Set `ILC_PUBLIC_ANON` to the public legacy anon JWT for this project, or use the ignored local `.vercel/ilc-public-anon` file. Run `npm run build:pages`. Deploy `dist/cloudflare/cms` and `dist/cloudflare/merchant` as two Cloudflare Pages projects. Keep the generated worker and routes files. The worker forwards only API requests, including first-party ILC session cookies. Confirm staff sign-in survives a refresh and both dashboards reach the same locations API.
4. For Expo, set `EXPO_PUBLIC_API_URL` to `https://dcbzmaavsbevytffodhk.supabase.co/functions/v1/ilc`, `EXPO_PUBLIC_ILC_ANON` to the same public anon key, and `EXPO_PUBLIC_MERCHANT_URL` to the verified merchant URL. Run `npm run deploy:mobile-web`. Test guest Explore, banner paging and the merchant link on `https://ilc-app.expo.app`.
5. Keep the existing dashboard URL forwarding enabled until all clients and DNS records use the new URLs. The legacy CMS deployment needs `ILC_PUBLIC_ANON` for Supabase forwarding. Do not remove it or turn the original Blob copy back into a second writer.
