import React from 'react';
import { Image, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ISLAND, TYPO } from '../constants/uiTokens';
import { useFeed } from './Offers';
import { motion, useDesktop } from './WebMotion';

export type Business = {pin?:{lat:number;lng:number};id:string;name:string;description:string;city:string;province:string;category:string;logo?:string;website?:string};
const local = (m:Business)=>/\bbacolod\b/i.test(m.city);

export function LocalGuide({open,apply,hotels,refresh}:{
  open:(query?:string)=>void;apply:()=>void;hotels:()=>void;refresh:number;
}) {
  const {data}=useFeed<{merchants:Business[]}>('/merchants',refresh);
  const desktop=useDesktop();
  const businesses=[...(data?.merchants||[])].sort((a,b)=>Number(local(b))-Number(local(a))).slice(0,4);
  const size=desktop ? 290 : 246;
  return <View style={{marginTop:18}}>
    <View style={{flexDirection:'row',alignItems:'center',marginHorizontal:18,marginBottom:6}}>
      <Text accessibilityRole="header" style={[TYPO.h2,{flex:1,color:ISLAND.ink,fontSize:22}]}>Merchant spotlight</Text>
      <Pressable accessibilityRole="button" onPress={()=>open()} style={{paddingVertical:13}}>
        <Text style={[TYPO.bodyBold,{color:ISLAND.green}]}>See all ›</Text>
      </Pressable>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator snapToInterval={size+14}
      contentContainerStyle={{paddingHorizontal:16,paddingVertical:6,gap:14,flexGrow:1}}>
      {businesses.map(m=><Pressable {...motion('tile')} key={m.id} accessibilityRole="button"
        style={[styles.card,{width:size}]} onPress={()=>open(m.name)}>
        <View style={styles.row}>
          {m.logo?<Image source={{uri:m.logo}} style={{width:46,height:46,borderRadius:14}}/>:
            <Ionicons name="storefront" size={34} color={ISLAND.green}/>}
          <Ionicons name="arrow-forward-circle-outline" size={26} color={ISLAND.green}/>
        </View>
        <Text style={styles.name} numberOfLines={2}>{m.name}</Text>
        <Text numberOfLines={1} style={[TYPO.footnote,{color:ISLAND.muted}]}>{[m.city,m.category].filter(Boolean).join(' · ')}</Text>
      </Pressable>)}
      <Pressable accessibilityRole="button" onPress={hotels} {...motion('tile')} style={[styles.card,{width:size,backgroundColor:'#063F37'}]}>
        <Image source={require('../../assets/editorial/island-cove.png')} style={[StyleSheet.absoluteFill,{opacity:.38,width:'100%',height:'100%'}]}/>
        <View style={styles.row}><Ionicons name="bed" size={30} color="white"/><Ionicons name="arrow-forward" size={22} color="white"/></View>
        <Text style={[styles.name,{color:'white'}]}>Find a stay</Text>
        <Text style={[TYPO.footnote,{color:'white'}]}>Hotels & resorts</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={apply} {...motion('tile')} style={[styles.card,{width:size,backgroundColor:'#E2F6EE'}]}>
        <View style={styles.row}><Ionicons name="storefront-outline" size={30} color={ISLAND.green}/><Ionicons name="add-circle" size={28} color={ISLAND.green}/></View>
        <Text style={styles.name}>Own a business in Bacolod?</Text>
        <Text style={[TYPO.bodyBold,{color:ISLAND.green}]}>Apply as a merchant</Text>
      </Pressable>
    </ScrollView>
  </View>;
}
const styles=StyleSheet.create({
  card:{backgroundColor:'white',borderWidth:1,borderColor:'#DFEAE7',borderRadius:22,padding:18,gap:7,minHeight:164,flexGrow:1,overflow:'hidden'},
  row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flex:1,minHeight:44,marginBottom:8},
  name:{...TYPO.h3,fontSize:18,color:ISLAND.ink},
});
