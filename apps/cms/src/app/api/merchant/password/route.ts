import { NextRequest, NextResponse } from 'next/server';
import { db, withStorage } from '@/lib/db';
import { getUserFromRequest, requireAdministrator, hashPassword, verifyPassword } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rateLimit';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';
const fail=(error:string,status=400)=>NextResponse.json({error},{status});
const digest=(value:string)=>crypto.createHash('sha256').update(value).digest('hex');

export const GET=withStorage(async (req:NextRequest)=>{
  const {errorResponse}=requireAdministrator(req);
  if(errorResponse)return errorResponse;
  return NextResponse.json({accounts:db.merchantAccessList()});
});

export const POST=withStorage(async (req:NextRequest)=>{
  if(!checkRateLimit(req,'merchant-password',18).allowed)return fail('Try again in a minute.',429);
  const body=await req.json().catch(()=>null);
  if(!body)return fail('Invalid request.');
  const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
  const ok=()=>NextResponse.json({success:true});
  if(body.action==='issue'){
    const {user,errorResponse}=requireAdministrator(req);
    if(errorResponse)return errorResponse;
    const target=db.findUserByEmail(email);
    if(!target || target.role!=='merchant'||target.account_status!=='active')return fail('Select an active merchant.');
    const key=crypto.randomBytes(32).toString('hex');
    const expires=Date.now()+3600000;
    db.setMerchantAccess(target.id,{reset_digest:digest(key),reset_until:expires,requested:0},user!.id);
    return NextResponse.json({key,expires});
  }
  const target=body.action==='change'?db.findUserById(getUserFromRequest(req)?.id||''):db.findUserByEmail(email);
  const valid=target?.role==='merchant' && target.account_status==='active';
  if(body.action==='request'){
    if(valid && !target.requested) db.setMerchantAccess(target.id,{requested:Date.now()});
    return ok();
  }
  const password=body.password;
  if(typeof password!=='string'||password.trim().length<12||password.length>128)return fail('Use 12–128 characters.');
  if(body.action==='change'){
    if(!valid||typeof body.current!=='string'||!verifyPassword(body.current,target.password_hash))return fail('Check your current password.');
    if(password===body.current)return fail('Choose a different password.');
  }else if(body.action==='reset'){
    if(!valid||typeof body.key!=='string'||body.key.length!==64||!target.reset_until||target.reset_until<=Date.now()||
       target.reset_digest!==digest(body.key))return fail('Invalid or expired link. Request a new one.');
  }else return fail('Unknown action.');
  db.setMerchantAccess(target.id,{password_hash:hashPassword(password),auth_version:crypto.randomBytes(16).toString('hex'),
    reset_digest:'',reset_until:0,requested:0},target.id);
  return ok();
});
