import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ISLAND, TYPO } from '../constants/uiTokens';

interface Props {
  name?: string;
  onHome: () => void;
  onAccount: () => void;
  onSearch?: () => void;
}

export function Header({ name, onHome, onAccount, onSearch }: Props) {
  return (
    <View style={styles.header}>
      <View style={styles.row}>
        <Pressable accessibilityLabel="Island Living Channel home" accessibilityRole="button" onPress={onHome}>
          <Image accessible={false} source={require('../../assets/brand/ilc-dark.png')} style={styles.logo} resizeMode="contain" />
        </Pressable>
        <View style={styles.actions}>
        {onSearch && <Pressable accessibilityRole="button" accessibilityLabel="Search videos" onPress={onSearch} style={styles.search}>
          <Ionicons name="search-outline" size={23} color="white" />
        </Pressable>}
        <Pressable accessibilityRole="button" onPress={onAccount} style={styles.account}>
          <Ionicons name="person-circle-outline" color="white" size={26} />
          <Text style={styles.name} numberOfLines={1}>{name || 'Sign in'}</Text>
        </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: ISLAND.green, paddingHorizontal: 16, paddingVertical: 7, borderBottomLeftRadius: 20, borderBottomRightRadius: 20 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  search: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  logo: { width: 119, height: 46 },
  account: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', minHeight: 44, flexShrink: 1, gap: 6 },
  name: { ...TYPO.bodyBold, color: 'white', flexShrink: 1 },

});
