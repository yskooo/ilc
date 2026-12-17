import React from 'react';
import {Linking,Platform,Pressable,Text,View,useWindowDimensions} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {ISLAND,TYPO} from '../constants/uiTokens';

type Place={name:string;city:string;province:string;pin?:{lat:number;lng:number}};
function area(city:string) {
  if(/marikina/i.test(city)) return {lat:14.6507,lng:121.1029};
  if(/bacolod/i.test(city)) return {lat:10.676,lng:122.95};
  if(/makati|bgc|taguig/i.test(city)) return {lat:14.55,lng:121.04};
  if(/iloilo/i.test(city)) return {lat:10.71,lng:122.56};
  if(/cebu city/i.test(city)) return {lat:10.315,lng:123.895};
}

export function BusinessMap({place}:{place:Place}) {
  const point=place.pin||area(place.city);
  const query=place.pin ? place.pin.lat+','+place.pin.lng : [place.name,place.city,place.province,'Philippines'].filter(Boolean).join(', ');
  const [expanded,setExpanded]=React.useState(false);
  const {width,height}=useWindowDimensions();
  const mapHeight=expanded?Math.max(320,Math.min(560,height*.63)):width<600?204:232;
  const delta=place.pin ? .004 : .031;
  const bbox=point && [point.lng-delta,point.lat-delta*.56,point.lng+delta,point.lat+delta*.56].join(',');
  const src='https://www.openstreetmap.org/export/embed.html?layer=mapnik&bbox='+bbox+
    (place.pin?'&marker='+query:'');
  const [failed,setFailed]=React.useState(false);
  const NativeMap=Platform.OS!=='web'?require('react-native-webview').WebView:null;
  return <View style={{gap:10,marginTop:12,padding:12,backgroundColor:ISLAND.background,borderRadius:20}}>
    {point && <>
      <View style={{flexDirection:'row',alignItems:'center',gap:10}}>
        <Ionicons name="location" size={23} color={ISLAND.green}/>
        <View style={{flex:1}}><Text style={[TYPO.bodyBold,{color:ISLAND.ink}]}>{place.city||place.name}</Text>
        <Text style={[TYPO.caption,{color:ISLAND.muted}]}>{place.pin?'Business location':'Area only · Exact pin unavailable'}</Text></View>
        <Pressable accessibilityLabel={expanded?'Collapse map':'Expand map'} accessibilityRole="button"
          accessibilityState={{expanded}} onPress={()=>setExpanded(x=>!x)}
          style={{height:44,width:44,backgroundColor:'white',borderRadius:14,justifyContent:'center',alignItems:'center'}}>
          <Ionicons name={expanded?'contract-outline':'expand-outline'} size={22} color={ISLAND.green}/>
        </Pressable>
      </View>
      <View style={{height:mapHeight,overflow:'hidden',borderRadius:16,backgroundColor:ISLAND.field}}>
        {NativeMap ? <NativeMap source={{uri:src}} style={{flex:1}} originWhitelist={['https://www.openstreetmap.org']}/> :
          React.createElement('iframe',{title:'Map of '+place.name,loading:'lazy',src,style:{width:'100%',height:mapHeight,border:0}})}
      </View>
    </>}
    <Pressable accessibilityRole="link" onPress={()=>Linking.openURL('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(query)).catch(()=>setFailed(true))}
      style={{flexDirection:'row',gap:7,alignItems:'center',minHeight:44,justifyContent:"center",borderRadius:14,backgroundColor:ISLAND.mint}}>
      <Ionicons name="navigate-outline" size={18} color={ISLAND.green}/>
      <Text style={[TYPO.bodyBold,{color:ISLAND.green}]}>Open in Google Maps</Text>
    </Pressable>
    {failed && <Text selectable>{query}</Text>}
  </View>;
}
