import { motion } from './WebMotion';
import { TABS, PrototypeTab } from '../constants/prototypeTheme';
import React from 'react';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ISLAND, TYPO } from '../constants/uiTokens';

interface Props {
  navigation?: { current: PrototypeTab; select: (key: PrototypeTab) => void; card: () => void };
  name?: string;
  onHome: () => void;
  onInbox?:()=>void;
  onProfile?:()=>void;
  onAccount: () => void;
  onSearch?: () => void;
}

export function Header({ navigation, onInbox, onProfile, name, onHome, onAccount, onSearch }: Props) {
  const {width}=useWindowDimensions();
  const compact=width<380;
  return (
    <View style={styles.header}>
      <View style={[styles.row, compact && {paddingHorizontal:8,gap:3}, navigation && { minHeight: 76 }]}>
        <Pressable accessibilityLabel="Island Living Channel home" accessibilityRole="button" onPress={onHome}>
          <Image accessible={false} source={require('../../assets/brand/ilc-light.png')} style={[styles.logo, compact && {width:Math.max(68,width-238)}]} resizeMode="contain" />
        </Pressable>
        {navigation && <View style={styles.nav}>
          {TABS.map(([key,label]) => {
            const active = navigation.current === key;
            return <Pressable key={key} {...motion('control')} accessibilityRole="tab" accessibilityState={{selected:active}}
              style={styles.item} onPress={() => navigation.select(key)}>
              <Text style={[TYPO.bodyBold, {color:active ? ISLAND.green : '#465768'}]}>{label}</Text>
              {active && <View style={styles.line} />}
            </Pressable>;
          })}
        </View>}
        <View style={[styles.actions, compact && {gap:0}]}>
        {navigation && <Pressable {...motion('control')} accessibilityRole="button" accessibilityLabel="Digital card" onPress={navigation.card} style={styles.item}>
          <Ionicons name="qr-code-outline" size={18} color={ISLAND.green} />
          <Text style={[TYPO.bodyBold,{color:ISLAND.green}]}>Digital card</Text>
        </Pressable>}
        {onSearch && <Pressable accessibilityRole="button" accessibilityLabel="Search videos" {...motion('control')} onPress={onSearch} style={styles.search}>
          <Ionicons name="search-outline" size={23} color={ISLAND.ink} />
        </Pressable>}
        {onInbox && <Pressable accessibilityRole="button" accessibilityLabel="Open announcements" {...motion('control')} onPress={onInbox} style={styles.search}>
          <Ionicons name="notifications-outline" size={23} color={ISLAND.ink}/>
        </Pressable>}
        {!name && onProfile && <Pressable {...motion('control')} accessibilityRole="button" accessibilityLabel="Open profile" onPress={onProfile} style={styles.search}>
          <Ionicons name="person-circle-outline" color={ISLAND.green} size={26}/>
        </Pressable>}
        <Pressable accessibilityRole="button" {...motion('pill')} accessibilityLabel={name?'Open profile':'Sign in'} onPress={onAccount} style={[styles.account, compact && {paddingHorizontal:9}]}>
          {!!name && <Ionicons name="person-outline" color="white" size={17} />}
          <Text style={styles.name} numberOfLines={1}>{name || 'Sign in'}</Text>
        </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: 'white', borderBottomWidth: 1, borderColor: '#E7EEEF' },
  nav: { flexDirection:'row', gap:4 },
  item: { minHeight:44, paddingHorizontal:12, borderRadius:12, flexDirection:'row', alignItems:'center', gap:7 },
  line: { position:'absolute', bottom:0, left:12, right:12, height:3, backgroundColor:ISLAND.green, borderRadius:2 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  search: { borderRadius:22, width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  row: { alignSelf:"center", width:"100%", maxWidth:1264, minHeight:64, paddingHorizontal:16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  logo: { flexShrink:1, width: 115, height: 46 },
  account: { maxWidth:170, backgroundColor:ISLAND.green, borderRadius:24, paddingHorizontal:14, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', minHeight: 44, flexShrink: 1, gap: 6 },
  name: { ...TYPO.bodyBold, fontSize:14, color: 'white', flexShrink: 1 },

});
