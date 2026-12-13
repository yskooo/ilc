import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PrototypeTab, TABS } from '../constants/prototypeTheme';
import { FONT_STACK, ISLAND, SHADOWS } from '../constants/uiTokens';

export type TabType = PrototypeTab;
type Icon = React.ComponentProps<typeof Ionicons>['name'];
const icons: Record<PrototypeTab, [Icon, Icon]> = {
  explore: ['compass-outline', 'compass'],
  partners: ['storefront-outline', 'storefront'],
  rewards: ['gift-outline', 'gift'],
  bookings: ['bed-outline', 'bed'],
};

interface Props {
  currentTab: PrototypeTab;
  onSelectTab: (tab: PrototypeTab) => void;
  onCard: () => void;
}

export function BottomNav({ currentTab, onSelectTab, onCard }: Props) {
  const compact = useWindowDimensions().width < 360;
  return (
    <View pointerEvents="box-none" style={styles.frame}>
    <View style={[styles.dock, compact && { paddingHorizontal: 3 }]}>
      {TABS.map(([key, label], index) => {
        const active = key === currentTab;
        const tint = active ? '#FFFFFF' : '#BCEADE';
        return (
          <React.Fragment key={key}>
            {index === 2 && (
              <Pressable onPress={onCard} accessibilityLabel="Digital card" accessibilityRole="button"
                style={({ pressed }) => [styles.card, compact && { width: 44, height: 44 }, pressed && styles.pressed]}>
                <Ionicons name="qr-code" size={23} color="#005442" />
              </Pressable>
            )}
            <Pressable accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: active }}
              onPress={() => onSelectTab(key)} style={({ pressed }) => [styles.tab, active && styles.active, pressed && styles.pressed]}>
              <Ionicons name={icons[key][active ? 1 : 0]} size={23} color={tint} />
              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.label, { fontSize: compact ? 10 : 11, color: tint, fontWeight: active ? '700' : '500' }]}>{label}</Text>
            </Pressable>
          </React.Fragment>
        );
      })}
    </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { position: 'absolute', left: 12, right: 12, bottom: 12, zIndex: 20, alignItems: 'center',
    ...(Platform.OS === 'web' ? { bottom: 'max(14px, env(safe-area-inset-bottom))' as any } : {}) },
  dock: { ...SHADOWS.elevated, width: '100%', maxWidth: 488, borderRadius: 36, flexDirection: 'row',
    backgroundColor: ISLAND.green, alignItems: 'center', padding: 6 },
  card: { width: 50, height: 50, borderRadius: 25, marginHorizontal: 3, backgroundColor: '#D5F99C',
    alignItems: 'center', justifyContent: 'center' },
  tab: { flex: 1, minHeight: 52, borderRadius: 27, alignItems: 'center', justifyContent: 'center', gap: 3 },
  active: { backgroundColor: 'rgba(255,255,255,0.16)' },
  pressed: { opacity: 0.75 },
  label: { fontFamily: FONT_STACK, fontSize: 11.5, letterSpacing: -0.2 },
});
