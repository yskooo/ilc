'use client';

import { useEffect, useRef, useState } from 'react';
import { formatILCDate, MemberGift, WelcomeGift } from '@ilc/shared';

const empty = {title:'', description:'', redemption_instructions:'', validity_days:30, new_member_only:true};
type Voucher = MemberGift & {user_display_name?: string};

export default function WelcomeGiftsModule({onChanged}: {onChanged: () => void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [gifts,setGifts] = useState<WelcomeGift[]>([]);
  const [issued,setIssued] = useState<Voucher[]>([]);
  const [showIssued,setShowIssued] = useState(false);
  const [search,setSearch]=useState('');
  const [filter,setFilter]=useState('');
  const statusOf=(v:Voucher)=>v.status==='active'&&Date.parse(v.expires_at)<=Date.now()?'expired':v.status;
  const matches=(text:string)=>text.toLowerCase().includes(search.trim().toLowerCase());
  const records=issued.filter(v=>(!filter||statusOf(v)===filter)&&matches([v.gift?.title,v.user_display_name,v.redemption_code].join(' ')));
  const [editId,setEditId] = useState('');
  const [draft,setDraft] = useState(empty);
  const [error,setError] = useState('');
  const [pending,setPending] = useState(false);
  const [loading,setLoading] = useState(true);

  async function load() {
    try {
      const [a,b] = await Promise.all([fetch('/api/gifts'),fetch('/api/member-gifts?all=true')]);
      if (!a.ok || !b.ok) throw new Error();
      setGifts((await a.json()).gifts);
      setIssued((await b.json()).member_gifts);
      setError('');
    } catch { setError('Could not load gifts. Please refresh.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  function open(g?: WelcomeGift) {
    setError('');
    setEditId(g?.id || '');
    setDraft(g ? {title:g.title, description:g.description, redemption_instructions:g.redemption_instructions,
      validity_days:g.validity_days, new_member_only:g.new_member_only} : empty);
    dialog.current?.showModal();
  }
  async function save(id: string, body: Partial<WelcomeGift>) {
    if (pending) return;
    setPending(true);
    setError('');
    try {
      const res = await fetch(id ? '/api/gifts/' + id : '/api/gifts', {
        method:id ? 'PUT' : 'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Unable to save.');
      dialog.current?.close();
      setSearch("");setFilter("");setShowIssued(false);
      await load();
      onChanged();
    } catch (e) { setError(e instanceof Error ? e.message : 'Check your connection.'); }
    finally { setPending(false); }
  }
  return <div className="gift-admin">
    <header className="report-row">
      <div><h1>Welcome gifts</h1><p>Choose what viewers see in Rewards.</p></div>
      <button className="btn btn-primary" onClick={() => open()}>+ New gift</button>
    </header>
    <div className="gift-tools"><div className="levels">
      <button aria-pressed={!showIssued} onClick={() => {setSearch("");setFilter("");setShowIssued(false)}}>Gifts · {gifts.length}</button>
      <button aria-pressed={showIssued} onClick={() => {setSearch("");setFilter("");setShowIssued(true)}}>Issued · {issued.length}</button>
    </div>
      <input className="input-field" type="search" aria-label="Search gifts" value={search} placeholder={showIssued?'Gift, member or code':'Search gifts'} onChange={e=>setSearch(e.target.value)}/>
      {showIssued && <select aria-label="Voucher status" className="input-field" value={filter} onChange={e=>setFilter(e.target.value)}>
        <option value="">All statuses</option>{Array.from(new Set(issued.map(statusOf))).map(st=><option key={st} value={st}>{st}</option>)}
      </select>}
    </div>
    {error && !dialog.current?.open && <p role="alert">{error}</p>}
    {loading ? <p>Loading gifts…</p> : showIssued ? <section className="card ledger">
      {!issued.length && <p>No gifts issued yet.</p>}
      {!!issued.length && !records.length && <p>No matching vouchers.</p>}
      {records.map(v => <article className="report-row" key={v.id}>
        <div><h3>{v.gift?.title || 'Welcome gift'}</h3><p>{v.user_display_name}</p></div>
        <code>{v.redemption_code}</code>
        <div><p>Issued {formatILCDate(v.issued_at)}</p><p>{v.redeemed_at ? 'Used ' + formatILCDate(v.redeemed_at,true) : 'Expires ' + formatILCDate(v.expires_at)}</p></div>
        <span className={'badge '+(statusOf(v)==='active'?'badge-active':'badge-archived')}>{statusOf(v)}</span>
      </article>)}
    </section> : <>
      {!gifts.length && <p>Create your first welcome gift.</p>}
      {!!gifts.length && !gifts.some(g=>matches(g.title)) && <p>No matching gifts.</p>}
      {gifts.filter(g=>matches(g.title)).map(g => {
        const status = !g.is_active ? 'Paused' : Date.parse(g.starts_at)>Date.now() ? 'Scheduled' :
          g.ends_at && Date.parse(g.ends_at)<Date.now() ? 'Ended' : 'Live';
        return <article className="card report-row gift-entry" key={g.id}>
          <svg className="gift-icon" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.7" strokeLinejoin="round">
            <path d="M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8c0-6-7-7-7-3 0 3 4 3 7 3s7 0 7-3c0-4-7-3-7 3Z"/>
          </svg>
          <div>
            <span className={'badge ' + (status === 'Live' ? 'badge-active' : 'badge-archived')}>{status}</span>
            <h3>{g.title}</h3><p>{g.description}</p>
            <p>{g.new_member_only ? 'New members' : 'All members'} · {g.validity_days} days · {issued.filter(v => v.gift_id===g.id).length} issued</p>
            {g.ends_at && <p>Offer ends {formatILCDate(g.ends_at)}</p>}
          </div>
          <button className="btn btn-secondary" onClick={() => open(g)}>Edit</button>
          {status !== 'Ended' && <button className="btn btn-secondary" disabled={pending} onClick={() => save(g.id,{is_active:!g.is_active})}>
            {g.is_active ? 'Pause' : 'Resume'}
          </button>}
        </article>;
      })}
      <p>Pausing hides a gift and stops redemption. Existing expiry dates stay the same.</p>
    </>}
    <dialog ref={dialog} aria-labelledby="gift-heading" onCancel={e => {if (pending) e.preventDefault();}}>
      <form onSubmit={e => {e.preventDefault(); void save(editId,draft);}}>
        <header className="report-row"><h2 id="gift-heading">{editId ? 'Edit gift' : 'New welcome gift'}</h2>
          <button type="button" className="btn btn-secondary" disabled={pending} aria-label="Close" onClick={() => dialog.current?.close()}>✕</button>
        </header>
        <label>Gift name<input className="input-field" required maxLength={90} placeholder="A welcome drink" value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})} /></label>
        <label>What members get<textarea className="input-field" required rows={2} maxLength={500} value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})} /></label>
        <label>How to redeem<textarea className="input-field" required rows={2} maxLength={500} placeholder="Show your code at the front desk." value={draft.redemption_instructions} onChange={e=>setDraft({...draft,redemption_instructions:e.target.value})} /></label>
        <div className="gift-options">
          <label>Available to<select className="input-field" value={draft.new_member_only?'new':'all'} onChange={e=>setDraft({...draft,new_member_only:e.target.value==='new'})}>
            <option value="new">New members</option><option value="all">All members</option>
          </select></label>
          <label>Valid for (days)<input className="input-field" required type="number" min={1} max={3650} value={draft.validity_days || ''} onChange={e=>setDraft({...draft,validity_days:Number(e.target.value)})} /></label>
        </div>
        <p>{draft.new_member_only ? 'New members receive it when they join.' : 'Existing members can claim it in Rewards. New members receive it when they join.'}</p>
        {error && <p role="alert">{error}</p>}
        <button className="btn btn-primary" disabled={pending}>{pending ? 'Saving…' : editId ? 'Save changes' : 'Publish gift'}</button>
      </form>
    </dialog>
  </div>;
}
