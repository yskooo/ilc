import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PROTOTYPE_THEMES, ThemeMode } from '../constants/prototypeTheme';
import { RADII, TYPO } from '../constants/uiTokens';

interface BookingsComingSoonScreenProps {
  theme: ThemeMode;
}

export const BookingsComingSoonScreen: React.FC<BookingsComingSoonScreenProps> = ({ theme }) => {
  const t = PROTOTYPE_THEMES[theme];
  const isDark = theme === 'dark';

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.card,
          {
            backgroundColor: t.surf,
            borderColor: t.line,
          },
        ]}
      >
        <View
          style={[
            styles.iconCircle,
            { backgroundColor: isDark ? 'rgba(201, 220, 63, 0.16)' : '#EAF3EC' },
          ]}
        >
          <Ionicons name="bed-outline" size={32} color={isDark ? '#C9DC3F' : '#0E5A2A'} />
        </View>

        <View style={[styles.badge, { backgroundColor: isDark ? 'rgba(250, 204, 21, 0.18)' : '#FEFCE8' }]}>
          <Text style={[styles.badgeText, { color: isDark ? '#FACC15' : '#854D0E' }]}>
            COMING SOON
          </Text>
        </View>

        <Text style={[styles.title, { color: t.ink }]}>
          Island Stays & Bookings
        </Text>

        <Text style={[styles.body, { color: t.mute }]}>
          Hotel discovery and verified stay booking across Bacolod City, Negros Occidental, and neighboring islands are currently in preparation.
        </Text>

        <View style={[styles.infoBox, { backgroundColor: t.inputBg, borderColor: t.line }]}>
          <Text style={[styles.infoTitle, { color: t.ink }]}>Planned Booking Experience</Text>
          <Text style={[styles.infoItem, { color: t.mute }]}>• Curated resorts, boutique hotels, and coastal villas</Text>
          <Text style={[styles.infoItem, { color: t.mute }]}>• Verified local hospitality partners</Text>
          <Text style={[styles.infoItem, { color: t.mute }]}>• Seamless discovery linked from destination stories</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { paddingVertical: 16 },
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  badgeText: {
    ...TYPO.micro,
    fontWeight: '800',
    letterSpacing: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  body: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  infoBox: {
    width: '100%',
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 16,
    gap: 6,
    marginTop: 6,
  },
  infoTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 2,
  },
  infoItem: {
    fontSize: 12.5,
    lineHeight: 18,
  },
});
