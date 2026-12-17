import { motion, useDesktop } from './WebMotion';
import React, { memo, useState } from 'react';
import { Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { extractYouTubeVideoId, Video } from '@ilc/shared';
import { CHANNEL, RADII, TYPO } from '../constants/uiTokens';
import { ThemeMode } from '../constants/prototypeTheme';
import { YouTubeEmbed } from './YouTubeEmbed';

export function displayTitle(title: string) {
  const clean = title.split('#')[0].trim() || title;
  // The original upload titles frequently use all caps and trailing hashtags.
  if (/[a-z]{2,}/.test(clean.replace(/\d+(st|nd|rd|th)\b/g, ''))) return clean;
  return clean.toLowerCase().replace(/\b[a-z]/g, (letter, index) => {
    if (index && /^(of|in|and|the|sa|de)\b/.test(clean.slice(index).toLowerCase())) return letter;
    return letter.toUpperCase();
  });
}

function youtubeId(video: Video) {
  return video.youtube_video_id || extractYouTubeVideoId(video.youtube_url || video.media_path);
}

function Artwork({ video }: { video: Video }) {
  const id = youtubeId(video);
  const [failed, setFailed] = useState(0);
  const sources = [video.thumbnail_path, id && `https://i.ytimg.com/vi/${id}/hqdefault.jpg`].filter(Boolean);
  const uri = sources[failed];
  // Seeded YouTube records carry placeholder lengths. The embedded player shows the actual runtime.
  const seconds = id ? null : video.duration_seconds;
  return (
    <View style={styles.art}>
      {uri ? (
        <Image {...motion('photo')} source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover"
          onError={() => setFailed(n => n + 1)} />
      ) : <Ionicons name="film-outline" color="#89BEE0" size={32} />}
      <View style={styles.play}>
        <Ionicons name="play" size={14} color="white" />
      </View>
      {seconds != null && seconds > 0 && (
        <Text style={styles.duration}>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</Text>
      )}
    </View>
  );
}

interface CardProps {
  video: Video;
  theme: ThemeMode;
  compact?: boolean;
  onPlay: (video: Video) => void;
}

export const ChannelVideo = memo(function ChannelVideo({ video, theme, compact, onPlay }: CardProps) {
  const color = CHANNEL[theme];
  const title = displayTitle(video.title);
  return (
    <Pressable {...motion('video')} accessibilityRole="button" accessibilityLabel={`Watch ${title}`} onPress={() => onPlay(video)}
      style={({ pressed }) => [compact && styles.row, pressed && styles.pressed]}>
      <View style={compact && styles.smallArt}>
        <Artwork video={video} />
      </View>
      <View style={compact ? styles.rowText : styles.caption}>
        <Text {...motion('title')} style={[TYPO.h3, styles.title, { color: color.ink }]} numberOfLines={2}>{title}</Text>
        <Text style={[TYPO.footnote, { color: color.muted }]} numberOfLines={1}>
          {video.categories?.join('  ·  ') || 'Island Living Channel'}
        </Text>
      </View>
    </Pressable>
  );
});

interface DetailProps extends CardProps {
  rewards:()=>void;
  stays:()=>void;
  videos: Video[];
  onClose: () => void;
}

export function VideoDetail({ video, videos, theme, onClose, onPlay, rewards, stays }: DetailProps) {
  const [expanded, setExpanded] = useState(false);
  const tags = Array.from(new Set([...(video.title.match(/#[\w]+/g) || []), ...(video.tags || [])]
    .map(t => t.replace(/[^a-z0-9_ñ]/gi, '').toLowerCase())
    .filter(t => t && !['islandlivingchannel','ilc','youtube'].includes(t)))).slice(0,4);
  const color = CHANNEL[theme];
  const id = youtubeId(video);
  const url = id ? `https://www.youtube.com/watch?v=${id}` : video.media_path;
  const [failed, setFailed] = useState(false);
  const open = () => Linking.openURL(url).catch(() => setFailed(true));
  const title = displayTitle(video.title);
  const desktop = useDesktop();
  const related = videos.filter(item => item.id !== video.id &&
    item.categories?.some(category => video.categories?.includes(category))).slice(0, 4);
  return (
    <View style={[styles.screen, { backgroundColor: color.background }]}>
      <View style={styles.bar}>
        <Text style={[TYPO.h3, { color: color.ink }]}>Now playing</Text>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close video"
          style={[styles.close, { backgroundColor: color.field }]}>
          <Ionicons name="close" size={23} color={color.ink} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={[styles.detail, desktop && {flexDirection:'row',gap:28}]}>
        <View style={[{gap:14}, desktop && {flex:1}]}>
        {Platform.OS === 'web' && id ? (
          <YouTubeEmbed embedUrl={`https://www.youtube.com/embed/${id}`} title={title} autoPlay />
        ) : Platform.OS === 'web' && /\.mp4($|\?)/i.test(url) ? (
          React.createElement('video', { src: url, controls: true, playsInline: true, autoPlay: true,
            style: { width: '100%', aspectRatio: '16 / 9', borderRadius: 18, backgroundColor: '#000' } })
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel="Play video" disabled={!url} onPress={open}>
            <Artwork video={video} />
          </Pressable>
        )}
        <Text style={[TYPO.bodyBold, { color: color.link }]}>{video.categories?.join('  ·  ')}</Text>
        <Text accessibilityRole="header" style={[TYPO.h1, { color: color.ink }]}>{title}</Text>
        {!!video.description && !video.description.startsWith('Official Island Living Channel feature:') && (
          <View>
            <Text numberOfLines={expanded ? undefined : 3} style={[TYPO.subhead, { color: color.muted }]}>{video.description}</Text>
            {(video.description.length > 95 || video.description.split('\n').length > 3) && <Pressable accessibilityRole="button" onPress={()=>setExpanded(!expanded)} hitSlop={8}>
              <Text style={{color:color.muted,fontWeight:'700',paddingVertical:6}}>{expanded ? 'Less' : 'More'}</Text>
            </Pressable>}
          </View>
        )}
        {tags.length > 0 && <Text style={[TYPO.subhead,{color:theme==='dark'?'#7adbc4':'#007567'}]}>{tags.map(t=>'#'+t).join('   ')}</Text>}
        {!!url && (
          <Pressable accessibilityRole="link" onPress={open} style={[styles.external, { backgroundColor: color.field }]}>
            <Ionicons name={id ? 'logo-youtube' : 'open-outline'} size={21} color={id ? '#ED2436' : color.link} />
            <Text style={[TYPO.bodyBold, { color: color.ink }]}>{id ? 'Open on YouTube' : 'Open video'}</Text>
          </Pressable>
        )}
        {(failed || !url) && <Text style={[TYPO.body, { color: color.muted }]}>This video is unavailable.</Text>}
        <View style={{flexDirection:'row',gap:10,flexWrap:'wrap',marginVertical:8}}>
          {([['bed-outline','Find stays',stays],['gift-outline','Rewards',rewards]] as const).map(([icon,title,action])=>
            <Pressable key={title} accessibilityRole="button" onPress={action}
              style={({pressed})=>({flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,backgroundColor:pressed?'#bfeadb':'#e1f6ef',minHeight:46,borderRadius:16,flexGrow:1,paddingHorizontal:12})}>
              <Ionicons name={icon} size={18} color="#00634f"/><Text style={{color:'#00634f',fontWeight:'600'}}>{title}</Text>
            </Pressable>)}
        </View>
        </View>
        {related.length > 0 && (
          <View style={[{gap:14}, desktop && {width:'32%'}]}>
          <Text accessibilityRole="header" style={[TYPO.h2, { marginTop: 10, color: color.ink }]}>Related videos</Text>
        {related.map(item => (
          <ChannelVideo key={item.id} video={item} compact theme={theme} onPlay={onPlay} />
        ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#164866', borderRadius: RADII.lg,
    overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.76, transform: [{ scale: 0.985 }] },
  play: { position: 'absolute', left: 9, bottom: 9, width: 28, height: 28, borderRadius: 14,
    backgroundColor: 'rgba(4,22,44,0.68)', justifyContent: 'center', alignItems: 'center', paddingLeft: 2 },
  duration: { ...TYPO.caption, fontSize: 11, fontVariant: ['tabular-nums'], position: 'absolute', right: 9,
    bottom: 9, borderRadius: 6, overflow: 'hidden', paddingHorizontal: 6, paddingVertical: 2,
    color: '#FFFFFF', backgroundColor: 'rgba(4,16,32,0.78)' },
  caption: { paddingTop: 10, gap: 3 },
  title: { fontWeight: '700', letterSpacing: -0.45 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  smallArt: { width: '39%' },
  rowText: { flex: 1, gap: 5 },
  screen: { ...StyleSheet.absoluteFillObject, zIndex: 2 },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 18, height: 66 },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  detail: { padding: 18, paddingTop: 4, paddingBottom: 120, gap: 14 },
  external: { flexDirection: 'row', gap: 8, justifyContent: 'center', alignItems: 'center', borderRadius: 16, padding: 14 },
});
