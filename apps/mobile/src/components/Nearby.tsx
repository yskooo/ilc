import React,{createContext,useEffect,useState,useContext,useRef} from 'react';
import {AppState,Modal,Platform,Pressable,Text,View,StyleSheet,ScrollView} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import type {CampaignLocation as Zone,MerchantOffer} from '@ilc/shared';
import {api} from '../services/api';
import {ISLAND,TYPO} from '../constants/uiTokens';
import {useFeed} from './Offers';

const web=Platform.OS==='web';
const pref='ilc-nearby';
const read=async (key:string)=>{
  try{return web?localStorage.getItem(key):await require('expo-secure-store').getItemAsync(key)}catch{return null}
};
const save=async(key:string,value:string)=>{
  try{if(web)localStorage.setItem(key,value);else await require('expo-secure-store').setItemAsync(key,value)}catch{}
};
async function permission(){
  if(web){
    if(!navigator.geolocation)throw Error('Location is unavailable in this browser.');
    if('Notification' in window && Notification.permission==='default')
      await Notification.requestPermission().catch(()=>{});
  }else{
    const location= require('expo-location') as typeof import('expo-location');
    if(!(await location.requestForegroundPermissionsAsync()).granted)throw Error('Allow location access in Settings.');
    await require('expo-notifications').requestPermissionsAsync();
  }
}
async function notify(zone:Zone){
  const id='nearby:'+zone.id;
  if(web){
    if(!('Notification' in window)||Notification.permission!=='granted'||!navigator.serviceWorker)return;
    await navigator.serviceWorker.register('/sw.js');
    const worker=await navigator.serviceWorker.ready;
    await worker.showNotification(zone.welcome_title!,{body:zone.welcome_message,icon:'/island.jpg',data:{id},tag:id});
  }else{
    await require('expo-notifications').scheduleNotificationAsync({content:{
      title:zone.welcome_title,body:zone.welcome_message,data:{announcement:id},sound:'default'
    },trigger:null});
  }
}

type Point={latitude:number;longitude:number;accuracy:number|null};
function meters(p:Point,z:Zone){
  const r=Math.PI/180;
  const a=Math.sin((p.latitude-z.latitude)*r/2)**2+Math.cos(p.latitude*r)*Math.cos(z.latitude*r)*Math.sin((p.longitude-z.longitude)*r/2)**2;
  return 12742000*Math.asin(Math.min(1,Math.sqrt(a)));
}
const Nearby=createContext<{enabled:boolean;status:string;toggle:()=>void;test:()=>void}|null>(null);
export function NearbySettings(){
  const settings=useContext(Nearby);
  if(!settings)return null;
  const {enabled,status,toggle,test}=settings;
  return <View style={{padding:16,borderRadius:20,backgroundColor:'white',gap:6}}>
    <Pressable accessibilityRole="switch" accessibilityLabel="Nearby welcomes" accessibilityState={{checked:enabled}} onPress={toggle} style={s.row}>
      <Ionicons name="location-outline" size={23} color={ISLAND.green}/>
      <Text style={[TYPO.bodyBold,{flex:1,color:ISLAND.ink}]}>Nearby welcomes</Text>
      <Text style={s.link}>{enabled?'On':'Off'}</Text>
    </Pressable>
    <Text style={[TYPO.footnote,{color:ISLAND.muted}]}>Get local offers while the app is open. Your location stays on this device.</Text>
    {enabled&&web&&(typeof Notification==='undefined'||Notification.permission!=='granted')&&<Text style={[TYPO.caption,{color:ISLAND.green}]}>For device alerts, allow notifications in site settings. On iPhone, open the app from your Home Screen.</Text>}
    {!!status&&<Text accessibilityLiveRegion="polite" style={[TYPO.caption,{color:ISLAND.muted}]}>{status}</Text>}
    {enabled&&<Pressable accessibilityRole="button" onPress={test} style={s.row}><Text style={s.link}>Test my location</Text></Pressable>}
  </View>
}
export function NearbyProvider({children,open,showCard}:{children:React.ReactNode;open:()=>void;showCard:(o:MerchantOffer)=>void}){
  const [enabled,set]=useState(false);
  const [status,say]=useState('');
  const [testCount,retry]=useState(0);
  const [zone,welcome]=useState<Zone>();
  const [active,resume]=useState(true);
  const [rev,refresh]=useState(0);
  const offers=useFeed<{offers:MerchantOffer[]}>(zone?.welcome_offer_id?'/merchant/offers':null,rev);
  const reward=offers.data?.offers.find(o=>o.id===zone?.welcome_offer_id);
  const inside=useRef(new Set<string>());
  const force=useRef(false);
  useEffect(()=>{
    let mounted=true;
    void read(pref).then(value=>{if(mounted&&value==='on')set(true)});
    const sub=AppState.addEventListener('change',v=>resume(v==='active'));
    return ()=>{mounted=false;sub.remove()};
  },[]);
  useEffect(()=>{
    if(!enabled||!active)return;
    let alive=true,stop=()=>{},zones:Zone[]=[],last:Point|undefined;
    const check=(p:Point)=>{
      if(!alive)return;
      last=p;
      const accuracy=p.accuracy||0;
      let match:Zone|undefined,uncertain=false;
      for(const z of zones){
        const d=meters(p,z),radius=z.radius_meters;
        if(d>radius+Math.max(50,accuracy))inside.current.delete(z.id);
        if(d<=radius && accuracy>radius){uncertain=true;continue}
        if(d<=radius && (!match||d<meters(p,match)))match=z;
      }
      if(!match){
        force.current=false;
        say(uncertain?'A more precise location is needed. Try again outdoors.':'Outside the active welcome zones.');
        return;
      }
      const inAppOnly=web && (!('Notification' in window)||Notification.permission!=='granted'||!navigator.serviceWorker);
      say('Inside '+match.name+(inAppOnly?' · In-app alerts only':''));
      if(!force.current&&inside.current.has(match.id))return;
      force.current=false;
      inside.current.add(match.id);
      refresh(v=>v+1);
      welcome(match);
      void notify(match).catch(()=>say('Inside '+match!.name+' · In-app alerts only'));
    };
    const fail=(denied:boolean)=>{
      if(!alive)return;
      say(denied?'Allow location access in your device settings.':'Waiting for GPS. Try again near a window.');
      if(denied){set(false);void save(pref,'off')}
    };
    const load=async()=>{
      try{
        const data=await api.fetch<{locations:Zone[]}>('/campaigns/locations');
        if(!alive)return;
        zones=data.locations.filter(z=>z.is_active&&z.welcome_enabled&&z.welcome_title&&z.welcome_message);
        if(last)check(last);
      }catch{zones=[];say('Unable to load welcomes. Check your connection.')}
    };
    say('Checking nearby offers…');
    void load().then(async()=>{
      if(!alive)return;
      if(web){
        if(!navigator.geolocation)return fail(true);
        const id=navigator.geolocation.watchPosition(p=>check(p.coords),e=>fail(e.code===1),{enableHighAccuracy:true,maximumAge:5000,timeout:25000});
        stop=()=>navigator.geolocation.clearWatch(id);
      }else{
        const loc=require('expo-location') as typeof import('expo-location');
        const watch=await loc.watchPositionAsync({accuracy:loc.Accuracy.High,distanceInterval:20},p=>check(p.coords));
        if(!alive)watch.remove();else stop=()=>watch.remove();
      }
    }).catch(()=>fail(true));
    const timer=setInterval(load,120000);
    return ()=>{alive=false;clearInterval(timer);stop()};
  },[enabled,active,testCount]);
  async function toggle(){
    if(enabled){set(false);inside.current.clear();say('');await save(pref,'off');return}
    try{await permission();set(true);await save(pref,'on')}catch(e){say(e instanceof Error?e.message:'Allow location access.')}
  }
  return <Nearby.Provider value={{enabled,status,toggle,test:()=>{force.current=true;retry(n=>n+1)}}}>
    {children}
    {zone&&<Modal transparent animationType="fade" onRequestClose={()=>welcome(undefined)}>
      <View style={s.scrim}><ScrollView style={{width:"100%",maxWidth:440,flexGrow:0}} contentContainerStyle={s.panel}>
        <View style={s.row}><Ionicons name="location" size={22} color={ISLAND.green}/><Text style={[s.link,{flex:1}]}>{zone.name}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close welcome" hitSlop={10} onPress={()=>welcome(undefined)}><Ionicons name="close" size={26}/></Pressable>
        </View>
        <Text style={[TYPO.h1,{color:ISLAND.ink}]}>{zone.welcome_title}</Text>
        <Text style={[TYPO.body,{color:ISLAND.muted}]}>{zone.welcome_message}</Text>
        {!!zone.welcome_offer_id&&offers.status}
        {reward?<View style={s.offer}>
          <Text style={s.link}>{reward.merchant_name} · {reward.discount_label} · +{reward.points_awarded} pts</Text>
          <Text style={TYPO.h3}>{reward.title}</Text><Text style={TYPO.body}>{reward.description}</Text>
        </View>:!!zone.welcome_offer_id&&offers.data&&<Text>This offer is no longer active.</Text>}
        <Pressable style={s.action} accessibilityRole="button" onPress={()=>{welcome(undefined);reward?showCard(reward):open()}}>
          <Text style={[TYPO.bodyBold,{color:'white'}]}>{reward?'Show digital card':'Explore merchants'}</Text>
        </Pressable>
      </ScrollView></View>
    </Modal>}
  </Nearby.Provider>
}
const s=StyleSheet.create({
  row:{flexDirection:'row',alignItems:'center',gap:8,minHeight:44},
  link:{...TYPO.bodyBold,color:ISLAND.green},
  scrim:{flex:1,backgroundColor:'#082926aa',justifyContent:'center',alignItems:'center',padding:16},
  panel:{backgroundColor:'white',borderRadius:26,padding:22,gap:14,width:'100%',maxWidth:440},
  offer:{backgroundColor:ISLAND.mint,borderRadius:16,padding:16,gap:5},
  action:{backgroundColor:ISLAND.green,borderRadius:18,minHeight:52,alignItems:'center',justifyContent:'center'}
});
