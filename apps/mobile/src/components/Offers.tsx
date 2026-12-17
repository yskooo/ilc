import { motion } from './WebMotion';
import React, { useEffect, useState } from 'react';
import { Image, ActivityIndicator, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MerchantOffer } from '@ilc/shared';
import { ISLAND, TYPO } from '../constants/uiTokens';
import { api } from '../services/api';

export function useFeed<T>(url: string | null, refresh = 0) {
  const [response, setResponse] = useState<{url:string;value:T}>();
  const data=response?.url===url?response?.value:undefined;
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') setRetry(n => n + 1);
    });
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    let current = true;
    setError(false);
    if (!url) { setResponse(undefined); return; }
    api.fetch<T>(url).then(value => {
      if (current) setResponse({url,value});
    }).catch(() => {
      if (current) setError(true);
    });
    return () => { current = false; };
  }, [url, retry, refresh]);
  const status = error ? (
    <Pressable accessibilityRole="button" onPress={() => setRetry(n => n + 1)} style={styles.retry}>
      <Text style={styles.link}>Unable to refresh. Try again</Text>
    </Pressable>
  ) : !data ? <ActivityIndicator color={ISLAND.green} /> : null;
  return { data, status };
}

export function OfferList({ offers, showCard, editorial }: { editorial?:boolean; offers: MerchantOffer[]; showCard: (offer: MerchantOffer) => void }) {
  return (
    <>
      {offers.map(offer => (
        <Pressable {...motion('tile')} key={offer.id} accessibilityRole="button" onPress={() => showCard(offer)}
          accessibilityHint="Show your digital card at the merchant" style={({ pressed }) => [styles.offer, pressed && { opacity: 0.72 }]}>
          {editorial&&offer.promotion_image_url&&<View style={{borderRadius:16,overflow:'hidden',backgroundColor:ISLAND.mint}}>
            <Image source={{uri:offer.promotion_image_url}} style={{width:'100%',aspectRatio:2.32}} resizeMode="cover"/>
            <View style={{position:'absolute',bottom:12,left:12,right:12,flexDirection:'row',alignItems:'center'}}>
              <Text numberOfLines={1} style={[styles.link,{color:'white',backgroundColor:'#003f36eb',paddingVertical:7,paddingHorizontal:12,borderRadius:13,overflow:'hidden'}]}>{offer.merchant_name}</Text>
            </View>
          </View>}
          <View style={styles.line}>
            <Text style={styles.badge}><Ionicons name="pricetag" size={14} />  {offer.discount_label}</Text>
            <Text style={styles.link}><Ionicons name="star" color="#B37500" size={16} />  +{offer.points_awarded} pts</Text>
          </View>
          <Text style={styles.title}>{offer.title}</Text>
          {!!offer.description && <Text style={styles.caption}>{offer.description}</Text>}
          <View style={{flexDirection:"row",alignItems:"center",gap:10}}>
            {!!offer.merchant_logo && <Image source={{uri:offer.merchant_logo}} style={{width:36,height:36,borderRadius:10}} />}
            <Text style={[styles.caption,{flex:1}]}>{offer.merchant_name} · {offer.city}</Text>
          </View>
          <View style={[styles.line, {backgroundColor:ISLAND.mint, padding:13, borderRadius:16, marginTop:6}]}>
            <Text style={styles.link}>Show digital card</Text>
            <Ionicons name="qr-code-outline" color={ISLAND.green} size={20} />
          </View>
        </Pressable>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  retry: { minHeight: 44, justifyContent: 'center' },
  link: { ...TYPO.bodyBold, color: ISLAND.green },
  offer: { backgroundColor: 'white', borderRadius: 20, borderWidth: 1, borderColor: '#DEEAE9', padding: 16, gap: 7 },
  line: { flexDirection: 'row', gap: 8, justifyContent: 'space-between', alignItems: 'center' },
  badge: { ...TYPO.caption, flexShrink: 1, fontWeight: '700', backgroundColor: ISLAND.mint, color: ISLAND.green,
    paddingHorizontal: 10, paddingVertical: 5, overflow: 'hidden', borderRadius: 10 },
  title: { ...TYPO.h3, fontWeight: '700', color: ISLAND.ink },
  caption: { ...TYPO.footnote, color: ISLAND.muted, marginBottom: 4 },
});
