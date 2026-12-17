'use client';
import React,{useEffect,useState} from 'react';
import type {CampaignLocation,MerchantOffer} from '@ilc/shared';

export function ZoneEditor({zone,done}:{zone:CampaignLocation;done:()=>void}){
  const [z,set]=useState(zone);
  const [offers,list]=useState<MerchantOffer[]>([]);
  const [error,report]=useState('');
  const [saving,busy]=useState(false);
  useEffect(()=>{fetch('/api/merchant/offers').then(r=>r.json()).then(d=>list(d.offers||[])).catch(()=>report('Could not load rewards.'))},[]);
  async function save(e:React.FormEvent){
    e.preventDefault();busy(true);
    try {
      const {name,latitude,longitude,radius_meters,is_active,welcome_title,welcome_message,welcome_offer_id,welcome_enabled}=z;
      const r=await fetch('/api/campaigns/locations/'+zone.id,{method:'PUT',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({name,latitude,longitude,radius_meters,is_active,welcome_title,welcome_message,welcome_offer_id,welcome_enabled})});
      if(!r.ok) throw Error((await r.json()).error);
      done();
    }catch(e){report(e instanceof Error?e.message:'Unable to save.')}finally{busy(false)}
  }
  return <div className="gift-admin"><dialog ref={React.useCallback((node:HTMLDialogElement|null)=>{if(node&&!node.open)node.showModal()},[])} onCancel={done} aria-label="Edit welcome">
    <form onSubmit={save}>
      <h2>Location welcome</h2>
      <label>Zone name<input required className="input-field" value={z.name} onChange={e=>set({...z,name:e.target.value})}/></label>
      <div style={{display:'flex',gap:8}}>
      {(['latitude','longitude','radius_meters'] as const).map((key,i)=><label key={key}>{['Latitude','Longitude','Radius (m)'][i]}
        <input className="input-field" type="number" step={i===2?1:'any'} min={[ -90,-180,50][i]} max={[90,180,50000][i]} required defaultValue={zone[key]} onChange={e=>set({...z,[key]:Number(e.target.value)})}/>
      </label>)}</div>
      <label style={{display:'flex'}}><input type="checkbox" checked={z.is_active} onChange={e=>set({...z,is_active:e.target.checked})}/>Active zone</label>
      <label style={{display:'flex'}}><input type="checkbox" checked={!!z.welcome_enabled} onChange={e=>set({...z,welcome_enabled:e.target.checked})}/>Show welcome on arrival</label>
      <label>Title<input className="input-field" maxLength={80} required={z.welcome_enabled} value={z.welcome_title||''} onChange={e=>set({...z,welcome_title:e.target.value})}/></label>
      <label>Message<textarea className="input-field" maxLength={240} rows={3} required={z.welcome_enabled} value={z.welcome_message||''} onChange={e=>set({...z,welcome_message:e.target.value})}/></label>
      <label>Merchant reward<select className="input-field" value={z.welcome_offer_id||''} onChange={e=>set({...z,welcome_offer_id:e.target.value||null})}>
        <option value="">Message only</option>
        {z.welcome_offer_id&&!offers.some(o=>o.id===z.welcome_offer_id)&&<option value={z.welcome_offer_id}>Unavailable reward</option>}
        {offers.map(o=><option key={o.id} value={o.id}>{o.merchant_name} · {o.title} · +{o.points_awarded} pts</option>)}
      </select></label>
      <p>Visitors see this on entry while the app is open. Points are credited after merchant verification.</p>
      {error&&<p role="alert">{error}</p>}
      <div className="report-row"><button type="button" className="btn btn-secondary" onClick={done}>Cancel</button>
      <button className="btn btn-primary" disabled={saving}>Save welcome</button></div>
    </form>
  </dialog></div>
}

type Account={name:string;email:string;requested:number};
export function MerchantAccess(){
  const [accounts,list]=useState<Account[]>([]);
  const [error,report]=useState('');
  const [pending,busy]=useState(false);
  const [link,show]=useState<{email:string;url:string}>();
  async function load(){
    try{
      const r=await fetch('/api/merchant/password');if(!r.ok)throw Error();
      list((await r.json()).accounts);
    }catch{report('Could not load merchant access requests.')}
  }
  useEffect(()=>{void load()},[]);
  async function issue(email:string){
    if(!confirm('Generate a new one-time link for '+email+'? Any previous link will expire.'))return;
    busy(true);show(undefined);report('');
    try{
      const r=await fetch('/api/merchant/password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'issue',email})});
      if(!r.ok)throw Error();
      show({email,url:'https://ilc-merchant.pages.dev/#'+new URLSearchParams({reset:(await r.json()).key,email})});
      await load();
    }catch{report('Could not create a link. Try again.')}finally{busy(false)}
  }
  return <div className="gift-admin"><header className="report-row"><h1>Merchant access</h1><button className="btn btn-secondary" onClick={load}>Refresh</button></header>
    <p>Verify the merchant first. Share the single-use link only with the registered email address. Links expire in one hour.</p>
    {error&&<p role="alert">{error}</p>}
    {link&&<section className="card"><h3>Private link for {link.email}</h3>
      <input readOnly className="input-field" value={link.url} onFocus={e=>e.target.select()}/>
      <button className="btn btn-secondary" onClick={async e=>{const b=e.currentTarget;try{await navigator.clipboard.writeText(link.url);b.textContent='Copied'}catch{report('Select the link and copy it manually.')}}}>Copy link</button>
      <button className="btn btn-secondary" onClick={()=>show(undefined)}>Hide</button>
    </section>}
    <section className="card">{accounts.map(a=><article key={a.email} className="report-row place-item">
      <div><strong>{a.name}</strong><p style={{overflowWrap:'anywhere'}}>{a.email}</p></div>
      {!!a.requested&&<span className="badge badge-active">Requested {new Date(a.requested).toLocaleString('en-PH')}</span>}
      <button disabled={pending} className="btn btn-secondary" onClick={()=>issue(a.email)}>Create reset link</button>
    </article>)}</section></div>
}
