import {useState} from 'react';
import {formatILCDate} from '@ilc/shared';

type Room={photo?:string;id:string;name:string;units:number;rate:number;capacity:number;active:boolean;closed:string[]};
type Booking={id:string;name:string;guestName:string;guests:number;start:string;end:string;status:string;total:number;created:number};
export type Management={hotel:boolean;pin?:{lat:number;lng:number};rooms:Room[];bookings:Booking[]};
const blank:Room={id:'',name:'',units:1,rate:1500,capacity:2,active:true,closed:[]};

export function PropertyPanel({management,overview,pending,save}:{management:Management;overview:boolean;pending:boolean;save:(body:object)=>Promise<void>}) {
  const [room,setRoom]=useState(blank);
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
  if(overview)return <details className="panel property">
    <summary>Map location · {pin?'Edit your pin':'Add your business pin'}</summary>
    <p>Use the coordinates of your public entrance. Customers will see this pin on the map.</p>
    <form className="propertyFields" onSubmit={event=>{
      event.preventDefault();
      const f=new FormData(event.currentTarget);
      void submit({action:'pin',lat:Number(f.get('lat')),lng:Number(f.get('lng'))},'Map pin saved.');
    }}>
      <label>Latitude<input name="lat" type="number" step="any" min="-85" max="85" required defaultValue={pin?.lat}/></label>
      <label>Longitude<input name="lng" type="number" step="any" min="-180" max="180" required defaultValue={pin?.lng}/></label>
      <button className="primary" disabled={busy}>Save pin</button>
    </form>{feedback}
  </details>;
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
      <section className="panel property"><h2>Bookings</h2>
        {!bookings.length && <p>Requests from the viewer app will appear here. Use Refresh to check for new stays.</p>}
        {bookings.map(b=><article key={b.id} className="stayLine">
          <div className="roomLine"><strong>{b.guestName} · {b.guests} {b.guests===1?'guest':'guests'}</strong><span className="tag">{b.status}</span></div>
          <h3>{b.name} · ₱{b.total.toLocaleString()}</h3>
          <p>{formatILCDate(b.start)} – {formatILCDate(b.end)}</p>
          <p>Test GCash · {b.id.slice(0,8).toUpperCase()}</p>
          {b.status==='pending' && <p>Hold ends {formatILCDate(new Date(b.created+1800000).toISOString(),true)}</p>}
          <div className="propertyFields">{(b.status==='pending'?['confirm','decline']:b.status==='confirmed'?['cancel']:[]).map(action=>
            <button disabled={busy} key={action} className={action==='confirm'?'primary':'ghost'} onClick={()=>{
              if(window.confirm(action.toUpperCase()+' this simulated booking?'))void submit({action,id:b.id},'Booking updated.');
            }}>{action[0].toUpperCase()+action.slice(1)}</button>)}</div>
        </article>)}
      </section>
    </div>
  </>;
}
