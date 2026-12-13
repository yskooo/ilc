import { installSounds } from './src/services/sound';
import { listenForAlerts } from './src/services/notifications';
import { WebMotion, useDesktop } from './src/components/WebMotion';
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
  useEffect(installSounds,[]);
  const desktop = useDesktop();
  const [search, setSearch] = useState(false);
  const [tab, setTab] = useState<PrototypeTab>('explore');
  const [reset, setReset] = useState(0);
  const [overlay, setOverlay] = useState<Overlay | null>(desktop ? null : { kind: 'welcome' });
  const [member, setMember] = useState<AuthResponse | null>(null);
  const [notice, setNotice] = useState('');
  const [merchantSearch, setMerchantSearch] = useState('');
  const [travelQuery, setTravelQuery] = useState<PrototypeTravelQuery>({
    type: 'Stays', from: '', to: 'Bacolod',
    date: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0],
  });
  const [travelSearched, setTravelSearched] = useState(false);
  const scroll = useRef<ScrollView>(null);

  const [alertId,setAlertId] = useState<string>();
  useEffect(()=>listenForAlerts(id=>{
    setAlertId(id);
    setOverlay(null);
    setTab('rewards');
    scroll.current?.scrollTo({y:0,animated:false});
  }),[]);

  function select(next: PrototypeTab) {
    setAlertId(undefined);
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
      <WebMotion />
      <StatusBar barStyle="dark-content" backgroundColor="white" />
      <View style={[styles.shell, !overlay && styles.wide, desktop && overlay && styles.dialog]}>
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
              <Text style={[TYPO.h3, { color: ISLAND.green }]}>{tab==='bookings'?'Bookings':'Merchants'}</Text>
            </Pressable>
            <ScrollView ref={scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
              <MerchantApplication hotel={tab==='bookings'} onDone={close} onStep={() => scroll.current?.scrollTo({ y: 0, animated: false })} />
            </ScrollView>
          </>
        ) : (
          <>
            {desktop && <Header name={name} onHome={() => select('explore')} onAccount={openAccount}
              navigation={{current:tab, select, card:() => showCard()}}
              onSearch={() => { if (tab !== 'explore') select('explore'); setSearch(true); }} />}
            {tab === 'explore' ? (
              <ExploreScreen search={search} onSearchHandled={() => setSearch(false)} theme="light" name={name} onAccount={openAccount} reset={reset}
                onOpenPartners={(query = '') => { setMerchantSearch(query); select('partners'); }} onOpenMembership={() => select('rewards')}
                member={member} onApply={()=>setOverlay({kind:'application'})} onOpenBookings={() => select('bookings')} />
            ) : (
              <>
                {!desktop && <Header name={name} onHome={() => select('explore')} onAccount={openAccount} />}
                <ScrollView ref={scroll} style={styles.body} contentContainerStyle={[styles.content, desktop && styles.page]}
                  keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                  {tab === 'partners' && <MerchantsScreen initialSearch={merchantSearch} showCard={showCard} apply={() => setOverlay({ kind: 'application' })} />}
                  {tab === 'rewards' && <ProfileScreen alertId={alertId} member={member} refresh={reset} showCard={showCard}
                    onLogin={openAccount} onLogout={() => {
                      setMember(null);
                      void authService.logout().catch(() => setNotice('Signed out of this app.'));
                    }} />}
                  {tab === 'bookings' && <TravelScreen theme="light" hotelsOnly onListHotel={()=>setOverlay({kind:'application'})} query={travelQuery} searched={travelSearched}
                    onChangeQuery={(changes, clear) => {
                      setTravelQuery(value => ({ ...value, ...changes }));
                      if (clear) setTravelSearched(false);
                    }}
                    onSearch={() => setTravelSearched(true)}
                    onPushToast={(_, msg) => setNotice(msg)} />}
                </ScrollView>
              </>
            )}
            {!desktop && <BottomNav currentTab={tab} onSelectTab={select} onCard={() => showCard()} />}
          </>
        )}
        {!!notice && <Text accessibilityRole="alert" style={styles.toast}>{notice}</Text>}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1, alignItems: 'center', backgroundColor: 'white' },
  wide: { maxWidth: '100%' },
  page: { width:'100%', maxWidth:940, alignSelf:'center', paddingTop:32, paddingBottom:64 },
  dialog: { marginVertical:24, borderRadius:24, borderWidth:1, borderColor:'#E7EEEF' },
  shell: { flex: 1, width: '100%', maxWidth: 540, backgroundColor: ISLAND.background,
    overflow: 'hidden', paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 },
  body: { flex: 1 },
  content: { paddingHorizontal: 17, paddingTop: 18, paddingBottom: 124 },
  back: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, minHeight: 54 },
  toast: { ...TYPO.bodyBold, position: 'absolute', left: 16, right: 16, top: 60, padding: 16, borderRadius: 16,
    overflow: 'hidden', backgroundColor: ISLAND.ink, color: 'white' },
});
