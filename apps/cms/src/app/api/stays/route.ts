import {NextRequest, NextResponse} from 'next/server';
import {db,withStorage} from '@/lib/db';
import {getUserFromRequest} from '@/lib/auth';
import {available,nights,state} from '@/lib/stays';

export const dynamic='force-dynamic';
const fail=(error:string,status=400)=>NextResponse.json({error},{status});
function directory(){
  const {cities}=db.getLocationHierarchy(true);
  return db.getPartnerApplications({status:'Approved'}).filter(p=>p.merchant_user_id &&
    db.findUserById(p.merchant_user_id)?.account_status==='active' && (!p.city_id||cities.some(c=>c.id===p.city_id)));
}
export const GET=withStorage(async(req:NextRequest)=>{
  const user=getUserFromRequest(req);
  const params=req.nextUrl.searchParams;
  const all=directory();
  const data=db.stays();
  if(params.get('view')==='manage'){
    const shop=all.find(a=>user?.role==='merchant' && a.merchant_user_id===user.id);
    if(!shop) return fail('Approved merchant listing required.',403);
    const hotel=shop.business_category==='Hotel / Resort';
    return NextResponse.json({hotel,pin:db.pin(shop.id),rooms:hotel?data.rooms.filter(r=>r.hotel===shop.id):[],
      bookings:hotel?data.bookings.filter(b=>b.hotel===shop.id).map(({guest,...b})=>({...b,status:state({...b,guest})})):[]});
  }
  if(params.get('view')==='mine'){
    if(user?.role!=='member') return fail('Sign in as a member.',401);
    return NextResponse.json({bookings:data.bookings.filter(b=>b.guest===user.id).map(b=>({...b,status:state(b)}))});
  }
  const start=params.get('start')||'',end=params.get('end')||'';
  try {
    nights(start,end);
    const rooms=data.rooms.filter(r=>r.active && all.some(h=>h.id===r.hotel && h.business_category==='Hotel / Resort'))
      .map(r=>({id:r.id,hotel:r.hotel,name:r.name,photo:r.photo,rate:r.rate,capacity:r.capacity,free:available(data,r,start,end)}));
    return NextResponse.json({rooms});
  } catch { return fail('Select valid dates, up to 30 nights.'); }
});

export const POST=withStorage(async(req:NextRequest)=>{
  const user=getUserFromRequest(req);
  if(!user || !['member','merchant'].includes(user.role)) return fail('Sign in to continue.',401);
  try {
    const body=await req.json(),all=directory();
    if(body.action==='pin'){
      const shop=all.find(a=>user.role==='merchant' && a.merchant_user_id===user.id);
      if(!shop) return fail('Approved merchant listing required.',403);
      db.savePin(shop.id,body.lat,body.lng);
      return NextResponse.json({success:true});
    }
    const result=db.updateStay(user,all,body);
    return NextResponse.json({success:true,id:result.id});
  } catch(e){return fail(e instanceof Error?e.message:'Unable to update stay.');}
});
