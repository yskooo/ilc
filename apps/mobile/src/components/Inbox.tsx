import React, { useEffect, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatILCDate } from '@ilc/shared';
import { useFeed } from './Offers';
import { motion } from './WebMotion';
import { ISLAND, TYPO } from '../constants/uiTokens';
import { preference } from '../services/notifications';

type Item = {id:string;title:string;message:string;updated_at:string};

export function Inbox({signedIn,alertId}:{signedIn:boolean;alertId?:string}) {
  const [expanded,setExpanded]=useState(!!alertId);
  const [revision,refresh]=React.useReducer(n=>n+1,0);
  const {data,status}=useFeed<{items:Item[]}>('/announcements',revision);
  const [enabled,setEnabled]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const native = Platform.OS!=='web';
  useEffect(()=>{ if(alertId){setExpanded(true);refresh();} },[alertId]);
  useEffect(()=>{
    if (!native || !signedIn) return;
    let active=true;
    setBusy(true);
    preference('status').then(value=>{if(active) setEnabled(value);})
      .catch(()=>{if(active)setMessage('Unable to check notification settings.');})
      .finally(()=>{if(active)setBusy(false);});
    return ()=>{active=false;};
  },[signedIn,native]);
  async function toggle(){
    setBusy(true);
    setMessage('');
    try { setEnabled(await preference(enabled?'disable':'enable')); }
    catch { setMessage('Could not update alerts. Check notification permissions and your connection.'); }
    finally { setBusy(false); }
  }
  const items = [...(data?.items||[])].sort((a,b)=>Number(b.id===alertId)-Number(a.id===alertId));
  return <View style={{borderRadius:18,backgroundColor:'white',padding:16,gap:10}}>
    <Pressable {...motion('control')} accessibilityRole="button" accessibilityState={{expanded}}
      onPress={()=>{ if(!expanded)refresh(); setExpanded(!expanded); }}
      style={{flexDirection:'row',alignItems:'center',gap:10,minHeight:44}}>
      <Ionicons name="notifications-outline" size={23} color={ISLAND.green}/>
      <Text style={[TYPO.h3,{color:ISLAND.ink,flex:1}]}>Announcements</Text>
      <Ionicons name={expanded?'chevron-up':'chevron-down'} size={18} color={ISLAND.green}/>
    </Pressable>
    {expanded && <>
      {native && signedIn && <Pressable accessibilityRole="switch" accessibilityState={{checked:enabled,disabled:busy}}
        disabled={busy} onPress={toggle} style={{backgroundColor:ISLAND.mint,borderRadius:14,padding:14}}>
        <Text style={[TYPO.bodyBold,{color:ISLAND.green}]}>{busy?'Checking…':enabled?'Turn off device alerts':'Enable device alerts'}</Text>
      </Pressable>}
      {native && !signedIn && <Text style={TYPO.body}>Sign in to enable alerts on this device.</Text>}
      {!!message && <Text accessibilityRole="alert">{message}</Text>}
      {status}
      {!status && !items.length && <Text style={[TYPO.body,{color:ISLAND.muted}]}>No announcements yet.</Text>}
      {items.map(item=><View key={item.id} style={{gap:5,borderTopWidth:1,borderColor:ISLAND.field,paddingTop:12}}>
        <Text style={[TYPO.caption,{color:ISLAND.green}]}>{formatILCDate(item.updated_at,true)}</Text>
        <Text style={[TYPO.bodyBold,{color:ISLAND.ink}]}>{item.title}</Text>
        <Text style={[TYPO.body,{color:ISLAND.muted}]}>{item.message}</Text>
      </View>)}
    </>}
  </View>;
}
