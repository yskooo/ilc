import { motion } from './WebMotion';
import React, { useEffect, useRef, useState } from 'react';
import Animated, { interpolate, runOnJS, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { displayTitle } from './ChannelVideo';
import { AccessibilityInfo, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MerchantOffer, Video } from '@ilc/shared';
import { useFeed } from './Offers';
import { analyticsService } from '../services/analytics';
import { TYPO } from '../constants/uiTokens';

interface Props {
  pick?: Video;
  onPlay: (video: Video) => void;
  refresh: number;
  visible: boolean;
  openMerchants: (query: string) => void;
  openHotels: () => void;
}

interface Listing { logo?: string; id: string; name: string; city: string; category: string }
interface Promotion { logo?: string; id: string; brand: string; title: string; action: string; open: () => void; photo?: string; benefit?: string; city?: string }

export function BusinessSpotlight({ pick, onPlay, refresh, visible, openMerchants, openHotels }: Props) {
  const [index, setIndex] = useState(0);
  const pager = useRef<React.ElementRef<typeof Animated.ScrollView>>(null);
  const [width,setWidth] = useState(0);
  const [reduce,setReduce] = useState(true);
  const offset = useSharedValue(0);
  const track = useAnimatedScrollHandler(event=>{ offset.value=event.contentOffset.x; });
  useEffect(()=>{
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduce);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged',setReduce);
    return ()=>sub.remove();
  },[]);
  const promotions = useFeed<{ offers: MerchantOffer[] }>('/merchant/offers', refresh);
  const directory = useFeed<{ merchants: Listing[] }>('/merchants', refresh);
  const offers = (promotions.data?.offers || []).filter(offer => offer.is_active);
  const slides: Promotion[] = offers.map(offer => ({
    id: offer.id, logo:offer.merchant_logo || undefined, brand: offer.merchant_name, benefit: offer.discount_label, city: offer.city,
    title: offer.title, action: 'View offer', photo: offer.promotion_image_url, open: () => openMerchants(offer.title),
  }));
  slides.push({ id: 'otamigo-stays', brand: 'Island Living · Bacolod', title: 'Find your island stay', action: 'Explore hotels', open: openHotels });
  for (const merchant of directory.data?.merchants || []) {
    if (!offers.some(offer => offer.merchant_name === merchant.name)) slides.push({
      id: merchant.id, logo:merchant.logo, brand: [merchant.category, merchant.city].filter(Boolean).join(' · '),
      title: merchant.name, action: 'View business', open: () => openMerchants(merchant.name),
    });
  }
  if (pick) slides.push({
    id:'pick-'+pick.id, brand:'Island Living Channel', title:displayTitle(pick.title),
    photo: pick.thumbnail_path || (pick.youtube_video_id ? 'https://i.ytimg.com/vi/'+pick.youtube_video_id+'/hqdefault.jpg' : undefined),
    action:'Watch video', open:()=>onPlay(pick),
  });
  const total=slides.length;
  useAnimatedReaction(
    ()=>width ? Math.min(total-1,Math.max(0,Math.round(offset.value/width))) : 0,
    (next,prior)=>{ if(next!==prior) runOnJS(setIndex)(next); },
    [width,total]
  );
  const position = index % slides.length;
  useEffect(()=>{
    if(width) pager.current?.scrollTo({x:width*position,animated:false});
  },[width,slides.length]);
  const move = (delta:number)=>{
    const next=(position+delta+slides.length)%slides.length;
    pager.current?.scrollTo({x:width*next,animated:!reduce});
    setIndex(next);
  };
  const current = slides[position];
  const ready = !!promotions.data;
  useEffect(() => {
    if (visible && ready) void analyticsService.trackEvent('promotion_viewed', {
      promotion_id: current.id, promotion_title: current.title, placement: 'explore',
    });
  }, [visible, ready, current.id, current.title]);
  const select = (slide:Promotion) => {
    void analyticsService.trackEvent('promotion_clicked',{
      promotion_id:slide.id,promotion_title:slide.title,placement:'explore',
    });
    slide.open();
  };
  return (
    <View style={styles.banner} onLayout={e=>setWidth(e.nativeEvent.layout.width)}>
      {width>0 && <Animated.ScrollView ref={pager} horizontal pagingEnabled bounces={false}
        showsHorizontalScrollIndicator={false} onScroll={track} scrollEventThrottle={16}
        style={Platform.OS==='web'?{scrollSnapType:'x mandatory'} as any:undefined}
        >
        {slides.map((slide,i)=><BannerCard key={slide.id} current={slide} i={i} offset={offset}
          width={width} reduce={reduce} select={()=>select(slide)} />)}
      </Animated.ScrollView>}
      {slides.length > 1 && (
        <View style={[styles.controls, width >= 900 && {right:26,bottom:24}]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous promotion" {...motion('arrow')} style={styles.arrow}
            onPress={() => move(-1)}>
            <Ionicons name="chevron-back" size={17} color="white" />
          </Pressable>
          <Text style={styles.count}>{position + 1}/{slides.length}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Next promotion" {...motion('arrow')} style={styles.arrow}
            onPress={()=>move(1)}>
            <Ionicons name="chevron-forward" size={17} color="white" />
          </Pressable>
        </View>
      )}
    </View>
  );
}

function BannerCard({current,i,width,reduce,offset,select}:{
  current:Promotion; i:number; width:number; reduce:boolean; offset:SharedValue<number>; select:()=>void
}) {
  const [broken,setBroken]=useState('');
  const photo=useAnimatedStyle(()=>{
    if(reduce)return {transform:[{translateX:0},{scale:1}]};
    const progress=Math.max(-1,Math.min(1,offset.value/width-i));
    return {transform:[{translateX:progress*width*.12},{scale:interpolate(Math.abs(progress),[0,1],[1,1.25])}]};
  });
  const fade=useAnimatedStyle(()=>({
    opacity:reduce?1:interpolate(Math.min(1,Math.abs(offset.value/width-i)),[0,1],[1,.64]),
  }));
  const wide = width >= 900;
  return <Animated.View style={[{width,overflow:'hidden',minHeight:wide ? 324 : 190},fade,
    Platform.OS==='web'?{scrollSnapAlign:'start'} as any:undefined]}>
      <Animated.Image source={current.photo && current.photo !== broken ? { uri: current.photo } : require('../../assets/editorial/island-cove.png')}
        onError={() => setBroken(current.photo || '')} style={[styles.image,photo]} resizeMode="cover" />
      <View style={[styles.shade, !!current.benefit && !current.photo && {backgroundColor: 'rgba(0, 58, 62, 0.48)'}]} />
      <Pressable accessibilityRole="button" onPress={select} {...motion('banner')} style={[styles.body, wide && {paddingHorizontal:52, paddingVertical:32, gap:12}]}>
        <View style={styles.brandRow}>
          {!!current.logo && <Image source={{uri:current.logo}} style={styles.logo}/>}
          <Text style={[styles.brand, wide && {fontSize:16}]} numberOfLines={1}>{current.brand}</Text>
        </View>
        <Text style={[styles.headline, current.title.length > 26 && styles.longTitle, wide && styles.hero]} numberOfLines={3}>{current.title}</Text>
        {!!current.city && <Text style={styles.city}>{current.city}</Text>}
        <View {...motion('cta')} style={[styles.cta, wide && {paddingHorizontal:20, paddingVertical:13, borderRadius:25, marginTop:12}]}>
          <Text style={[styles.ctaText, wide && {fontSize:15}]}>{current.action}</Text>
          <Ionicons name="arrow-forward" size={15} color="#064439" />
        </View>
      </Pressable>
  </Animated.View>;
}

const styles = StyleSheet.create({
  banner: { minHeight: 170, marginHorizontal: 16, marginTop: 16, borderRadius: 23, overflow: 'hidden', backgroundColor: '#054937' },
  image: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  shade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,34,36,0.46)',
    ...Platform.select({ web: { backgroundColor: 'transparent', backgroundImage: 'linear-gradient(90deg,rgba(2,37,39,.90),rgba(3,40,40,.52) 46%,rgba(0,0,0,.03) 84%)' } as any }) },
  body: { paddingHorizontal: 18, paddingVertical: 15, flexGrow: 1, justifyContent: 'center', alignItems: 'flex-start', gap: 6 },
  brandRow: { flexDirection:"row", alignItems:"center", gap:8, maxWidth:"96%" },
  logo: {width:34,height:34,borderRadius:10,backgroundColor:"white"},
  brand: { flexShrink:1, ...TYPO.bodyBold, color: '#EBFFED', maxWidth: '100%', fontSize: 13 },
  hero: { fontSize: 46, lineHeight: 50, letterSpacing: -1.6, maxWidth: '56%' },
  headline: { ...TYPO.h1, fontSize: 25, lineHeight: 28, letterSpacing: -0.8, color: 'white', maxWidth: '75%' },
  longTitle: { maxWidth: '96%', fontSize: 22, lineHeight: 25 },
  city: { ...TYPO.caption, color: 'white' },
  cta: { marginTop: 4, backgroundColor: 'white', flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 20, paddingVertical: 9, paddingHorizontal: 11, maxWidth: '54%' },
  ctaText: { ...TYPO.caption, color: '#064439', fontWeight: '700', flexShrink: 1 },
  controls: { position: 'absolute', right: 9, bottom: 10, flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(2,26,33,0.73)', borderRadius: 24 },
  count: { ...TYPO.caption, color: 'white' },
  arrow: { borderRadius:22, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
