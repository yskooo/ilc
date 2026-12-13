'use client';

import React, { useEffect, useState } from 'react';
import { formatILCDate } from '@ilc/shared';
import type { db } from '@/lib/db';

type Overview = ReturnType<typeof db.getMerchantOverview>;

export default function MerchantPortalModule({ onApplications, onUsers }: { onApplications: () => void; onUsers: () => void }) {
  const [data, setData] = useState<Overview>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');

  async function load() {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/merchant-insights', { cache: 'no-store' });
      if (!res.ok) throw new Error('Could not refresh merchant insights.');
      setData(await res.json());
      setError('');
    } catch { setError('Could not refresh merchant insights. Try again.'); }
    finally { setBusy(false); }
  }
  useEffect(() => { void load(); }, []);
  const match = (...text: (string | undefined | null)[]) => text.join(' ').toLowerCase().includes(query.trim().toLowerCase());
  const listings = data?.merchants.filter(m => match(m.name, m.city)) || [];
  const offers = data?.offers.filter(o => match(o.title, o.merchant_name, o.city)) || [];
  const visits = data?.redemptions.filter(r => match(r.merchant_name, r.offer_title)) || [];

  return <div className="insights">
    <header className="report-row">
      <div><h1>Merchant insights</h1><p>Track how viewers discover local businesses and use their cards.</p></div>
      <button className="btn btn-secondary" disabled={busy} onClick={load}>{busy ? 'Refreshing…' : 'Refresh'}</button>
    </header>
    {error && <p role="alert">{error}</p>}
    {data && <>
      <div className="report-stats">
        {[
          ['Merchants', data.merchants.length], ['App users', data.members], ['App sessions', data.sessions],
          ['Video views', data.videoViews], ['Redemptions', data.summary.totalRedemptions], ['Points issued', data.summary.totalPointsAwarded],
        ].map(([label,value]) => <div className="card" key={label}><p>{label}</p><strong>{value.toLocaleString()}</strong></div>)}
      </div>
      <p className="report-note">Sessions and views use the latest 2,000 analytics events, including guest sessions. User and redemption totals cover all records.</p>
      <div className="report-row">
        <input type="search" className="input-field" aria-label="Search merchants and offers" placeholder="Search businesses, cities or offers" value={query} onChange={e => setQuery(e.target.value)} />
        <button className="btn btn-secondary" onClick={onUsers}>App users</button>
        <button className="btn btn-primary" onClick={onApplications}>Applications</button>
      </div>
      <section className="card"><h2>Merchant directory</h2>
        {listings.map(m => <article key={m.id}>
          <div className="report-row"><div><h3>{m.name}</h3><p>{m.city}</p></div>
            {!m.account ? <button className="btn btn-secondary btn-sm" onClick={onApplications}>Set up login</button> :
              <span className={m.active ? 'badge badge-active' : 'badge badge-draft'}>{m.active ? 'Active' : 'Inactive'}</span>}
          </div>
          <div className="report-counts">
            <span>{m.live} live offers</span><span>{m.views} views</span><span>{m.clicks} clicks</span>
            <span>{m.visits} redemptions</span><span>{m.points} pts</span>
          </div>
        </article>)}
        {!listings.length && <p>No matching merchants.</p>}
      </section>
      <section className="card"><h2>Promotions</h2>
        {offers.map(o => <article key={o.id} className="report-row">
          <div><h3>{o.title}</h3><p>{o.merchant_name} · {o.city}</p>
          <div className="report-counts"><span>{o.views} views</span><span>{o.clicks} clicks</span><span>+{o.points_awarded} pts</span></div></div>
          <span className={o.is_active ? 'badge badge-active' : 'badge badge-draft'}>{o.is_active ? 'Live' : 'Paused'}</span>
        </article>)}
        {!offers.length && <p>No matching offers.</p>}
      </section>
      <section className="card"><h2>QR redemptions</h2>
        <p>{data.summary.uniqueMembersServed} unique members served across all merchants</p>
        {visits.map(r => <article key={r.id} className="report-row">
          <div><h3>{r.offer_title}</h3><p>{r.merchant_name} · {formatILCDate(r.redeemed_at,true)}</p></div>
          <strong>+{r.points_earned} pts</strong>
        </article>)}
        {!visits.length && <p>No matching visits yet.</p>}
      </section>
    </>}
  </div>;
}
