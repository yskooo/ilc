import {useState} from 'react';
import {formatILCDate} from '@ilc/shared';

type Room={photo?:string;id:string;name:string;units:number;rate:number;capacity:number;active:boolean;closed:string[]};
type Booking={id:string;name:string;guestName:string;guests:number;start:string;end:string;status:string;total:number;created:number};
export type Management={hotel:boolean;pin?:{lat:number;lng:number};rooms:Room[];bookings:Booking[]};
const blank:Room={id:'',name:'',units:1,rate:1500,capacity:2,active:true,closed:[]};

export function PropertyPanel({management,overview,pending,save}:{management:Management;overview:boolean;pending:boolean;save:(body:object)=>Promise<void>}) {
  const [room,setRoom]=useState(blank);
  const [all,showAll]=useState(false);
  const [day,setDay]=useState('');
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const {rooms,bookings,pin}=management;
  async function submit(body:object,success:string,reset=false){
    if(busy||pending)return;
    setBusy(true); setMessage('');
    try {await save(body);setMessage(success);if(reset){setRoom(blank);setDay('');}}
    catch(e){setMessage(e instanceof Error?e.message:'Please try again.');}
    finally{setBusy(false);}
  }
  const feedback=message && <div role="status" className="notice">{message}</div>;
  const bookingList=<section className="panel property"><div className="roomLine"><h2>Hotel bookings</h2><strong>{bookings.filter(b=>b.status==='pending').length} pending</strong></div>
        {!bookings.length && <p>Requests from the viewer app will appear here. Use Refresh to check for new stays.</p>}
        {[...bookings].sort((a,b)=>Number(b.status==="pending")-Number(a.status==="pending")||b.created-a.created).slice(0,overview&&!all?3:bookings.length).map(b=><article key={b.id} className="stayLine">
          <div className="roomLine"><strong>{b.guestName} · {b.guests} {b.guests===1?'guest':'guests'}</strong><span className="tag bookingStatus" data-status={b.status}>{b.status}</span></div>
          <h3>{b.name} · ₱{b.total.toLocaleString()}</h3>
          <p>{formatILCDate(b.start)} – {formatILCDate(b.end)}</p>
          <p>Test GCash · {b.id.slice(0,8).toUpperCase()}</p>
          {b.status==='pending' && <p>Hold ends {formatILCDate(new Date(b.created+1800000).toISOString(),true)}</p>}
          <div className="propertyFields">{(b.status==='pending'?['confirm','decline']:b.status==='confirmed'?['cancel']:[]).map(action=>
            <button disabled={busy} key={action} className={action==='confirm'?'primary':'ghost'} onClick={()=>{
              if(window.confirm(action.toUpperCase()+' this simulated booking?'))void submit({action,id:b.id},'Booking updated.');
            }}>{action[0].toUpperCase()+action.slice(1)}</button>)}</div>
        </article>)}
        {overview&&bookings.length>3&&<button className="text" onClick={()=>showAll(!all)}>{all?'Show fewer':'View all '+bookings.length+' bookings'}</button>}
      </section>;
  if(overview)return <>
    {feedback}
    {management.hotel && bookingList}
    <BusinessAddress pin={pin} busy={busy||pending} save={p=>void submit({action:'pin',lat:p.lat,lng:p.lng},'Location saved.')} />
  </>;
  return <>
    <div className="notice">Pilot mode · GCash payments are simulated. No funds move. Pending requests hold a room for 30 minutes.</div>
    {feedback}
    <div className="propertyGrid">
      <section className="panel property">
        <h2>Room types</h2>
        {!rooms.length && <p>Add your first room type to accept test bookings.</p>}
        {rooms.map(r=><article className="roomLine" key={r.id}>
          {r.photo && <img src={r.photo} alt={r.name} referrerPolicy="no-referrer" style={{width:92,height:74,objectFit:'cover',borderRadius:14}}/>}
          <div style={{flex:1}}><h3>{r.name}</h3><p>₱{r.rate.toLocaleString()} per night · {r.units} {r.units===1?'room':'rooms'} · {r.capacity} {r.capacity===1?'guest':'guests'} each</p>
          <p>{r.active?'Listed':'Paused'} · {r.closed.length} closed nights</p></div>
          <button className="ghost" onClick={()=>{setRoom(r);setDay('');setMessage('');}}>Edit</button>
        </article>)}
        <form className="roomForm" onSubmit={e=>{e.preventDefault();void submit({...room,room:room.id,action:'save'},'Room saved.',true);}}>
          <h3>{room.id?'Edit room type':'Add room type'}</h3>
          <label>Room name<input required maxLength={80} value={room.name} placeholder="Garden suite" onChange={e=>setRoom({...room,name:e.target.value})}/></label>
          <label>Room photo URL<input type="url" pattern="https://.*" placeholder="https://…" maxLength={1500} value={room.photo||''} onChange={e=>setRoom({...room,photo:e.target.value.trim()})}/></label>
          <div className="propertyFields">
            {(['rate','units','capacity'] as const).map((key,i)=><label key={key}>{['₱ per night','Rooms','Guests / room'][i]}
              <input required type="number" min="1" max={[1000000,500,50][i]} value={room[key]||''} onChange={e=>setRoom({...room,[key]:Number(e.target.value)})}/>
            </label>)}
          </div>
          <label>Close a night for all rooms of this type<input type="date" value={day} onChange={e=>setDay(e.target.value)}/></label>
          <button type="button" className="ghost" disabled={!day||room.closed.includes(day)} onClick={()=>{setRoom({...room,closed:[...room.closed,day].sort()});setDay('');}}>Add closed night</button>
          {room.closed.map(d=><button key={d} type="button" className="text" onClick={()=>setRoom({...room,closed:room.closed.filter(x=>x!==d)})}>Reopen {formatILCDate(d)}</button>)}
          <label>Visibility<select value={String(room.active)} onChange={e=>setRoom({...room,active:e.target.value==='true'})}><option value="true">Listed</option><option value="false">Paused</option></select></label>
          <button className="primary" disabled={busy}>Save room</button>
          {room.id && <button type="button" onClick={()=>setRoom(blank)}>Cancel edit</button>}
        </form>
      </section>
      {bookingList}
    </div>
  </>;
}
type Pin={lat:number;lng:number};
type Match=Pin & {label:string};
// Explicit, low-volume merchant searches only. Do not query on keystrokes.
const found=new Map<string,Match[]>();
let nextSearch=0;
function BusinessAddress({pin,busy,save}:{pin?:Pin;busy:boolean;save:(point:Pin)=>void}){
  const [query,change]=useState('');
  const [matches,list]=useState<Match[]>([]);
  const [selected,choose]=useState<Match>();
  const [loading,wait]=useState(false);
  const [error,report]=useState('');
  const point=selected||pin;
  async function search(){
    const text=query.trim();
    if(!text||loading)return;
    wait(true);report('');choose(undefined);list([]);
    try{
      let results=found.get(text);
      if(!results){
        if(Date.now()<nextSearch){report('Please wait a moment before searching again.');return}
        nextSearch=Date.now()+1200;
        const params=new URLSearchParams({q:text,countrycodes:'ph',format:'jsonv2',limit:'5'});
        const endpoint=process.env.NEXT_PUBLIC_ADDRESS_SEARCH_URL || 'https://nominatim.openstreetmap.org/search';
        const res=await fetch(endpoint+'?'+params,{referrerPolicy:'strict-origin-when-cross-origin'});
        if(!res.ok)throw Error();
        type Place={lat:string;lon:string;display_name:string};
        const data:Place[]=await res.json();
        results=data.map(p=>({lat:Number(p.lat),lng:Number(p.lon),label:p.display_name}))
          .filter(r=>r.label&&Number.isFinite(r.lat)&&Number.isFinite(r.lng));
        found.set(text,results);
      }
      list(results);
      if(!results.length)report('Try a nearby landmark and city, or use the optional coordinates.');
    }catch{report('Address search is unavailable. Retry or use coordinates.')}
    finally{wait(false)}
  }
  return <details className="panel property addressPicker">
    <summary>Business location · {pin?'Update address':'Find address'}</summary>
    <p>Search for your public entrance in the Philippines. Check the map before saving.</p>
    <form onSubmit={e=>{e.preventDefault();void search()}}>
      <input aria-label="Business address" maxLength={150} placeholder="Business, street and city" required minLength={3} disabled={loading} value={query}
        onChange={e=>{change(e.target.value);list([]);choose(undefined);report('')}}/>
      <button className="primary" disabled={loading}>{loading?'Searching…':'Search'}</button>
    </form>
    {error&&<p role="alert">{error}</p>}
    {matches.map((m,i)=><button key={i} className="addressChoice" aria-pressed={selected===m} onClick={()=>choose(m)}>{m.label}</button>)}
    {point&&<iframe title="Business pin preview" width="100%" height="210" loading="lazy" src={'https://www.openstreetmap.org/export/embed.html?bbox='+[point.lng-.004,point.lat-.002,point.lng+.004,point.lat+.002].join(',')+'&marker='+point.lat+','+point.lng}/>}
    {selected&&<button className="primary" disabled={busy} onClick={()=>save(selected)}>Save location</button>}
    <p>Search by Nominatim · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a></p>
    <details><summary>Enter coordinates manually (optional)</summary>
      <form onSubmit={event=>{
        event.preventDefault();
        const f=new FormData(event.currentTarget);
        choose(undefined);list([]);save({lat:Number(f.get('lat')),lng:Number(f.get('lng'))});
      }}>
        <label>Latitude<input name="lat" type="number" step="any" min="-85" max="85" required defaultValue={pin?.lat}/></label>
        <label>Longitude<input name="lng" type="number" step="any" min="-180" max="180" required defaultValue={pin?.lng}/></label>
        <button className="ghost" disabled={busy}>Save pin</button>
      </form>
    </details>
  </details>
}
