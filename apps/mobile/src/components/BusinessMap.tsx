import React from 'react';
import {Linking,Platform,Pressable,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {ISLAND,TYPO} from '../constants/uiTokens';

type Place={name:string;city:string;province:string;pin?:{lat:number;lng:number}};
function area(city:string) {
  if(/bacolod/i.test(city)) return {lat:10.676,lng:122.95};
  if(/makati|bgc|taguig/i.test(city)) return {lat:14.55,lng:121.04};
  if(/iloilo/i.test(city)) return {lat:10.71,lng:122.56};
  if(/cebu city/i.test(city)) return {lat:10.315,lng:123.895};
}

export function BusinessMap({place}:{place:Place}) {
  const point=place.pin||area(place.city);
  const query=place.pin ? place.pin.lat+','+place.pin.lng : [place.name,place.city,place.province,'Philippines'].filter(Boolean).join(', ');
  const delta=place.pin ? .004 : .055;
  const bbox=point && [point.lng-delta,point.lat-delta*.56,point.lng+delta,point.lat+delta*.56].join(',');
  const src='https://www.openstreetmap.org/export/embed.html?layer=mapnik&bbox='+bbox+
    (place.pin?'&marker='+query:'');
  const [failed,setFailed]=React.useState(false);
  const NativeMap=Platform.OS!=='web'?require('react-native-webview').WebView:null;
  return <View style={{gap:8,marginTop:10}}>
    {point && <>
      <Text style={[TYPO.caption,{color:ISLAND.muted}]}>{place.pin?'Business location':'Area preview · '+place.city+' · Exact pin unavailable'}</Text>
      <View style={{height:180,overflow:'hidden',borderRadius:16,backgroundColor:ISLAND.field}}>
        {NativeMap ? <NativeMap source={{uri:src}} style={{flex:1}} originWhitelist={['https://www.openstreetmap.org']}/> :
          React.createElement('iframe',{title:'Map of '+place.name,loading:'lazy',src,style:{width:'100%',height:180,border:0}})}
      </View>
    </>}
    <Pressable accessibilityRole="link" onPress={()=>Linking.openURL('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(query)).catch(()=>setFailed(true))}
      style={{flexDirection:'row',gap:7,alignItems:'center',minHeight:44}}>
      <Ionicons name="navigate-outline" size={18} color={ISLAND.green}/>
      <Text style={[TYPO.bodyBold,{color:ISLAND.green}]}>Open in Google Maps ↗</Text>
    </Pressable>
    {failed && <Text selectable>{query}</Text>}
  </View>;
}
