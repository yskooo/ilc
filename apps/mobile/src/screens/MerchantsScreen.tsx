import {BusinessMap} from '../components/BusinessMap';
import { useDesktop, motion } from '../components/WebMotion';
import React, { useState } from 'react';
import { Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MerchantOffer } from '@ilc/shared';
import { ISLAND, TYPO } from '../constants/uiTokens';
import { OfferList, useFeed } from '../components/Offers';

interface Listing {
  logo?: string;
  id: string;
  name: string;
  category: string;
  city: string;
  province: string;
  description: string;
}

const portal = process.env.EXPO_PUBLIC_MERCHANT_URL || (__DEV__
  ? Platform.OS === 'android' ? 'http://10.0.2.2:3001' : 'http://localhost:3001'
  : 'https://ilc-merchant.pages.dev');

export function MerchantsScreen({ showCard, apply, initialSearch,book }: { book:(city:string)=>void; showCard: (offer: MerchantOffer) => void; apply: () => void; initialSearch: string }) {
  const [city, setCity] = useState('');
  const [query, setQuery] = useState(initialSearch);
  const [failed, setFailed] = useState(false);
  const directory = useFeed<{ merchants: Listing[] }>('/merchants');
  const promotions = useFeed<{ offers: MerchantOffer[] }>('/merchant/offers');
  const merchants = directory.data?.merchants || [];
  const offers = promotions.data?.offers || [];
  const cities = [...new Set([...offers, ...merchants].map(m => m.city).filter(Boolean))].sort();
  const matches = (area: string, ...fields: string[]) => (!city || city === area) &&
    [area, ...fields].join(' ').toLowerCase().includes(query.trim().toLowerCase());
  const results = merchants.filter(m => matches(m.city, m.name, m.category, m.province, m.description));
  const deals = offers.filter(o => matches(o.city, o.merchant_name, o.title, o.description));

  const desktop = useDesktop();
  const split = desktop && deals.length > 0 && results.length > 0;
  return (
    <View style={styles.stack}>
      <View style={{flexDirection:'row',alignItems:'center',gap:10,flexWrap:'wrap'}}>
        <Text accessibilityRole="header" style={[styles.heading,{flexGrow:1}]}>Merchants</Text>
        <Pressable accessibilityRole="button" {...motion('control')} onPress={apply} style={{flexDirection:'row',gap:6,alignItems:'center',minHeight:44}}>
          <Ionicons name="add-circle-outline" size={20} color={ISLAND.green}/><Text style={[TYPO.bodyBold,{color:ISLAND.green}]}>List a business</Text>
        </Pressable>
      </View>
      <View style={styles.find}>
        <Ionicons name="search-outline" color={ISLAND.green} size={21} />
        <TextInput accessibilityLabel="Search merchants" placeholder="Business, city or offer" value={query}
          onChangeText={setQuery} placeholderTextColor={ISLAND.muted} style={styles.input} />
        {!!query && <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={8} onPress={() => setQuery('')}>
          <Ionicons name="close-circle" size={22} color={ISLAND.muted} />
        </Pressable>}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
        {['', ...cities].map(area => (
          <Pressable key={area} accessibilityRole="button" accessibilityState={{ selected: area === city }}
            style={[styles.area, city === area && styles.active]} onPress={() => setCity(area)}>
            <Text style={[TYPO.bodyBold, { color: city === area ? 'white' : ISLAND.green }]}>{area || 'All areas'}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={split ? {flexDirection:'row',gap:24} : styles.stack}>
      <View style={[styles.stack,split && {flex:1}]}>
      {promotions.status}
      {deals.length > 0 && <Text style={styles.sub}>Local offers</Text>}
      <OfferList editorial offers={deals} showCard={showCard} />
      </View>
      <View style={[styles.stack,split && {flex:1}]}>
      {directory.status}
      {results.length > 0 && <Text style={styles.sub}>Local businesses</Text>}
      {results.map(m => (
        <View key={m.id} style={[styles.listing,{flexDirection:'column'}]}>
          <View style={{flexDirection:'row',gap:12}}>
          {m.logo ? <Image source={{uri:m.logo}} style={{width:50,height:50,borderRadius:13}} /> : <Ionicons name="storefront-outline" size={25} color={ISLAND.blue} />}
          <View style={{ flex: 1, gap: 5 }}>
            <Text style={[TYPO.h3, { color: ISLAND.ink }]}>{m.name}</Text>
            <Text style={styles.caption}>{[m.category, m.city, m.province].filter(Boolean).join(' · ')}</Text>
            {!!m.description && <Text style={styles.caption}>{m.description}</Text>}
          </View>
          </View>
          {m.category==='Hotel / Resort'&&<Pressable {...motion('pill')} accessibilityRole="button" style={styles.join} onPress={()=>book(m.city)}>
            <Text style={[TYPO.bodyBold,{color:'white'}]}>Find rooms in {m.city}  →</Text>
          </Pressable>}
          <BusinessMap place={m}/>
        </View>
      ))}
      </View>
      </View>
      {!deals.length && !results.length && directory.data && promotions.data && (
        <Text style={styles.caption}>No matches. Try another area or business name.</Text>
      )}
      <View style={styles.callout}>
        <Text style={styles.sub}>Own a local business?</Text>
        <Text style={styles.caption}>Reach viewers in your area. Once approved, you can publish offers and reward visits.</Text>
        <Pressable accessibilityRole="button" onPress={apply} {...motion('pill')} style={styles.join}>
          <Text style={[TYPO.bodyBold, { color: 'white' }]}>Apply as a merchant</Text>
        </Pressable>
        <Pressable accessibilityRole="link" style={styles.link} onPress={() => Linking.openURL(portal).catch(() => setFailed(true))}>
          <Text style={[TYPO.bodyBold, { color: ISLAND.green }]}>Merchant dashboard</Text>
          <Ionicons name="open-outline" size={17} color={ISLAND.green} />
        </Pressable>
        {failed && <Text selectable style={styles.caption}>{portal}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 13 },
  heading: { ...TYPO.h1, color: ISLAND.ink, letterSpacing: -1 },
  sub: { ...TYPO.h2, color: ISLAND.ink, letterSpacing: -0.6 },
  find: { flexDirection: 'row', gap: 9, alignItems: 'center', backgroundColor: 'white', borderWidth:1,borderColor:'#d9e9e5', borderRadius: 16, paddingHorizontal: 14 },
  input: { ...TYPO.body, fontSize: 16, flex: 1, minHeight: 48, color: ISLAND.ink },
  area: { paddingHorizontal: 16, minHeight: 42, backgroundColor: ISLAND.mint, borderRadius: 24, justifyContent: 'center' },
  active: { backgroundColor: ISLAND.green },
  listing: { backgroundColor: 'white', padding: 16, flexDirection: 'row', gap: 14, borderRadius: 22,borderWidth:1,borderColor:'#deeae9' },
  caption: { ...TYPO.body, color: ISLAND.muted },
  callout: { backgroundColor: ISLAND.mint, padding: 18, paddingBottom: 8, borderRadius: 22, gap: 10 },
  join: { backgroundColor: ISLAND.green, borderRadius: 25, alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  link: { justifyContent: 'center', flexDirection: 'row', gap: 6, alignItems: 'center', minHeight: 44 },
});
