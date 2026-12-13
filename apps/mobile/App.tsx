import React, { useEffect, useRef, useState } from 'react';
import {
  BackHandler, Platform, Pressable, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MerchantOffer } from '@ilc/shared';
import { Header } from './src/components/Header';
import { BottomNav } from './src/components/BottomNav';
import { ExploreScreen } from './src/screens/ExploreScreen';
import { MerchantsScreen } from './src/screens/MerchantsScreen';
import { MerchantApplication } from './src/screens/PartnersScreen';
import { analyticsService } from './src/services/analytics';
import { DigitalCard, ProfileScreen } from './src/screens/ProfileScreen';
import { WelcomeScreen } from './src/screens/WelcomeScreen';
import { TravelScreen } from './src/screens/TravelScreen';
import { PrototypeTab, PrototypeTravelQuery } from './src/constants/prototypeTheme';
import { ISLAND, TYPO } from './src/constants/uiTokens';
import { authService, AuthResponse } from './src/services/auth';

type Overlay = { kind: 'welcome' | 'login' | 'application' } | { kind: 'card'; offer?: MerchantOffer };

export default function App() {
  const [tab, setTab] = useState<PrototypeTab>('explore');
  const [reset, setReset] = useState(0);
  const [overlay, setOverlay] = useState<Overlay | null>({ kind: 'welcome' });
  const [member, setMember] = useState<AuthResponse | null>(null);
  const [notice, setNotice] = useState('');
  const [merchantSearch, setMerchantSearch] = useState('');
  const [travelQuery, setTravelQuery] = useState<PrototypeTravelQuery>({
    type: 'Stays', from: '', to: '',
    date: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0],
  });
  const [travelSearched, setTravelSearched] = useState(false);
  const scroll = useRef<ScrollView>(null);

  function select(next: PrototypeTab) {
    if (next !== 'partners') setMerchantSearch('');
    if (tab === next) setReset(n => n + 1);
    setTab(next);
    setOverlay(null);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  useEffect(() => {
    if (!overlay) void analyticsService.trackEvent(member ? 'member_active' : 'app_opened', { screen: tab === 'partners' ? 'merchants' : tab });
  }, [member, tab, overlay]);

  function openAccount() {
    if (member) select('rewards');
    else setOverlay({ kind: 'login' });
  }

  function showCard(offer?: MerchantOffer, account = member) {
    if (account && (account.membership?.status !== 'active' || !account.membership.public_membership_code)) {
      select('rewards');
      return;
    }
    setOverlay({ kind: 'card', offer });
  }

  const close = () => {
    if (overlay?.kind === 'card' && member) setReset(n => n + 1);
    setOverlay(null);
  };
  useEffect(() => {
    if (!overlay || Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { close(); return true; });
    return () => sub.remove();
  }, [overlay, member]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(''), 3600);
    return () => clearTimeout(id);
  }, [notice]);

  const name = member?.user.display_name?.split(' ')[0];
  return (
    <SafeAreaView style={styles.outer}>
      <StatusBar barStyle="light-content" backgroundColor={ISLAND.green} />
      <View style={[styles.shell, !overlay && tab === 'explore' && styles.wide]}>
        {overlay && (overlay.kind === 'welcome' || overlay.kind === 'login' || (overlay.kind === 'card' && !member)) ? (
          <WelcomeScreen welcome={overlay.kind === 'welcome'} onDismiss={close} onSuccess={data => {
            setMember(data);
            if (overlay.kind === 'card') showCard(overlay.offer, data);
            else setOverlay(null);
          }} />
        ) : overlay?.kind === 'card' && member ? (
          <DigitalCard member={member} offer={overlay.offer} close={close} />
        ) : overlay?.kind === 'application' ? (
          <>
            <Pressable style={styles.back} accessibilityRole="button" onPress={close}>
              <Ionicons name="chevron-back" size={24} color={ISLAND.green} />
              <Text style={[TYPO.h3, { color: ISLAND.green }]}>Merchants</Text>
            </Pressable>
            <ScrollView ref={scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
              <MerchantApplication onDone={close} onStep={() => scroll.current?.scrollTo({ y: 0, animated: false })} />
            </ScrollView>
          </>
        ) : (
          <>
            {tab === 'explore' ? (
              <ExploreScreen theme="light" name={name} onAccount={openAccount} reset={reset}
                onOpenPartners={(query = '') => { setMerchantSearch(query); select('partners'); }} onOpenMembership={() => select('rewards')}
                onOpenBookings={() => select('bookings')} />
            ) : (
              <>
                <Header name={name} onHome={() => select('explore')} onAccount={openAccount} />
                <ScrollView ref={scroll} style={styles.body} contentContainerStyle={styles.content}
                  keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                  {tab === 'partners' && <MerchantsScreen initialSearch={merchantSearch} showCard={showCard} apply={() => setOverlay({ kind: 'application' })} />}
                  {tab === 'rewards' && <ProfileScreen member={member} refresh={reset} showCard={showCard}
                    onLogin={openAccount} onLogout={() => {
                      setMember(null);
                      void authService.logout().catch(() => setNotice('Signed out of this app.'));
                    }} />}
                  {tab === 'bookings' && <TravelScreen theme="light" hotelsOnly query={travelQuery} searched={travelSearched}
                    onChangeQuery={(changes, clear) => {
                      setTravelQuery(value => ({ ...value, ...changes }));
                      if (clear) setTravelSearched(false);
                    }}
                    onSearch={() => setTravelSearched(true)}
                    onPushToast={(_, msg) => setNotice(msg)} />}
                </ScrollView>
              </>
            )}
            <BottomNav currentTab={tab} onSelectTab={select} onCard={() => showCard()} />
          </>
        )}
        {!!notice && <Text accessibilityRole="alert" style={styles.toast}>{notice}</Text>}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1, alignItems: 'center', backgroundColor: Platform.OS === 'web' ? '#E6EFF0' : ISLAND.green },
  wide: { maxWidth: 1024 },
  shell: { flex: 1, width: '100%', maxWidth: 540, backgroundColor: ISLAND.background,
    overflow: 'hidden', paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 },
  body: { flex: 1 },
  content: { paddingHorizontal: 17, paddingTop: 18, paddingBottom: 124 },
  back: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, minHeight: 54 },
  toast: { ...TYPO.bodyBold, position: 'absolute', left: 16, right: 16, top: 60, padding: 16, borderRadius: 16,
    overflow: 'hidden', backgroundColor: ISLAND.ink, color: 'white' },
});
