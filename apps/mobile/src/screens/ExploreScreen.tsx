import { GiftSheet } from './ProfileScreen';
import { AuthResponse } from '../services/auth';
import { LocalGuide } from '../components/LocalGuide';
import { motion, useDesktop } from '../components/WebMotion';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, AppState, BackHandler, Platform, Pressable, RefreshControl,
  ScrollView, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LocationHierarchyResponse, Video, VideoCategory } from '@ilc/shared';
import { ThemeMode } from '../constants/prototypeTheme';
import { BusinessSpotlight } from '../components/BusinessSpotlight';
import { Header } from '../components/Header';
import { CHANNEL, SHADOWS, TYPO, ISLAND } from '../constants/uiTokens';
import { vodService } from '../services/vod';
import { analyticsService } from '../services/analytics';
import { ChannelVideo, VideoDetail } from '../components/ChannelVideo';
import { Collection, VideoCollection } from '../components/VideoCollection';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];
const topics: Record<string, [string, IconName, string, string]> = {
  Travel: ['Travel', 'island', '#008785', '#FFB32C'],
  Food: ['Food', 'silverware-fork-knife', '#EF5D32', '#FFD2A0'],
  Lifestyle: ['Lifestyle', 'flower', '#009679', '#9FE8D7'],
  'Culture & Heritage': ['Culture', 'bank', '#245FC4', '#BADBFF'],
  Events: ['Events', 'party-popper', '#E57916', '#FFDC70'],
  'Local Experiences': ['Local', 'camera', '#167CC3', '#A3E6FA'],
  'Islands & Beaches': ['Islands', 'beach', '#008785', '#FFBA36'],
  'Adventure & Diving': ['Diving', 'diving-helmet', '#167CC3', '#A3E6FA'],
  'Culture & Festivals': ['Festivals', 'drama-masks', '#7050BA', '#DFD0FF'],
  'Food & Dining': ['Dining', 'food-fork-drink', '#EF5D32', '#FFD2A0'],
  'Resorts & Stays': ['Stays', 'bed', '#008785', '#FFBA36'],
  'Wellness & Nature': ['Nature', 'pine-tree', '#008785', '#FFBA36'],
};

interface ExploreScreenProps {
  search: boolean;
  onSearchHandled: () => void;
  theme: ThemeMode;
  reset: number;
  name?: string;
  onInbox:()=>void;
  onProfile:()=>void;
  onAccount: () => void;
  onOpenPartners: (query?: string) => void;
  onOpenMembership: () => void;
  member: AuthResponse | null;
  onApply:()=>void;
  onOpenBookings: () => void;
}

export function ExploreScreen({
  member, onInbox, onProfile, onApply, search, onSearchHandled, theme, reset, name, onAccount, onOpenPartners, onOpenMembership, onOpenBookings,
}: ExploreScreenProps) {
  const color = CHANNEL[theme];
  const { width: viewport, fontScale } = useWindowDimensions();
  const [expanded, setExpanded] = useState(false);
  const [measured, setMeasured] = useState(0);
  const desktop = useDesktop();
  const width = measured || Math.min(1264, viewport);
  const across = width >= 1140 ? 4 : 3;
  const preview = Math.floor((width - 32 - 20 * (across - 1)) / across);
  const columns = fontScale > 1.45 || width < 310 ? 2 : width >= 940 ? 8 : 4;
  const tile = Math.floor((width - 32 - (columns - 1) * 10) / columns);
  const card = Math.min(390, Math.round(width * 0.78));
  const home = useRef<ScrollView>(null);
  const [videos, setVideos] = useState<Video[]>([]);
  const [categories, setCategories] = useState<VideoCategory[]>([]);
  const [locations, setLocations] = useState<LocationHierarchyResponse>();
  const [loading, setLoading] = useState(true);
  const [collection, setCollection] = useState<Collection | null>(null);
  const [player, setPlayer] = useState<Video | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState(false);
  const previousReset = useRef(reset);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    Promise.all([vodService.fetchVideos(), vodService.fetchLocations()]).then(([data, places]) => {
      if (!active) return;
      setLocations(places);
      const published = data.videos.filter(video => video.status === 'published');
      setVideos(published);
      setCategories(data.categories.filter(c => c.is_visible !== false && published.some(v => v.categories.includes(c.name))));
      setPlayer(current => current ? published.find(v => v.id === current.id) || null : null);
    }).catch(() => {
      if (!active) return;
      setVideos([]); setCategories([]); setLocations(undefined);
      setPlayer(null); setCollection(null); setError(true);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refresh, reset]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') setRefresh(n => n + 1);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (previousReset.current === reset) return;
    previousReset.current = reset;
    setExpanded(false);
    setPlayer(null);
    setCollection(null);
    home.current?.scrollTo({ y: 0, animated: true });
  }, [reset]);

  useEffect(() => {
    if (!search) return;
    setPlayer(null);
    setCollection({ kind: 'search' });
    onSearchHandled();
  }, [search, onSearchHandled]);

  const back = useCallback(() => {
    if (player) setPlayer(null);
    else if (collection) {
      setCollection(null);
    } else return false;
    return true;
  }, [player, collection]);

  useEffect(() => {
    if (!player && !collection) return;
    if (Platform.OS === 'web') {
      const close = (event: KeyboardEvent) => { if (event.key === 'Escape') back(); };
      window.addEventListener('keydown', close);
      return () => window.removeEventListener('keydown', close);
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', back);
    return () => subscription.remove();
  }, [back, player, collection]);

  const play = useCallback((video: Video) => {
    setPlayer(video);
    void analyticsService.trackEvent('video_viewed', {
      video_id: video.id, video_title: video.title, category: video.categories?.[0] || 'Explore',
    });
  }, []);

  const featured = videos.filter(v => v.is_featured);
  const tiles = categories.map(c => ({
    key: c.id,
    art: [(tile < 116 && (!c.app_label || c.app_label === c.name) && topics[c.name]?.[0]) || c.app_label || c.name, topics[c.name]?.[1] || 'movie-open', topics[c.name]?.[2] || '#008785', topics[c.name]?.[3] || '#A3E6FA'] as [string, IconName, string, string],
    target: { kind: 'topic', name: c.name } as Collection,
  }));
  if (featured.length) tiles.push({ key: 'featured', art: ['Featured', 'star', '#176BC1', '#A6DAFF'], target: { kind: 'featured' } });
  if (videos.length) tiles.push({ key: 'all', art: ['All videos', 'movie-play', '#00846A', '#8DE2D3'], target: { kind: 'all' } });

  const compactGrid = tiles.length > 8;
  const visibleTiles = compactGrid && !expanded ? [...tiles.slice(0,6), tiles[tiles.length - 1]] : tiles;

  return (
    <View style={[styles.screen, styles.frame]} onLayout={event => setMeasured(event.nativeEvent.layout.width)}>
      <ScrollView ref={home} showsVerticalScrollIndicator={false}
        style={collection || player ? styles.hidden : styles.screen}
        contentContainerStyle={desktop ? { paddingBottom: 64 } : styles.content}
        refreshControl={<RefreshControl refreshing={loading && refresh > 0} onRefresh={() => setRefresh(n => n + 1)} />}>
        {!desktop && <Header onInbox={onInbox} onProfile={onProfile} name={name} onHome={() => home.current?.scrollTo({ y: 0 })} onAccount={onAccount}
          onSearch={() => setCollection({ kind: 'search' })} />}
        <BusinessSpotlight pick={featured[0] || videos[0]} onPlay={play} refresh={refresh + reset} visible={!collection && !player}
          openHotels={onOpenBookings} openMerchants={onOpenPartners} />

        <GiftSheet key={member?.user.id || 'guest'} home member={member} refresh={refresh+reset} onLogin={onAccount}/>

        {loading && !videos.length ? (
          <ActivityIndicator style={styles.loading} size="large" color={color.link} />
        ) : !videos.length ? (
          <View style={styles.loading}>
            <Text style={[TYPO.h3, { color: color.ink }]}>{error ? 'Couldn’t load the channel. Please try again.' : 'No videos available yet'}</Text>
            <Pressable accessibilityRole="button" onPress={() => setRefresh(n => n + 1)} style={styles.link}>
              <Text style={[TYPO.bodyBold, { color: color.link }]}>Refresh</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={[styles.section, desktop && { marginTop: 22, marginBottom: 10 }]}>
              <Text accessibilityRole="header" style={[styles.heading, { color: color.ink }]}>Categories</Text>
              <Pressable accessibilityRole="button" onPress={() => setCollection({ kind: 'location' })} style={styles.link}>
                <Text style={[TYPO.bodyBold, { color: ISLAND.green }]}>By location</Text>
                <Ionicons name="chevron-forward" size={16} color={ISLAND.green} />
              </Pressable>
            </View>
            <View style={styles.grid}>
              {visibleTiles.map(({ key, art: [label, icon, tint, accent], target }) => (
                <View key={key} style={{width: (100 / columns + '%') as `${number}%`,paddingHorizontal:5}}>
                <Pressable {...motion('tile')} accessibilityRole="button" accessibilityLabel={target.kind === 'topic' ? target.name : label}
                  onPress={() => setCollection(target)} style={({ pressed }) => [
                    styles.tile, { width: '100%', flexGrow:1, minHeight: Math.max(74, Math.min(92, tile)), backgroundColor: color.surface },
                    pressed && styles.pressed,
                  ]}>
                  <View {...motion("icon")} style={styles.symbol}>
                    <View style={[styles.sun, { backgroundColor: accent }]} />
                    <MaterialCommunityIcons name={icon} size={tile < 76 ? 32 : 37} color={tint} />
                  </View>
                  <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.84}
                    style={[styles.tileLabel, { color: color.ink, fontSize: tile < 78 ? 12 : 13.5 }]}>{label}</Text>
                </Pressable></View>
              ))}
              {compactGrid && <View style={{width:(100 / columns + '%') as `${number}%`,paddingHorizontal:5}}><Pressable {...motion("tile")} accessibilityRole="button" accessibilityLabel={expanded ? 'Fewer categories' : 'More categories'}
                accessibilityState={{ expanded }} onPress={() => setExpanded(value => !value)}
                style={[styles.tile, { width:'100%',flexGrow:1,minHeight: Math.max(74, Math.min(92,tile)), backgroundColor: color.surface }]}>
                <View {...motion("icon")} style={styles.symbol}><Ionicons name={expanded ? 'chevron-up-circle' : 'ellipsis-horizontal-circle'} size={32} color={ISLAND.blue} /></View>
                <Text style={[styles.tileLabel, {color: color.ink, fontSize: tile < 78 ? 12 : 13.5}]}>{expanded ? 'Less' : 'More'}</Text>
              </Pressable></View>}
            </View>
            <View style={[styles.section, desktop && { marginTop: 22, marginBottom: 10 }]}>
              <Text accessibilityRole="header" style={[styles.heading, { color: color.ink }]}>Latest videos</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="See all videos" onPress={() => setCollection({ kind: 'all' })} style={styles.link}>
                <Text style={[TYPO.bodyBold, { color: color.link }]}>See all</Text>
                <Ionicons name="chevron-forward" size={16} color={color.link} />
              </Pressable>
            </View>
            {desktop ? (
              <View style={styles.previews}>
                {videos.slice(0, across * 2).map(video => (
                  <View key={video.id} style={{ width: preview }}>
                    <ChannelVideo video={video} theme={theme} onPlay={play} />
                  </View>
                ))}
              </View>
            ) : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}
              snapToInterval={card + 14} decelerationRate="fast">
              {videos.slice(0, 6).map(video => (
                <View key={video.id} style={{ width: card }}>
                  <ChannelVideo video={video} theme={theme} onPlay={play} />
                </View>
              ))}
            </ScrollView>}
            <LocalGuide open={onOpenPartners} apply={onApply} hotels={onOpenBookings} refresh={refresh+reset}/>
            {!desktop && videos.length > 6 && (
              <>
                <View style={[styles.section, desktop && { marginTop: 22, marginBottom: 10 }]}>
                  <Text accessibilityRole="header" style={[styles.heading, { color: color.ink }]}>More to watch</Text>
                </View>
                <View style={styles.rows}>
                  {videos.slice(6, 10).map(video => (
                    <ChannelVideo key={video.id} compact video={video} theme={theme} onPlay={play} />
                  ))}
                </View>
              </>
            )}
          </>
        )}
        {!videos.length && <LocalGuide open={onOpenPartners} apply={onApply} hotels={onOpenBookings} refresh={refresh+reset}/>}
        <View style={[styles.section, desktop && { marginTop: 22, marginBottom: 10 }]}>
          <Text accessibilityRole="header" style={[styles.heading, { color: color.ink }]}>Beyond the screen</Text>
        </View>
        <View style={[styles.services, desktop && {flexDirection:"row"}, { backgroundColor: color.surface }]}>
          {([
            ['gift-outline', 'Member rewards', onOpenMembership],
            ['bed-outline', 'Find a stay', onOpenBookings],
            ['storefront-outline', 'Local merchants', () => onOpenPartners()],
          ] as const).map(([icon, label, open]) => (
            <Pressable key={label} accessibilityRole="button" onPress={open} {...motion('control')} style={[styles.service, desktop && {flex:1,borderRadius:16}]}>
              <Ionicons name={icon} size={21} color={color.link} />
              <Text style={[TYPO.h3, { flex: 1, color: color.ink }]}>{label}</Text>
              <Ionicons name="chevron-forward" size={17} color={color.muted} />
            </Pressable>
          ))}
        </View>
      </ScrollView>
      {collection && (
        <View style={player ? styles.hidden : StyleSheet.absoluteFill}>
          <VideoCollection collection={collection} videos={videos} categories={categories} locations={locations}
            theme={theme} onPlay={play} onBack={back} loading={loading} />
        </View>
      )}
      {player && <VideoDetail rewards={onOpenMembership} stays={onOpenBookings} key={player.id} video={player} videos={videos} theme={theme} onClose={back} onPlay={play} />}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width:'100%', maxWidth:1264, alignSelf:'center' },
  previews: { flexDirection:'row', flexWrap:'wrap', paddingHorizontal:16, gap:20 },
  screen: { flex: 1 },
  hidden: { display: 'none' },
  content: { paddingBottom: 124 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start', rowGap: 10, paddingHorizontal: 11 },
  tile: { alignItems: 'center', justifyContent: 'center', borderRadius: 21, borderCurve: 'continuous',
    gap: 5, paddingVertical: 10, ...SHADOWS.card },
  symbol: { width: 42, height: 38, alignItems: 'center', justifyContent: 'center' },
  sun: { width: 17, height: 17, position: 'absolute', top: 1, right: 2, borderRadius: 9 },
  tileLabel: { ...TYPO.bodyBold, lineHeight: 17, textAlign: 'center', letterSpacing: -0.35 },
  pressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
  section: { marginTop: 10, marginBottom: 6, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center',
    minHeight: 44, justifyContent: 'space-between' },
  heading: { ...TYPO.h2, fontSize: 22, lineHeight: 28, letterSpacing: -0.85 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44 },
  rail: { gap: 14, paddingHorizontal: 18 },
  rows: { gap: 18, marginHorizontal: 18 },
  loading: { alignItems: 'center', marginVertical: 44 },
  services: { borderRadius: 20, marginHorizontal: 18, paddingVertical: 5 },
  service: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 54 },
});
