import React, { useEffect, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MerchantOffer } from '@ilc/shared';
import { useFeed } from './Offers';
import { analyticsService } from '../services/analytics';
import { TYPO } from '../constants/uiTokens';

interface Props {
  refresh: number;
  visible: boolean;
  openMerchants: (query: string) => void;
  openHotels: () => void;
}

interface Listing { id: string; name: string; city: string; category: string }
interface Promotion { id: string; brand: string; title: string; action: string; open: () => void; photo?: string; benefit?: string; city?: string }

export function BusinessSpotlight({ refresh, visible, openMerchants, openHotels }: Props) {
  const [index, setIndex] = useState(0);
  const [broken, setBroken] = useState('');
  const promotions = useFeed<{ offers: MerchantOffer[] }>('/merchant/offers', refresh);
  const directory = useFeed<{ merchants: Listing[] }>('/merchants', refresh);
  const offers = (promotions.data?.offers || []).filter(offer => offer.is_active);
  const slides: Promotion[] = offers.map(offer => ({
    id: offer.id, brand: offer.merchant_name, benefit: offer.discount_label, city: offer.city,
    title: offer.title, action: 'View offer', photo: offer.promotion_image_url, open: () => openMerchants(offer.title),
  }));
  slides.push({ id: 'otamigo-stays', brand: 'Otamigo', title: 'Find your island stay', action: 'Explore hotels', open: openHotels });
  for (const merchant of directory.data?.merchants || []) {
    if (!offers.some(offer => offer.merchant_name === merchant.name)) slides.push({
      id: merchant.id, brand: [merchant.category, merchant.city].filter(Boolean).join(' · '),
      title: merchant.name, action: 'View business', open: () => openMerchants(merchant.name),
    });
  }
  const position = index % slides.length;
  const current = slides[position];
  const ready = !!promotions.data;
  useEffect(() => {
    if (visible && ready) void analyticsService.trackEvent('promotion_viewed', {
      promotion_id: current.id, promotion_title: current.title, placement: 'explore',
    });
  }, [visible, ready, current.id, current.title]);
  const select = () => {
    void analyticsService.trackEvent('promotion_clicked', {
      promotion_id: current.id, promotion_title: current.title, placement: 'explore',
    });
    current.open();
  };

  return (
    <View style={styles.banner}>
      <Image source={current.photo && current.photo !== broken ? { uri: current.photo } : require('../../assets/editorial/island-cove.png')}
        onError={() => setBroken(current.photo || '')} style={styles.image} resizeMode="cover" />
      <View style={[styles.shade, !!current.benefit && !current.photo && {backgroundColor: 'rgba(0, 58, 62, 0.48)'}]} />
      <Pressable accessibilityRole="button" onPress={select} style={styles.body}>
        <Text style={styles.brand} numberOfLines={2}>{current.brand}</Text>
        <Text style={[styles.headline, current.title.length > 26 && styles.longTitle]} numberOfLines={3}>{current.title}</Text>
        {!!current.city && <Text style={styles.city}>{current.city}</Text>}
        <View style={styles.cta}>
          <Text style={styles.ctaText}>{current.action}</Text>
          <Ionicons name="arrow-forward" size={15} color="#064439" />
        </View>
      </Pressable>
      {slides.length > 1 && (
        <View style={styles.controls}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous promotion" style={styles.arrow}
            onPress={() => setIndex((position + slides.length - 1) % slides.length)}>
            <Ionicons name="chevron-back" size={17} color="white" />
          </Pressable>
          <Text style={styles.count}>{position + 1}/{slides.length}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Next promotion" style={styles.arrow}
            onPress={() => setIndex((position + 1) % slides.length)}>
            <Ionicons name="chevron-forward" size={17} color="white" />
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { minHeight: 170, marginHorizontal: 16, marginTop: 16, borderRadius: 23, overflow: 'hidden', backgroundColor: '#054937' },
  image: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  shade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,34,36,0.46)',
    ...Platform.select({ web: { backgroundColor: 'transparent', backgroundImage: 'linear-gradient(90deg,rgba(2,37,39,.90),rgba(3,40,40,.52) 46%,rgba(0,0,0,.03) 84%)' } as any }) },
  body: { paddingHorizontal: 18, paddingVertical: 15, flexGrow: 1, justifyContent: 'center', alignItems: 'flex-start', gap: 6 },
  brand: { ...TYPO.bodyBold, color: '#EBFFED', maxWidth: '100%', fontSize: 13 },
  headline: { ...TYPO.h1, fontSize: 25, lineHeight: 28, letterSpacing: -0.8, color: 'white', maxWidth: '75%' },
  longTitle: { maxWidth: '96%', fontSize: 22, lineHeight: 25 },
  city: { ...TYPO.caption, color: 'white' },
  cta: { marginTop: 4, backgroundColor: 'white', flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 20, paddingVertical: 9, paddingHorizontal: 11, maxWidth: '54%' },
  ctaText: { ...TYPO.caption, color: '#064439', fontWeight: '700', flexShrink: 1 },
  controls: { position: 'absolute', right: 9, bottom: 10, flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(2,26,33,0.73)', borderRadius: 24 },
  count: { ...TYPO.caption, color: 'white' },
  arrow: { width: 38, height: 44, alignItems: 'center', justifyContent: 'center' },
});
