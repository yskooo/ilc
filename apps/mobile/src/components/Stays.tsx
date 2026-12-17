import {Ionicons} from '@expo/vector-icons';
import {Modal,SafeAreaView,ScrollView} from 'react-native';
import {Celebration} from './Celebration';
import {celebrate} from '../services/sound';
import React,{useState} from 'react';
import {Image,Pressable,StyleSheet,Text,View} from 'react-native';
import {formatILCDate} from '@ilc/shared';
import {ISLAND,TYPO} from '../constants/uiTokens';
import {api} from '../services/api';
import {Business} from './LocalGuide';
import {BusinessMap} from './BusinessMap';
import {PrototypeQrCode} from './PrototypeArtwork';
import {useFeed} from './Offers';
import {motion} from './WebMotion';

type Room={photo?:string;id:string;hotel:string;name:string;rate:number;free:number;capacity:number};
type Booking={id:string;name:string;property:string;total:number;start:string;end:string;status:string;created:number};
const money=(amount:number)=>'₱'+amount.toLocaleString('en-PH');

function StatusChip({status}:{status:string}){
  const [backgroundColor,color]=status==='confirmed'?['#d6f6e9','#006545']:status==='expired'?['#e9edf3','#47546a']:status==='pending'?['#fff2d4','#835005']:['#ffeaec','#982c43'];
  return <Text style={[TYPO.bodyBold,{fontSize:13,backgroundColor,color,borderRadius:22,paddingHorizontal:12,paddingVertical:6,overflow:'hidden'}]}>{status[0].toUpperCase()+status.slice(1)}</Text>
}

export function Counter({label,value,limit,change}:{label:string;value:number;limit:number;change:(n:number)=>void}){
  return <View style={s.row}>
    <Text style={s.heading}>{label}</Text>
    <Pressable accessibilityLabel={'Fewer '+label} accessibilityRole="button" style={s.step} disabled={value===1} onPress={()=>change(value-1)}><Text style={s.action}>−</Text></Pressable>
    <Text style={s.action}>{value}</Text>
    <Pressable accessibilityLabel={'More '+label} accessibilityRole="button" style={s.step} disabled={value===limit} onPress={()=>change(value+1)}><Text style={s.action}>+</Text></Pressable>
  </View>;
}

export function Stays({hotels,start,end,nights,guests,signedIn,onLogin,searched}:{
  hotels:Business[];start:string;end:string;nights:number;guests:number;signedIn:boolean;onLogin:()=>void;searched:boolean;
}){
  const [revision,refresh]=React.useReducer(n=>n+1,0);
  const [selected,select]=useState<Room>();
  const [receipt,setReceipt]=useState('');
  const [cancel,setCancel]=useState('');
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const stock=useFeed<{rooms:Room[]}>(searched?'/stays?start='+start+'&end='+end:null,revision);
  const mine=useFeed<{bookings:Booking[]}>(signedIn?'/stays?view=mine':null,revision);
  React.useEffect(()=>{select(undefined);setMessage('');},[start,end,guests,searched]);
  async function submit(body:object){
    if(busy)return;
    setBusy(true);setMessage('');
    try{
      const result=await api.fetch<{id:string}>('/stays',{method:'POST',body:JSON.stringify(body)});
      if(cancel)setMessage('Booking cancelled.');
      else {setReceipt(result.id.slice(0,8).toUpperCase());void celebrate().catch(()=>{});}
      select(undefined);setCancel('');
    }catch(e){setMessage(e instanceof Error?e.message:'Refresh and retry.');}
    finally{setBusy(false);refresh();}
  }
  return <View style={{gap:14}}>
    {(!!receipt||!!selected)&&signedIn&&<Modal transparent animationType="fade"
      onRequestClose={()=>{if(!busy){select(undefined);setReceipt("")}}}>
      {selected?<SafeAreaView style={{flex:1,backgroundColor:ISLAND.background}}>
        <ScrollView contentContainerStyle={{width:'100%',maxWidth:1060,alignSelf:'center',padding:18,paddingBottom:50,gap:18}}>
          <Pressable accessibilityRole="button" disabled={busy} onPress={()=>select(undefined)} style={[s.link,{alignSelf:'flex-start',flexDirection:'row',alignItems:'center'}]}>
            <Ionicons name="chevron-back" size={20} color={ISLAND.green}/><Text style={s.action}>Rooms</Text>
          </Pressable>
          <Text accessibilityRole="header" style={[TYPO.h1,{color:ISLAND.ink}]}>Checkout</Text>
          <View style={{flexDirection:'row',gap:18,flexWrap:'wrap',alignItems:'flex-start'}}>
            <View style={[s.card,{flexBasis:320,flexGrow:1,flexShrink:1,minWidth:0}]}>
              {selected.photo&&<Image source={{uri:selected.photo}} style={{width:'100%',aspectRatio:2.15,borderRadius:16}}/>}
              <Text style={s.action}>{hotels.find(h=>h.id===selected.hotel)?.name}</Text>
              <Text style={s.title}>{selected.name}</Text>
              <Text style={s.copy}>{formatILCDate(start)} – {formatILCDate(end)} · {guests} {guests===1?'guest':'guests'}</Text>
              <Text style={s.copy}>{money(selected.rate)} × {nights} {nights===1?'night':'nights'}</Text>
              <View style={[s.row,{borderTopWidth:1,borderColor:'#d9e9e4',paddingTop:14}]}>
                <Text style={s.heading}>Total</Text><Text style={s.title}>{money(nights*selected.rate)}</Text>
              </View>
            </View>
            <View style={[s.card,{flexBasis:320,flexGrow:1,flexShrink:1,minWidth:0,gap:16}]}>
              <Text style={s.title}>GCash simulation</Text>
              <View style={{alignItems:'center'}}><PrototypeQrCode seed={'ILC-TEST-'+selected.id.slice(0,8)+'-'+nights*selected.rate} size={156}/></View>
              <Text style={s.copy}>Test only. No money will move. The hotel has 30 minutes to confirm your request.</Text>
              {!!message&&<Text accessibilityRole="alert" style={{color:'#a33645'}}>{message}</Text>}
              <Pressable {...motion('pill')} accessibilityRole="button" style={s.primary} disabled={busy}
                onPress={()=>submit({action:'simulate',room:selected.id,rate:selected.rate,start,end,guests})}>
                <Text style={s.white}>{busy?'Submitting…':'Simulate payment · '+money(nights*selected.rate)}</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
:
      <View style={{flex:1,padding:18,alignItems:'center',justifyContent:'center',backgroundColor:'#072f2caa'}}>
        <View style={[s.card,{width:'100%',maxWidth:410,alignItems:'center',padding:24,gap:16}]}>
          <Celebration label=""/>
          <Text accessibilityRole="alert" style={[s.title,{textAlign:'center'}]}>Booking request sent!</Text>
          <Text style={s.action}>Pending confirmation · {receipt}</Text>
          <Text style={[s.copy,{textAlign:'center'}]}>Your simulated payment was successful. The hotel has 30 minutes to confirm. Check My bookings for updates.</Text>
          <Pressable accessibilityRole="button" style={[s.primary,{width:'100%'}]} onPress={()=>setReceipt('')}><Text style={s.white}>Done</Text></Pressable>
        </View>
      </View>}
    </Modal>}
    {searched && <>
      <Text style={s.copy}>{formatILCDate(start)} – {formatILCDate(end)} · {guests} {guests===1?'guest':'guests'}</Text>
      {stock.status}
      {!stock.status && <Pressable accessibilityRole="button" onPress={()=>{refresh();select(undefined);}} style={s.link}><Text style={s.action}>Refresh availability</Text></Pressable>}
      {hotels.map(h=>{
        const rooms=stock.data?.rooms.filter(r=>r.hotel===h.id && r.free>0 && r.capacity>=guests);
        return <View style={s.card} key={h.id}>
          {h.logo && <Image source={{uri:h.logo}} style={{width:52,height:52,borderRadius:15}}/>}
          <Text style={s.title}>{h.name}</Text>
          <Text style={s.copy}>{h.city} · {h.description}</Text>
          {rooms?.length===0 && <Text style={s.copy}>No matching rooms for this stay.</Text>}
          <View style={{flexDirection:'row',gap:16,flexWrap:'wrap'}}>
          {rooms?.map(r=><View key={r.id} style={[s.room,{flexGrow:1,flexBasis:300,minWidth:0,padding:12,borderRadius:20,backgroundColor:'#f4f8f7',borderWidth:1,borderColor:selected?.id===r.id?ISLAND.green:'#e7efec'}]}>
            {r.photo && <Image source={{uri:r.photo}} accessibilityLabel={r.name} resizeMode="cover"
              style={{width:'100%',aspectRatio:1.78,maxHeight:310,borderRadius:15,backgroundColor:ISLAND.mint}}/>}
            <View style={{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'}}>
              <Text style={[s.heading,{flexGrow:1}]}>{r.name}</Text>
              <Text style={[s.action,{backgroundColor:ISLAND.mint,paddingVertical:5,paddingHorizontal:10,borderRadius:12,fontSize:12,overflow:'hidden'}]}>{r.free} left</Text>
            </View>
            <Text style={s.copy}>Up to {r.capacity} {r.capacity===1?'guest':'guests'} · {money(r.rate)} per night</Text>
            <Text style={s.title}>{money(nights*r.rate)} total</Text>
            <Pressable {...motion('pill')} accessibilityRole="button" disabled={busy} style={s.primary}
              onPress={()=>{setMessage('');setCancel('');if(signedIn)select(r);else onLogin();}}>
              <Text style={s.white}>{signedIn?'Continue to checkout':'Sign in to book'}</Text>
            </Pressable>
          </View>)}
          </View>
          <BusinessMap place={h}/>
        </View>;
      })}
    </>}
    {!!message && <Text accessibilityRole="alert" style={[s.action,{padding:15,backgroundColor:ISLAND.mint,borderRadius:14}]}>{message}</Text>}
    {signedIn && <>
      <View style={s.row}><Text style={s.heading}>My bookings</Text>
        <Pressable accessibilityRole="button" style={s.link} onPress={refresh}><Text style={s.action}>Refresh</Text></Pressable>
      </View>
      {mine.status}
      {mine.data?.bookings.length===0 && <Text style={s.copy}>Your test stays will appear here.</Text>}
      {mine.data?.bookings.map(b=><View key={b.id} style={s.card}>
        <View style={s.row}><StatusChip status={b.status}/><Text style={s.copy}>{b.id.slice(0,8).toUpperCase()}</Text></View>
        <Text style={s.heading}>{b.property} · {b.name}</Text>
        <Text style={s.copy}>{formatILCDate(b.start)} – {formatILCDate(b.end)}</Text>
        <Text style={s.copy}>{money(b.total)} · Simulated GCash</Text>
        {b.status==='pending' && <Text style={s.copy}>Hold ends {formatILCDate(new Date(b.created+1800000).toISOString(),true)}</Text>}
        {['confirmed','pending'].includes(b.status) && b.start>=new Date(Date.now()+28800000).toISOString().slice(0,10) &&
          <View style={s.row}>
            <Pressable accessibilityRole="button" disabled={busy} style={s.link} onPress={()=>{
              if(cancel===b.id)void submit({action:'cancel',id:b.id});
              else {setCancel(b.id);select(undefined);}
            }}><Text style={s.action}>{cancel===b.id?'Confirm cancellation':'Cancel booking'}</Text></Pressable>
            {cancel===b.id && <Pressable accessibilityRole="button" style={s.link} onPress={()=>setCancel('')}><Text style={s.action}>Keep stay</Text></Pressable>}
          </View>}
      </View>)}
    </>}
  </View>;
}
const s=StyleSheet.create({
  row:{flexDirection:'row',alignItems:'center',gap:14,flexWrap:'wrap'},
  title:{...TYPO.h2,color:ISLAND.ink},heading:{...TYPO.h3,color:ISLAND.ink,flexGrow:1},
  copy:{...TYPO.body,color:ISLAND.muted},action:{...TYPO.bodyBold,color:ISLAND.green},
  step:{width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center',backgroundColor:ISLAND.mint},
  card:{padding:18,gap:10,backgroundColor:'white',borderRadius:22,borderWidth:1,borderColor:'#DEEAE6'},
  room:{padding:16,gap:10,borderRadius:18,backgroundColor:ISLAND.background},
  primary:{backgroundColor:ISLAND.green,borderRadius:26,padding:14,alignItems:'center'},
  link:{justifyContent:'center',minHeight:44},white:{...TYPO.bodyBold,color:'white',textAlign:'center'},
});
