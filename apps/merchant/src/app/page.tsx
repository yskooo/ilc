'use client';

import { PropertyPanel, type Management } from './PropertyPanel';
import { formatILCDate } from '@ilc/shared';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { MerchantOffer, MerchantOfferType, MerchantRedemption, MerchantScanResult, UserProfile } from '@ilc/shared';

type Summary = { totalRedemptions: number; totalPointsAwarded: number; uniqueMembersServed: number };
const initialSummary: Summary = { totalRedemptions: 0, totalPointsAwarded: 0, uniqueMembersServed: 0 };

async function request<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...options,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}

const paths = {
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  plus: 'M5 12h14M12 5v14', close: 'M5 5l14 14M19 5 5 19',
  logout: 'M10 4H4v16h6m-1-8h12m-4-4 4 4-4 4',
  eye: 'M2 12Q12 -3 22 12Q12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  hide: 'M3 3l18 18M2 12Q4 9 6 8m4-3Q17 4 22 12l-2 3m-4 3Q8 21 2 12',
  refresh: 'M20 10a8 8 0 1 0 0 5M20 4v6h-6',
  shop: 'M4 11v10h16V11M2 10l3-7h14l3 7q-2 4-5 0-2 4-5 0-2 4-5 0-3 4-5 0M9 21v-6h6v6',
  ticket: 'M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4V5M15 5v2m0 4v2m0 4v2',
  star: 'M12 2l3.1 6.5L22 10l-5 5 1.2 7-6.2-3.4L5.8 22 7 15l-5-5 6.9-1.5z',
  people: 'M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 20c0-8 14-8 14 0m0-16a4 4 0 0 1 0 8m2 3q4 1 4 5',
  tag: 'M3 3h9l10 10-9 9L3 12zM9 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  scan: 'M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5M2 12h20',
};

function Icon({name}: {name: keyof typeof paths}) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"><path d={paths[name]} /></svg>;
}

function Preview({ brand, title, photo, city }: { brand: string; title: string; photo?: string; city?: string }) {
  const [failed, setFailed] = useState('');
  const src = photo?.startsWith('https://') && photo !== failed ? photo : '/island-cove.png';
  return <div className="preview">
    <img src={src} referrerPolicy="no-referrer" alt="" onError={() => setFailed(src)} />
    <div><span>{brand}{city && ' · ' + city}</span><strong>{title}</strong><b>View offer <Icon name="arrow" /></b></div>
  </div>;
}

function Scanner({ onRead, cancel, onError }: {onRead: (value: string) => void; cancel: () => void; onError: (message: string) => void}) {
  const video = useRef<HTMLVideoElement>(null);
  const callbacks = useRef({ onRead, onError });
  callbacks.current = { onRead, onError };
  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) {
      callbacks.current.onError('Camera scanning is unavailable in this browser. Enter the member code below.');
      return;
    }
    let stream: MediaStream | undefined;
    let timer: number;
    let stopped = false;
    const stop = () => {
      stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach(track => track.stop());
    };
    const start = async () => {
      // Keep decoding on the device, including browsers without BarcodeDetector.
      const { default: decode } = await import('jsqr');
      if (stopped) return;
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) return fail();
      const target = video.current!;
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (stopped) return stop();
      target.srcObject = stream;
      await target.play();
      const read = () => {
        if (stopped) return;
        try {
          if (target.readyState >= 2 && target.videoWidth && target.videoHeight) {
            const scale = Math.min(1, 800 / Math.max(target.videoWidth, target.videoHeight));
            const width = Math.round(target.videoWidth * scale);
            const height = Math.round(target.videoHeight * scale);
            if (canvas.width !== width || canvas.height !== height) {
              canvas.width = width;
              canvas.height = height;
            }
            context.drawImage(target, 0, 0, width, height);
            const code = decode(context.getImageData(0, 0, width, height).data, width, height, { inversionAttempts: 'dontInvert' });
            if (code && /^ILC-[A-Z0-9-]+$/i.test(code.data)) {
              stop();
              callbacks.current.onRead(code.data);
              return;
            }
          }
          timer = window.setTimeout(read, 240);
        } catch { fail(); }
      };
      read();
    };
    function fail() {
      if (stopped) return;
      stop();
      callbacks.current.onError('Could not open the camera. Check camera access or enter the code.');
    }
    start().catch(fail);
    return stop;
  }, []);
  return <div><video ref={video} playsInline muted /><button className="text" onClick={cancel}>Stop camera</button></div>;
}

export default function MerchantPortal() {
  const [property,setProperty]=useState<Management>();
  const [token, setToken] = useState('');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [email, setEmail] = useState('');
  const [mode,modeSet]=useState<'login'|'forgot'|'reset'|'change'>('login');
  const [key,setKey]=useState('');
  const [info,tell]=useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [offers, setOffers] = useState<MerchantOffer[]>([]);
  const [redemptions, setRedemptions] = useState<MerchantRedemption[]>([]);
  const [summary, setSummary] = useState<Summary>(initialSummary);
  const [code, setCode] = useState('');
  const [member, setMember] = useState<MerchantScanResult | null>(null);
  const [selectedOffer, setSelectedOffer] = useState('');
  const [offerTitle, setOfferTitle] = useState('');
  const [offerBadge, setOfferBadge] = useState('');
  const [offerType, setOfferType] = useState<MerchantOfferType>('discount');
  const [offerPoints, setOfferPoints] = useState('25');
  const [cities, setCities] = useState<{id: string; name: string}[]>([]);
  const [offerCity, setOfferCity] = useState('');
  const [notice, setNotice] = useState('');

  const load = async (activeToken = token) => {
    const management=await request<Management>('/stays?view=manage',activeToken).catch(()=>undefined);
    setProperty(management);
    const [offersData, ledgerData] = await Promise.all([
      request<{ offers: MerchantOffer[] }>('/merchant/offers?include_inactive=true', activeToken),
      request<{ redemptions: MerchantRedemption[]; summary: Summary }>('/merchant/redemptions', activeToken),
    ]);
    setOffers(offersData.offers || []); setRedemptions(ledgerData.redemptions || []); setSummary(ledgerData.summary || initialSummary);
    setSelectedOffer((value) => offersData.offers.some(item => item.is_active && item.id === value) ? value : offersData.offers.find((item) => item.is_active)?.id || '');
  };

  useEffect(() => {
    const params=new URLSearchParams(window.location.hash.slice(1));
    if(params.get('reset')){
      setKey(params.get('reset')!);setEmail(params.get('email')||'');modeSet('reset');
      history.replaceState(null,'',location.pathname);
      return;
    }
    let active=true;
    request<{user:UserProfile|null}>('/auth/session','').then(({user})=>{
      if (active && user?.role==='merchant') { setUser(user); return load(''); }
    }).catch(()=>{if(active)setError('Could not restore your dashboard. Please sign in.');});
    return ()=>{active=false;};
  }, []);

  const signOut = async () => {
    try { await request('/auth/session','',{method:'POST'}); }
    catch { setError('Sign out failed. Please retry.'); return; }
    setProperty(undefined); window.sessionStorage.removeItem('ilc_merchant_token'); window.sessionStorage.removeItem('ilc_merchant_user'); setToken(''); setUser(null); setOffers([]); setMember(null); setRedemptions([]); setSummary(initialSummary); setCode(''); setSelectedOffer(''); setSection('Overview'); setPassword(''); setEmail(''); setPhoto(''); setDescription(''); setOfferTitle(''); setOfferBadge(''); setOfferCity(''); setError(''); setNotice(''); setCamera(false); };
  const login = async (event: FormEvent) => {
    event.preventDefault(); setError('');
    try {
      const data = await request<{ token: string; user: UserProfile }>('/auth/login', '', { method: 'POST', body: JSON.stringify({ email, password }) });
      if (data.user.role !== 'merchant') {
        await request('/auth/session','',{method:'POST'});
        throw new Error('This portal is for approved merchant partners only.');
      }
      setPassword(''); setToken(data.token); setUser(data.user); await load(data.token);
    } catch (err: any) { setError(err.message); }
  };
  const redeem = async (event: FormEvent) => {
    event.preventDefault();
    if (!member || !selectedOffer || !member.valid) return;
    const result = await request<{ redemption: MerchantRedemption }>('/merchant/redemptions', token, {
      method: 'POST', body: JSON.stringify({ public_membership_code: member.public_membership_code, offer_id: selectedOffer }),
    });
    setMember(null);
    setCode('');
    setNotice(`${result.redemption.discount_applied} recorded. ${result.redemption.points_earned} points awarded.`);
    await load();
  };

  const createOffer = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setModalError('');
    setSaving(true);
    try {
      if (!offerCity.trim()) throw new Error('Enter the city for this promotion.');
      await request('/merchant/offers', token, {
        method: 'POST',
        body: JSON.stringify({ title: offerTitle, discount_label: offerBadge, offer_type: offerType, city: offerCity,
          points_awarded: Number(offerPoints), description, promotion_image_url: photo }),
      });
      setOfferTitle(''); setOfferBadge(''); setPhoto(''); setDescription('');
      dialog.current?.close();
      switchTo('Offers');
      await act(() => load());
      setNotice('Published to Explore and Rewards.');
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Could not publish this offer.');
    } finally { setSaving(false); }
  };

  const toggleOffer = async (offer: MerchantOffer) => {
    await request(`/merchant/offers/${offer.id}`, token, { method: 'PATCH', body: JSON.stringify({ is_active: !offer.is_active }) });
    await load();
  };

  const activeOffers = offers.filter(item => item.is_active);
  const [section, setSection] = useState<'Overview' | 'Offers' | 'Activity' | 'Hotel'>('Overview');
  const [photo, setPhoto] = useState('');
  const [description, setDescription] = useState('');
  const [filter, setFilter] = useState<'All' | 'Live' | 'Paused'>('All');
  const [showPassword, setShowPassword] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState('');
  const [pending, setPending] = useState(false);
  const [camera, setCamera] = useState(false);
  const [search, setSearch] = useState('');
  const matching = offers.filter(item => filter === 'All' || (filter === 'Live') === item.is_active);
  const visits = redemptions.filter(item => [item.member_display_name, item.offer_title, item.discount_applied]
    .join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  const act = async (action: () => Promise<void>) => {
    if (pending) return;
    setError(''); setNotice(''); setPending(true);
    try { await action(); } catch (err) { setError(err instanceof Error ? err.message : 'Please try again.'); }
    finally { setPending(false); }
  };
  function switchTo(next: typeof section) {
    setSection(next); setSearch(''); setFilter('All'); setError(''); setNotice('');
    setCamera(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  const verify = async (input: string) => {
    setCamera(false);
    setMember(null);
    setCode(input);
    await act(async () => {
      const data = await request<{ member: MerchantScanResult }>(`/merchant/scan?code=${encodeURIComponent(input.trim())}`, token);
      setMember(data.member);
    });
  };
  const newOffer = async () => {
    setModalError('');
    setCities([]);
    dialog.current?.showModal();
    try {
      const result = await request<{ cities: {id:string; name:string}[] }>('/locations', '');
      setCities(result.cities);
      setOfferCity(current => result.cities.some(c => c.name === current) ? current : '');
      if (!result.cities.length) setModalError('ILC has no active cities yet.');
    } catch { setModalError('Unable to load locations. Close this window and try again.'); }
  };
  const logo = <img className="logo" src="/ilc-light.png" alt="Island Living Channel" />;
  if(mode!=='login')return <main className="access" style={{minHeight:'100dvh'}}>
    <div className="loginCard">{logo}
      <h2>{mode==='forgot'?'Forgot password?':mode==='change'?'Change password':'Choose a password'}</h2>
      <p>{mode==='forgot'?'Request a private link from the ILC team. They will verify your business email before sharing it.':'Use at least 12 characters. Updating your password signs out every session.'}</p>
      <form onSubmit={e=>{
        e.preventDefault();
        const form=new FormData(e.currentTarget);
        void act(async()=>{
          if(form.get('new')!==form.get('confirm'))throw Error('Passwords do not match.');
          await request('/merchant/password',token,{method:'POST',body:JSON.stringify({action:mode==='forgot'?'request':mode,email,key,password:form.get('new'),current:form.get('current')})});
          if(mode==='change')await signOut();
          tell(mode==='forgot'?'If this is an active merchant email, ILC will review your request.':'Password updated. Sign in with your new password.');
          setPassword('');setKey('');modeSet('login');
        });
      }}>
        {mode!=='change'&&<label>Business email<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/></label>}
        {mode==='change'&&<label>Current password<input type="password" name="current" autoComplete="current-password" required/></label>}
        {mode!=='forgot'&&<><label>New password<input name="new" type="password" autoComplete="new-password" minLength={12} maxLength={128} required/></label>
          <label>Confirm password<input name="confirm" type="password" autoComplete="new-password" required/></label></>}
        {error&&<p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={pending}>{mode==='forgot'?'Request reset link':'Save password'}</button>
        <button className="text" type="button" disabled={pending} onClick={()=>{setError('');setKey('');modeSet('login')}}>Cancel</button>
      </form></div></main>;

  if (!user) return (
    <main className="entry">
      <section className="welcomePhoto">
        <div><span>Island Living Channel</span><h1>Bring island stories<br />to your doorstep.</h1>
          <p>Share an offer with local viewers and welcome them in person with their digital card.</p></div>
      </section>
      <section className="access">
        <div className="loginCard">
          {logo}
          <h2>Merchant sign in</h2>
          {info&&<p role="status">{info}</p>}
          <p>Manage your offers and verify member cards.</p>
          <form onSubmit={event => { event.preventDefault(); void act(() => login(event)); }}>
            <label>Business email<input type="email" autoComplete="username" placeholder="you@business.com"
              value={email} onChange={e => setEmail(e.target.value)} required /></label>
            <label>Password<span className="password"><input type={showPassword ? 'text' : 'password'} autoComplete="current-password"
              value={password} onChange={e => setPassword(e.target.value)} required />
              <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>
                <Icon name={showPassword ? 'hide' : 'eye'} /></button></span></label>
            {error && <p className="error" role="alert">{error}</p>}
            <button disabled={pending} className="primary">{pending ? 'Signing in…' : 'Sign in'} <Icon name="arrow" /></button>
          </form>
          <button type="button" className="text" style={{marginTop:16}} onClick={()=>{tell('');setError('');modeSet('forgot')}}>Forgot password?</button>
          <p className="help">New to ILC? Open Merchants in the <a href={process.env.NEXT_PUBLIC_VIEWER_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:8081' : 'https://ilc-app.expo.app')}>viewer app</a> to apply.</p>
        </div>
      </section>
    </main>
  );

  const shop = user.merchant_name || user.display_name;
  const featured = activeOffers[0];
  async function saveLogo(file: File | null) {
    if (!user) return;
    let logo: string | null = null;
    if (file) {
      if (file.size > 8 * 1024 * 1024 || !/^image\/(png|jpeg|webp)$/.test(file.type))
        throw new Error('Select a PNG, JPG or WebP up to 8 MB.');
      const image = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 180;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = 'white';
      ctx.fillRect(0,0,180,180);
      const scale = 164 / Math.max(image.width,image.height);
      const w = image.width*scale, h = image.height*scale;
      ctx.drawImage(image,(180-w)/2,(180-h)/2,w,h);
      image.close();
      logo = canvas.toDataURL('image/jpeg',0.85);
    }
    await request('/merchant/logo',token,{method:'PUT',body:JSON.stringify({logo})});
    const account = {...user,avatar_url:logo};
    setUser(account);
    setNotice(logo ? 'Logo saved to your listing and offers.' : 'Logo removed.');
  }
  const stats = [
    ['Redemptions', summary.totalRedemptions, 'ticket'],
    ['Points issued', summary.totalPointsAwarded, 'star'],
    ['Members served', summary.uniqueMembersServed, 'people'],
    ['Live offers', activeOffers.length, 'tag'],
  ] as const;

  return (
    <>
      <header className="header"><div className="wrap nav">
        <div className="identity">{logo}<span>Merchants</span></div>
        <nav aria-label="Dashboard">
          {(['Overview', 'Offers', 'Activity', ...(property?.hotel ? ['Hotel'] as const : [])] as const).map(label =>
            <button key={label} className={section === label ? 'current' : ''} aria-current={section === label ? 'page' : undefined}
              onClick={() => switchTo(label)}>{label}</button>)}
        </nav>
        <button className="ghost" disabled={pending} onClick={signOut}><Icon name="logout" /> Sign out</button>
      </div></header>
      <main className="wrap dashboard">
        {section === 'Overview' && <div className="shopBrand">
          {user.avatar_url ? <img alt={shop + ' logo'} src={user.avatar_url}/> : <span>{shop.slice(0,1).toUpperCase()}</span>}
          <details className="shopOptions" onBlur={e=>{if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))e.currentTarget.open=false}}
            onKeyDown={e=>{if(e.key==='Escape')e.currentTarget.open=false}}>
            <summary aria-label="Business settings">•••</summary>
            <div>
          <label>{user.avatar_url ? 'Change logo' : 'Add business logo'}
            <input type="file" accept="image/png,image/jpeg,image/webp" disabled={pending} onChange={event=>{
              const file = event.target.files?.[0];
              event.target.value = '';
              if(file){event.currentTarget.closest('details')?.removeAttribute('open');void act(()=>saveLogo(file))}
            }}/>
          </label>
          <button onClick={()=>{setError('');modeSet('change')}}>Change password</button>
          {user.avatar_url && <button disabled={pending} onClick={e=>{if(confirm("Remove your business logo?")){e.currentTarget.closest("details")?.removeAttribute("open");void act(()=>saveLogo(null))}}}>Remove logo</button>}
            </div></details>
        </div>}
        <div className="headline">
          <div><p className="eyebrow"><Icon name="shop" />{section === 'Overview' ? 'Merchant dashboard' : shop}</p>
            <h1>{section === 'Overview' ? shop : section === 'Offers' ? 'Your offers' : section==='Hotel'?'Rooms & bookings':'Member activity'}</h1></div>
          <div className="buttons">
            <button aria-label="Refresh dashboard" disabled={pending} className="square" onClick={() => act(() => load())}><Icon name="refresh" /></button>
            {section!=='Hotel' && <button className="primary" onClick={newOffer}><Icon name="plus" /> New offer</button>}
          </div>
        </div>

        {notice && <div role="status" className="notice">{notice}</div>}
        {error && <div role="alert" className="error">{error}</div>}
        {property && (section==='Overview' || section==='Hotel') && <PropertyPanel management={property} overview={section==='Overview'} pending={pending}
          save={async body=>{
            await request('/stays',token,{method:'POST',body:JSON.stringify(body)});
            await load();
          }} />}
        {section === 'Overview' && (
          <>
            <section className="stats" aria-label="All-time performance">
              {stats.map(([label, value, icon]) => (
                <article key={label}><span className="statIcon"><Icon name={icon} /></span>
                  <div><p>{label}</p><strong>{value.toLocaleString()}</strong></div></article>
              ))}
            </section>
            <div className="columns">
              <section className="panel checkout">
                <div className="panelHeading"><h2>Redeem a benefit</h2><Icon name="scan" /></div>
                <p>Scan the member’s QR or enter the code on their card.</p>
                {camera && <Scanner onRead={verify} cancel={() => setCamera(false)}
                  onError={message => { setCamera(false); setError(message); }} />}
                {!camera && !member && <button className="scan" onClick={() => setCamera(true)} disabled={pending}>
                  <Icon name="scan" /> Scan with camera</button>}
                <form className="verify" onSubmit={e => { e.preventDefault(); void verify(code); }}>
                  <input aria-label="Member code" placeholder="ILC-XXXX-XXXX" autoComplete="off" value={code}
                    disabled={pending} onChange={e => { setCode(e.target.value.toUpperCase()); setMember(null); }} required />
                  <button className="primary" disabled={pending || !code.trim()}>Verify</button>
                </form>
                {member && <form className="customer" onSubmit={e => { e.preventDefault(); void act(() => redeem(e)); }}>
                  <strong>{member.member_display_name} · {member.points_balance} pts</strong>
                  {activeOffers.length ? (
                    <>
                      <label>Choose a benefit<select value={selectedOffer} onChange={e => setSelectedOffer(e.target.value)} required>
                        {activeOffers.map(item => <option key={item.id} value={item.id}>{item.title} · +{item.points_awarded} pts</option>)}
                      </select></label>
                      <button className="primary" disabled={pending || !member.valid || !selectedOffer}>Apply offer and award points</button>
                    </>
                  ) : <button type="button" className="ghost" onClick={newOffer}>Publish your first live offer</button>}
                </form>}
              </section>
              <section className="panel">
                <div className="panelHeading"><h2>Explore promotion</h2>
                  <button className="text" onClick={() => switchTo('Offers')}>All offers <Icon name="arrow" /></button></div>
                <Preview title={featured?.title || 'Your next offer'} brand={shop} city={featured?.city} photo={featured?.promotion_image_url} />
                <p className="foot">{featured ? 'Live in Explore and Rewards' : 'Preview only. Publish an offer to appear in Explore.'}</p>
              </section>
            </div>
          </>
        )}
        {section === 'Offers' && (
          <section className="panel">
            <div className="filters">{(['All','Live','Paused'] as const).map(label =>
              <button key={label} aria-pressed={filter === label} onClick={() => setFilter(label)}>{label}</button>)}</div>
            {matching.map(item => (
              <article className="offer" key={item.id}>
                <span className="tag">{item.discount_label}</span>
                <div><h3>{item.title}</h3><p>{item.city} · {item.offer_type} · +{item.points_awarded} pts</p></div>
                <span className={item.is_active ? 'live' : 'paused'}>{item.is_active ? 'Live' : 'Paused'}</span>
                <button className="ghost" disabled={pending} onClick={() => act(() => toggleOffer(item))}>{item.is_active ? 'Pause' : 'Activate'}</button>
              </article>
            ))}
            {!matching.length && <p className="empty">No offers in this view.</p>}
          </section>
        )}
        {section !== 'Hotel' && section !== 'Offers' && (
          <section className="panel ledger">
            <div className="panelHeading"><h2>{section === 'Overview' ? 'Recent visits' : 'All visits'}</h2>
              {section === 'Overview' && <button className="text" onClick={() => switchTo('Activity')}>See all <Icon name="arrow" /></button>}
            </div>
            {section === 'Activity' && <input type="search" placeholder="Search by member or offer" aria-label="Search visits" value={search} onChange={e => setSearch(e.target.value)} />}
            {(section === 'Overview' ? visits.slice(0,5) : visits).map(item => (
              <div className="visit" key={item.id}>
                <div><h3>{item.member_display_name}</h3><p>{item.offer_title}</p></div>
                <time>{formatILCDate(item.redeemed_at, true)}</time>
                <b>+{item.points_earned} pts</b>
              </div>
            ))}
            {!visits.length && <div className="empty"><Icon name="ticket" />{search ? 'No visits match your search.' : 'Your first redemption will appear here.'}</div>}
          </section>
        )}
      </main>

      <dialog ref={dialog} aria-labelledby="new-offer" onCancel={event => { if (saving) event.preventDefault(); }}>
        <div className="panelHeading"><h2 id="new-offer">New offer</h2>
          <button className="square" aria-label="Close" disabled={saving} onClick={() => dialog.current?.close()}><Icon name="close" /></button></div>
        <form onSubmit={createOffer}>
          <Preview title={offerTitle || 'Your offer title'} brand={shop} city={offerCity} photo={photo} />
          <label>Offer title<input value={offerTitle} minLength={3} maxLength={80} required placeholder="10% off breakfast for two" onChange={e => setOfferTitle(e.target.value)} /></label>
          <div className="pair">
            <label>Benefit label<input value={offerBadge} maxLength={24} placeholder="10% off" required onChange={e => setOfferBadge(e.target.value)} /></label>
            <label>Type<select value={offerType} onChange={e => setOfferType(e.target.value as MerchantOfferType)}>
              <option value="discount">Discount</option><option value="voucher">Voucher</option><option value="reward">Reward</option></select></label>
            <label>Points per visit<input type="number" min={0} max={10000} required value={offerPoints} onChange={e => setOfferPoints(e.target.value)} /></label>
            <label>City<select value={offerCity} required onChange={e => setOfferCity(e.target.value)}>
              <option value="">Select city</option>
              {cities.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
            </select></label>
          </div>
          <label>Promotion photo (optional)<input type="url" placeholder="https://…" value={photo} onChange={e => setPhoto(e.target.value)} /></label>
          <label>Terms (optional)<textarea rows={2} maxLength={500} value={description} onChange={e => setDescription(e.target.value)} /></label>
          {modalError && <p className="error" role="alert">{modalError}</p>}
          <button className="primary" disabled={saving}>{saving ? 'Publishing…' : 'Publish to Explore and Rewards'}</button>
        </form>
      </dialog>
    </>
  );
}
