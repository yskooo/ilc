import { useDesktop } from './WebMotion';
import React, { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Video, VideoCategory, LocationHierarchyResponse } from '@ilc/shared';
import { CHANNEL, ISLAND, TYPO } from '../constants/uiTokens';
import { ThemeMode } from '../constants/prototypeTheme';
import { ChannelVideo } from './ChannelVideo';

export type Collection = { kind: 'topic'; name: string } | { kind: 'all' | 'featured' | 'search' | 'location' };

interface Props {
  collection: Collection;
  videos: Video[];
  categories: VideoCategory[];
  locations?: LocationHierarchyResponse;
  theme: ThemeMode;
  onPlay: (video: Video) => void;
  onBack: () => void;
  loading: boolean;
}

export function VideoCollection({ collection, videos, categories, locations, theme, onPlay, onBack, loading }: Props) {
  const [query, setQuery] = useState('');
  const [showPlaces, setShowPlaces] = useState(collection.kind === 'location');
  const [region, setRegion] = useState('');
  const [province, setProvince] = useState('');
  const [city, setCity] = useState('');
  const [topic, setTopic] = useState('');
  const desktop = useDesktop();
  const color = CHANNEL[theme];
  const heading = collection.kind === 'topic' ? collection.name : collection.kind === 'featured'
    ? 'Featured' : collection.kind === 'search' ? 'Search' : collection.kind === 'location' ? 'Places' : 'All videos';
  const search = query.trim().toLowerCase();
  const category = collection.kind === 'topic' ? collection.name : topic;
  const matches = videos.filter(v =>
    (!category || v.categories?.includes(category)) &&
    (collection.kind !== 'featured' || v.is_featured) &&
    (!region || v.region_id === region) && (!province || v.province_id === province) && (!city || v.city_id === city) &&
    (!search || [v.title, v.description, v.city_name, v.province_name, ...v.categories, ...(v.tags || [])]
      .some(value => value?.toLowerCase().includes(search)))
  );
  const reset = () => {
    setQuery('');
    setRegion('');
    setProvince('');
    setCity('');
    setTopic('');
  };
  const chipRow = (label: string, options: { id: string; name: string }[], selected: string, select: (id: string) => void) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.chips} style={styles.chipStrip}>
      {[{ id: '', name: label }, ...options].map(({ id, name }) => (
        <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: selected === id }}
          onPress={() => select(id)} style={[styles.chip, { backgroundColor: selected === id ? ISLAND.green : ISLAND.mint }]}>
          <Text style={[TYPO.bodyMedium, { color: selected === id ? 'white' : ISLAND.green }]}>{name}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
  return (
    <View style={[styles.screen, { backgroundColor: color.background }]}>
      <View style={styles.nav}>
        <Pressable accessibilityRole="button" onPress={onBack} style={styles.back} accessibilityLabel="Back to Explore">
          <Ionicons name="chevron-back" color={color.link} size={25} />
          <Text style={[TYPO.h3, { color: color.link }]}>Explore</Text>
        </Pressable>
        <Text style={[TYPO.bodyMedium, { color: color.muted }]}>
          {loading ? 'Loading…' : `${matches.length} video${matches.length === 1 ? '' : 's'}`}
        </Text>
      </View>
      <FlatList
        key={desktop ? 'grid' : 'list'}
        numColumns={desktop ? 3 : 1}
        columnWrapperStyle={desktop ? {justifyContent:'flex-start',gap:18} : undefined}
        data={matches}
        keyExtractor={v => v.id}
        initialNumToRender={5}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.list, desktop && {maxWidth:1264,paddingBottom:60}]}
        ListHeaderComponent={
          <View style={styles.head}>
            <Text accessibilityRole="header" style={[TYPO.h1, styles.heading, { color: color.ink }]}>{heading}</Text>
            <View style={styles.controls}>
              <View style={[styles.search, { backgroundColor: color.field }]}>
                <Ionicons name="search" color={color.muted} size={20} />
                <TextInput value={query} onChangeText={setQuery} autoFocus={collection.kind === 'search'}
                  accessibilityLabel="Search videos" placeholder="Search videos and places" placeholderTextColor={color.muted}
                  returnKeyType="search" style={[styles.input, { color: color.ink }]} />
                {!!query && (
                  <Pressable accessibilityLabel="Clear search" accessibilityRole="button" hitSlop={10} onPress={() => setQuery('')}>
                    <Ionicons name="close-circle" size={19} color={color.muted} />
                  </Pressable>
                )}
              </View>
              <Pressable accessibilityLabel="Filter by location" accessibilityRole="button"
                accessibilityState={{ expanded: showPlaces }} onPress={() => setShowPlaces(!showPlaces)}
                style={[styles.filter, { backgroundColor: showPlaces || region ? ISLAND.green : ISLAND.mint }]}>
                <Ionicons name="options-outline" color={showPlaces || region ? 'white' : ISLAND.green} size={22} />
              </Pressable>
            </View>
            {(collection.kind === 'all' || collection.kind === 'search') && categories.length > 0 &&
              chipRow('All', categories.map(c => ({ id: c.name, name: c.name })), topic, setTopic)}
            {showPlaces && locations && (
              <>
                {chipRow('All regions', locations.regions.filter(r=>videos.some(v=>v.region_id===r.id)), region, id => { setRegion(id); setProvince(''); setCity(''); })}
                {!!region && chipRow('All provinces', locations.provinces.filter(p => p.region_id === region && videos.some(v=>v.province_id===p.id)), province,
                  id => { setProvince(id); setCity(''); })}
                {!!province && chipRow('All cities', locations.cities.filter(c => c.province_id === province && videos.some(v=>v.city_id===c.id)), city, setCity)}
              </>
            )}
            {!!region && !showPlaces && (
              <Pressable onPress={() => { setRegion(''); setProvince(''); setCity(''); }} accessibilityRole="button">
                <Text style={[TYPO.bodyBold, { color: color.link }]}>
                  {locations?.cities.find(c => c.id === city)?.name || locations?.provinces.find(p => p.id === province)?.name ||
                    locations?.regions.find(r => r.id === region)?.name}  ×
                </Text>
              </Pressable>
            )}
          </View>
        }
        renderItem={({ item }) => <View style={desktop && {width:"32%"}}><ChannelVideo video={item} onPlay={onPlay} theme={theme} /></View>}
        ListEmptyComponent={!loading ? (
          <View style={styles.empty}>
            <Ionicons name="film-outline" color={color.muted} size={36} />
            <Text style={[TYPO.h3, { color: color.ink }]}>No videos found</Text>
            <Pressable accessibilityRole="button" onPress={query || region || topic ? reset : onBack} style={styles.back}>
              <Text style={[TYPO.bodyBold, { color: color.link }]}>{query || region || topic ? 'Clear filters' : 'Back to Explore'}</Text>
            </Pressable>
          </View>
        ) : null}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { ...StyleSheet.absoluteFillObject },
  nav: { paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 54 },
  back: { flexDirection: 'row', alignItems: 'center', minHeight: 44, marginLeft: -6 },
  list: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 18, paddingBottom: 124, gap: 22 },
  head: { gap: 12 },
  heading: { fontSize: 32, lineHeight: 39, letterSpacing: -1.1 },
  controls: { flexDirection: 'row', gap: 8 },
  filter: { width: 46, height: 46, borderRadius: 15, justifyContent: 'center', alignItems: 'center' },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8, borderRadius: 15 },
  input: { ...TYPO.body, fontSize: 16, flex: 1, height: 46, padding: 0 },
  chipStrip: { marginHorizontal: -18, flexGrow: 0 },
  chips: { paddingHorizontal: 18, gap: 7 },
  chip: { justifyContent: 'center', paddingHorizontal: 15, minHeight: 40, borderRadius: 22 },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 38 },
});
