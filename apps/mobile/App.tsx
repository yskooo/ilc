import {NearbyProvider} from './src/components/Nearby';
import { Inbox } from './src/components/Inbox';
import { remember, restoreViewer } from './src/services/viewerSession';
import { api } from './src/services/api';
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
import { DigitalCard, ProfileScreen, AccountScreen } from './src/screens/ProfileScreen';
import { WelcomeScreen } from './src/screens/WelcomeScreen';
import { TravelScreen } from './src/screens/TravelScreen';
import { PrototypeTab, PrototypeTravelQuery } from './src/constants/prototypeTheme';
import { ISLAND, TYPO } from './src/constants/uiTokens';
import { authService, AuthResponse } from './src/services/auth';

type Overlay = { kind: 'welcome' | 'login' | 'profile' | 'inbox' | 'application' } | { kind: 'card'; offer?: MerchantOffer };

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

  const [restoring,setRestoring]=useState(true);
  useEffect(()=>{
    let active=true;
    api.onExpired=()=>{
      setMember(null);void remember(null);setOverlay({kind:'login'});
      setNotice('Your session expired. Please sign in again.');
    };
    restoreViewer().then(account=>{
      if(!active||!account)return;
      api.setToken(account.token);setMember(account);
      setOverlay(current=>current?.kind==='welcome'?null:current);
    }).catch(()=>{}).finally(()=>{if(active)setRestoring(false);});
    return ()=>{active=false;api.onExpired=undefined;};
  },[]);
  function logout(){
    void remember(null);setMember(null);setOverlay(null);
    void authService.logout().catch(()=>setNotice('Signed out on this device.'));
  }

  const [alertId,setAlertId] = useState<string>();
  function openInbox(id='inbox'){
    setAlertId(id);
    setOverlay({kind:'inbox'});
  }
  useEffect(()=>listenForAlerts(id=>{
    if(id.startsWith('nearby:')){select('rewards');return}
    openInbox(id);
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
    if (member) setOverlay({kind:'profile'});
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

  if(restoring)return <SafeAreaView style={[styles.outer,{justifyContent:'center'}]}><Text style={TYPO.h3}>Island Living</Text></SafeAreaView>;
  const authOnly = overlay && (overlay.kind==='login'||overlay.kind==='welcome'||(overlay.kind==='card'&&!member));
  const name = member ? member.user.display_name?.split(' ')[0] || 'Profile' : undefined;
  return (
    <NearbyProvider ready={!authOnly} open={()=>select('partners')} showCard={showCard}>
    <SafeAreaView style={styles.outer}>
      <WebMotion />
      <StatusBar barStyle="dark-content" backgroundColor="white" />
      <View style={[styles.shell, !authOnly && styles.wide, desktop && authOnly && styles.dialog]}>
            {desktop && !authOnly && <Header onInbox={()=>openInbox()} onProfile={()=>setOverlay({kind:'profile'})} name={name} onHome={() => {setOverlay(null);select('explore')}} onAccount={openAccount}
              navigation={{current:tab, select:(next)=>{setOverlay(null);select(next)}, card:() => showCard()}}
              onSearch={() => { setOverlay(null); if (tab !== 'explore') select('explore'); setSearch(true); }} />}
        {overlay && (overlay.kind === 'welcome' || overlay.kind === 'login' || (overlay.kind === 'card' && !member)) ? (
          <WelcomeScreen welcome={overlay.kind === 'welcome'} onDismiss={close} onSuccess={data => {
            setMember(data);
            void remember(data.token);
            if (overlay.kind === 'card') showCard(overlay.offer, data);
            else setOverlay(null);
          }} />
        ) : overlay?.kind === 'card' && member ? (
          <DigitalCard member={member} offer={overlay.offer} close={close} />
        ) : (overlay?.kind === 'profile' || overlay?.kind === 'inbox') ? (
          <>
            <Pressable onPress={()=>{setAlertId(undefined);close();}} accessibilityRole="button" style={[styles.back, desktop && styles.backWide]}>
              <Ionicons name="chevron-back" size={22} color={ISLAND.green}/><Text style={[TYPO.h3,{color:ISLAND.green}]}>Back</Text>
            </Pressable>
            <ScrollView contentContainerStyle={[styles.content, desktop && styles.page]}>
              {overlay.kind==='inbox' ? <>
                <Inbox signedIn={!!member} alertId={alertId||'inbox'}/>
                {!member && <Pressable accessibilityRole="button" onPress={openAccount} style={[styles.back, desktop && styles.backWide]}><Text style={[TYPO.bodyBold,{color:ISLAND.green}]}>Sign in</Text></Pressable>}
              </> : <AccountScreen member={member} onLogin={openAccount} onLogout={logout}/>}

            </ScrollView>
          </>
        ) : overlay?.kind === 'application' ? (
          <>
            <Pressable style={[styles.back, desktop && styles.backWide]} accessibilityRole="button" onPress={close}>
              <Ionicons name="chevron-back" size={24} color={ISLAND.green} />
              <Text style={[TYPO.h3, { color: ISLAND.green }]}>{tab==='bookings'?'Bookings':'Merchants'}</Text>
            </Pressable>
            <ScrollView ref={scroll} contentContainerStyle={[styles.content, desktop && styles.page]} keyboardShouldPersistTaps="handled">
              <MerchantApplication hotel={tab==='bookings'} onDone={close} onStep={() => scroll.current?.scrollTo({ y: 0, animated: false })} />
            </ScrollView>
          </>
        ) : (
          <>

            {tab === 'explore' ? (
              <ExploreScreen onInbox={()=>openInbox()} onProfile={()=>setOverlay({kind:'profile'})} search={search} onSearchHandled={() => setSearch(false)} theme="light" name={name} onAccount={openAccount} reset={reset}
                onOpenPartners={(query = '') => { setMerchantSearch(query); select('partners'); }} onOpenMembership={() => select('rewards')}
                member={member} onApply={()=>setOverlay({kind:'application'})} onOpenBookings={() => select('bookings')} />
            ) : (
              <>
                {!desktop && <Header onInbox={()=>openInbox()} onProfile={()=>setOverlay({kind:'profile'})} name={name} onHome={() => select('explore')} onAccount={openAccount} />}
                <ScrollView ref={scroll} style={styles.body} contentContainerStyle={[styles.content, desktop && styles.page]}
                  keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                  {tab === 'partners' && <MerchantsScreen book={city=>{setTravelQuery(q=>({...q,to:city}));setTravelSearched(false);select('bookings')}} initialSearch={merchantSearch} showCard={showCard} apply={() => setOverlay({ kind: 'application' })} />}
                  {tab === 'rewards' && <ProfileScreen member={member} refresh={reset} showCard={showCard} onLogin={openAccount} />}
                  {tab === 'bookings' && <TravelScreen signedIn={!!member} onLogin={openAccount} theme="light" hotelsOnly onListHotel={()=>setOverlay({kind:'application'})} query={travelQuery} searched={travelSearched}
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
    </NearbyProvider>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1, alignItems: 'center', backgroundColor: 'white' },
  wide: { maxWidth: '100%' },
  page: { width:'100%', maxWidth:1264, alignSelf:'center', paddingTop:32, paddingBottom:64 },
  dialog: { marginVertical:24, borderRadius:24, borderWidth:1, borderColor:'#E7EEEF' },
  shell: { flex: 1, width: '100%', maxWidth: 540, backgroundColor: ISLAND.background,
    overflow: 'hidden', paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 },
  body: { flex: 1 },
  content: { paddingHorizontal: 17, paddingTop: 18, paddingBottom: 124 },
  backWide:{width:'100%', maxWidth:1264,alignSelf:'center',marginTop:10},
  back: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, minHeight: 54 },
  toast: { ...TYPO.bodyBold, position: 'absolute', left: 16, right: 16, top: 60, padding: 16, borderRadius: 16,
    overflow: 'hidden', backgroundColor: ISLAND.ink, color: 'white' },
});
