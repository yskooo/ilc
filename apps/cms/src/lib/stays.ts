import {randomUUID} from 'crypto';

export type Room = {photo?:string;id:string;hotel:string;name:string;rate:number;units:number;capacity:number;active:boolean;closed:string[]};
export type Reservation = {
  id:string;hotel:string;property:string;room:string;name:string;guest:string;guestName:string;
  start:string;end:string;guests:number;total:number;created:number;status:'pending'|'confirmed'|'cancelled'|'declined'|'expired';
};
export type StayData = {rooms:Room[];bookings:Reservation[]};
type Actor = {id:string;display_name?:string|null;role:string};
type Property = {id:string;business_name:string;business_category:string;merchant_user_id?:string|null};
const day=86400000;
export const today=()=>new Date(Date.now()+8*3600000).toISOString().slice(0,10);
function date(value:string) {
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||
    new Date(value).toISOString().slice(0,10)!==value) throw Error('Choose a valid date.');
  return Date.parse(value);
}
function integer(value:unknown,max:number) {
  if(typeof value!=='number'||!Number.isSafeInteger(value)||value<1||value>max) throw Error('Check the room details and guest count.');
  return value;
}
export function nights(start:string,end:string) {
  const n=(date(end)-date(start))/day;
  if(start<today()||n<1||n>30) throw Error('Choose 1–30 nights starting today or later.');
  return n;
}
export function state(b:Reservation) {
  return b.status==='pending' && (b.created+1800000<=Date.now()||b.start<today()) ? 'expired' : b.status;
}
function held(b:Reservation) {return ['confirmed','pending'].includes(state(b));}
function used(bookings:Reservation[],id:string,d:string) {
  return bookings.filter(b=>b.room===id && b.start<=d && b.end>d && held(b)).length;
}
export function available(data:StayData,r:Room,start:string,end:string) {
  const count=nights(start,end);
  let free=r.active?r.units:0;
  for(let i=0;i<count;i++){
    const d=new Date(date(start)+i*day).toISOString().slice(0,10);
    if(r.closed.includes(d)) return 0;
    free=Math.min(free,r.units-used(data.bookings,r.id,d));
  }
  return Math.max(0,free);
}
export function mutateStay(data:StayData,actor:Actor,hotels:Property[],input:Record<string,any>) {
  const owner=actor.role==='merchant'?hotels.find(h=>h.merchant_user_id===actor.id && h.business_category==='Hotel / Resort'):undefined;
  const room=data.rooms.find(r=>r.id===input.room);
  if(input.action==='save' && owner) {
    if(input.room && room?.hotel!==owner.id) throw Error('Unknown room.');
    const name=typeof input.name==='string'?input.name.trim():'';
    if(!name || name.length>80 || typeof input.active!=='boolean' || !Array.isArray(input.closed) || input.closed.length>730)
      throw Error('Enter a room name and valid availability.');
    const closed:string[]=Array.from(new Set<string>(input.closed));
    closed.forEach(date);
    const photo=input.photo===undefined ? room?.photo : input.photo;
    if(photo!==undefined && (typeof photo!=='string'||photo.length>1500||
      (photo!=='' && !/^https:\/\/[^\s/]+\//i.test(photo)))) throw Error('Use a public HTTPS image URL.');
    const next:Room={photo:photo||'',id:room?.id||randomUUID(),hotel:owner.id,name,closed,active:input.active,
      units:integer(input.units,500),capacity:integer(input.capacity,50),rate:integer(input.rate,1000000)};
    for(const b of data.bookings.filter(b=>b.room===next.id && held(b) && b.end>today())){
      for(let t=date(b.start);t<date(b.end);t+=day){
        const d=new Date(t).toISOString().slice(0,10);
        if(d>=today() && (closed.includes(d)||used(data.bookings,next.id,d)>next.units||b.guests>next.capacity))
          throw Error('This change conflicts with an existing stay.');
      }
    }
    if(room) Object.assign(room,next);
    else data.rooms.push(next);
    return next;
  }
  if(input.action==='simulate' && actor.role==='member' && room) {
    const hotel=hotels.find(h=>h.id===room.hotel && h.business_category==='Hotel / Resort');
    const {start,end}=input;
    const count=nights(start,end);
    const guests=integer(input.guests,room.capacity);
    if(!hotel || available(data,room,start,end)<1) throw Error('No rooms left for these dates.');
    if(input.rate!==room.rate) throw Error('Rate changed. Refresh and review the new total.');
    if(data.bookings.some(b=>b.guest===actor.id && b.room===room.id && b.start===start && b.end===end && held(b)))
      throw Error('This stay is already in My bookings.');
    const b:Reservation={id:randomUUID(),hotel:hotel.id,property:hotel.business_name,room:room.id,name:room.name,
      guest:actor.id,guestName:actor.display_name||'Guest',start,end,guests,total:count*room.rate,created:Date.now(),status:'pending'};
    data.bookings.unshift(b);
    return b;
  }
  const b=data.bookings.find(b=>b.id===input.id);
  if(!b || !held(b) || b.start<today()) throw Error('Booking unavailable. Refresh to check its status.');
  if(input.action==='cancel' && ((actor.role==='member' && b.guest===actor.id)||owner?.id===b.hotel)) b.status='cancelled';
  else if(owner?.id===b.hotel && b.status==='pending' && ['confirm','decline'].includes(input.action))
    b.status=input.action==='confirm'?'confirmed':'declined';
  else throw Error('This booking cannot be changed.');
  return b;
}
