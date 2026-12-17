import { Counter, Stays } from '../components/Stays';
import { Business } from '../components/LocalGuide';
import { useFeed } from '../components/Offers';
import { useDesktop, motion } from '../components/WebMotion';
import { formatILCDate } from '@ilc/shared';
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Linking,
  Image,
  Pressable,
  TouchableOpacity,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import {
  PROTOTYPE_THEMES,
  PrototypeTravelQuery,
  TRAVEL_RESULTS,
  ThemeMode,
} from '../constants/prototypeTheme';
import { ISLAND, RADII, SHADOWS, TYPO } from '../constants/uiTokens';
import { ServicePill, TravelServiceType } from '../components/ServicePill';
import { RouteSelectorCard } from '../components/RouteSelectorCard';
import { TravelTicketCard } from '../components/TravelTicketCard';
import { ILCButton } from '../components/ILCButton';
import { analyticsService } from '../services/analytics';

interface TravelScreenProps {
  theme: ThemeMode;
  query: PrototypeTravelQuery;
  searched: boolean;
  signedIn?:boolean;
  onLogin?:()=>void;
  onListHotel?:()=>void;
  hotelsOnly?: boolean;
  onChangeQuery: (next: Partial<PrototypeTravelQuery>, resetSearch?: boolean) => void;
  onSearch: () => void;
  onPushToast: (title: string, msg: string) => void;
}

const SERVICE_TABS: TravelServiceType[] = ['Ferries', 'Flights', 'Stays'];

const HOTEL_RESULTS: [string, string, string][] = [
  ['L\'Fisher Hotel Bacolod', '₱4,850 / night', 'Deluxe King · Breakfast included'],
  ['Seda Capitol Central', '₱5,400 / night', 'Premier Room · City & Lagoon view'],
  ['Campuestohan Highland Resort', '₱3,900 / night', 'Mountain Cabin · Pool access'],
];

export const TravelScreen: React.FC<TravelScreenProps> = ({
  theme,
  query,
  searched,
  signedIn=false, onLogin=()=>{}, onListHotel,
  hotelsOnly = false,
  onChangeQuery,
  onSearch,
  onPushToast,
}) => {
  const [nights,setNights]=React.useState(1);
  const [guests,setGuests]=React.useState(1);
  const directory=useFeed<{merchants:Business[]}>(hotelsOnly?"/merchants":null);
  const desktop = useDesktop();
  const visibleServiceTabs: TravelServiceType[] = hotelsOnly ? ['Stays'] : SERVICE_TABS;
  const activeType = hotelsOnly ? 'Stays' : query.type;
  const t = PROTOTYPE_THEMES[theme];
  const isDark = theme === 'dark';
  const partnerUrl = 'https://otamigo.com';

  if (hotelsOnly) {
    const destination = query.to.trim();
    const matches=(directory.data?.merchants||[]).filter(m=>m.category==='Hotel / Resort' &&
      [m.name,m.city,m.province].join(' ').toLowerCase().includes(destination.toLowerCase()));
    const valid=/^\d{4}-\d{2}-\d{2}$/.test(query.date)&&Number.isFinite(Date.parse(query.date))&&
      new Date(query.date).toISOString().slice(0,10)===query.date&&query.date>=new Date(Date.now()+28800000).toISOString().slice(0,10);
    const end=valid ? new Date(Date.parse(query.date)+nights*86400000).toISOString().slice(0,10) : '';
    return (
      <View style={{ gap: 14 }}>

        <View style={{gap:20, flexDirection:desktop ? 'row' : 'column'}}>
        <View style={desktop ? {flex:1,minHeight:340,alignSelf:'stretch'} : {width:'100%',height:162}}>
          <Image source={require('../../assets/editorial/island-cove.png')} resizeMode="cover"
            style={{position:'absolute',width:'100%',height:'100%',borderRadius:21}} />
          <View style={[StyleSheet.absoluteFillObject,{backgroundColor:'#00282c55',borderRadius:21,justifyContent:'flex-end',padding:desktop?32:20,gap:6}]}>
            <Text style={[TYPO.micro,{color:'white',letterSpacing:2}]}>ISLAND LIVING   /   STAYS</Text>
            <Text accessibilityRole="header" style={[TYPO.h1,{color:'white',letterSpacing:-1,fontSize:desktop?38:26,lineHeight:desktop?46:32}]}>Hotels & resorts</Text>
            <Text style={[TYPO.bodyBold,{color:'white'}]}>Book directly with local hosts</Text>
          </View>
        </View>
        <View style={[{gap:12},desktop && {flex:1}]}>
        <RouteSelectorCard theme={theme} serviceType="Stays" from="" to={query.to} date={query.date}
          onChangeFrom={() => {}} onChangeTo={to => onChangeQuery({ to }, true)}
          onChangeDate={date => onChangeQuery({ date }, true)} />
        <View style={{backgroundColor:"white",borderRadius:19,paddingHorizontal:16,paddingVertical:8,gap:6}}>
        <Counter label="Nights" value={nights} limit={30} change={setNights}/>
        <View style={{height:1,backgroundColor:ISLAND.field}}/>
        <Counter label="Guests" value={guests} limit={50} change={setGuests}/>
        </View>
        <Pressable accessibilityRole="button" onPress={() => {
          if (!valid) return onPushToast('Bookings','Choose a valid check-in date from today onward.');
          if (!destination || !query.date) return onPushToast('Bookings', 'Choose a destination and a check-in date.');
          onSearch();
        }} {...motion('pill')} style={styles.book}>
          <Feather name="search" size={18} color="white" />
          <Text style={[TYPO.h3, { color: 'white' }]}>Find stays</Text>
        </Pressable>
        </View>
        </View>
        {searched && <Text style={[TYPO.h2,{color:ISLAND.ink}]}>Stays in {destination}</Text>}
        {searched && directory.status}
        {searched && directory.data && !matches.length && <Text style={[TYPO.body,{color:ISLAND.muted}]}>No approved hotels here yet.</Text>}
        <Stays key={signedIn?'member':'guest'} signedIn={signedIn} onLogin={onLogin} start={query.date} end={end} nights={nights} guests={guests}
          hotels={matches} searched={searched && valid}/>
        {onListHotel && <Pressable {...motion('tile')} accessibilityRole="button" onPress={onListHotel}
          style={{backgroundColor:ISLAND.mint,padding:20,borderRadius:22,gap:8}}>
          <Feather name="briefcase" color={ISLAND.green} size={25}/>
          <Text style={[TYPO.h3,{color:ISLAND.ink}]}>List your hotel or resort</Text>
          <Text style={[TYPO.body,{color:ISLAND.muted}]}>Join the Bacolod pilot. Submit your property, location and official website for review.</Text>
          <Text style={[TYPO.bodyBold,{color:ISLAND.green}]}>Start application →</Text>
        </Pressable>}
      </View>
    );
  }

  const handleSwap = () => {
    onChangeQuery({
      from: query.to,
      to: query.from,
    });
  };

  const handleBook = (slot: string, price: string) => {
    analyticsService.trackEvent('promotion_clicked', {
      promotion_id: 'otamigo-offer',
      promotion_title: `Otamigo ${query.type}: ${query.from} to ${query.to}`,
      destination: query.to,
    });
    onPushToast(
      'Otamigo Partner Booking',
      `${slot} (${price}) selected with your 5% ILC member discount.`
    );
    Linking.openURL(partnerUrl).catch(() => { });
  };

  return (
    <View style={styles.container}>
      {/* Editorial Header */}
      <View style={styles.header}>
        <View style={styles.taglineRow}>
          <Text style={[TYPO.micro, { color: '#0B6A2E', letterSpacing: 1.2 }]}>
            {hotelsOnly ? 'OTAMIGO HOTELS · PHILIPPINES' : 'ISLAND LIVING CHANNEL TRAVEL'}
          </Text>
        </View>

        <Text style={[TYPO.h1, { color: t.ink, marginTop: 4 }]}>
          {hotelsOnly ? 'Hotels & Resorts across the Philippines' : 'Travel across the islands'}
        </Text>
      </View>

      {/* Step 1: Grab-style Service Pills */}
      <View style={styles.serviceRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.serviceScroll}
        >
          {visibleServiceTabs.map((type) => (
            <ServicePill
              key={type}
              label={type}
              active={activeType === type}
              theme={theme}
              badge={hotelsOnly ? 'Hotels & Stays' : type === 'Ferries' ? 'Fast' : undefined}
              onPress={() => onChangeQuery({ type: type as any }, true)}
            />
          ))}
        </ScrollView>
      </View>

      {/* Step 2: Grab-style Route & Date Selector Card */}
      <RouteSelectorCard
        theme={theme}
        serviceType={activeType}
        from={query.from}
        to={query.to}
        date={query.date}
        onChangeFrom={(from) => onChangeQuery({ from })}
        onChangeTo={(to) => onChangeQuery({ to })}
        onChangeDate={(date) => onChangeQuery({ date })}
        onSwapLocations={handleSwap}
      />

      {/* Step 3: High-Affordance Grab CTA */}
      <ILCButton
        label={hotelsOnly ? 'Find Hotels on Otamigo' : `Find ${activeType} on Otamigo`}
        variant="primary"
        size="lg"
        fullWidth
        icon="search"
        iconPosition="left"
        badge="5% OFF"
        onPress={onSearch}
        style={{ marginBottom: 24 }}
      />

      {/* Step 4: Miller's Law Curated Results (3 Top Schedules) */}
      {searched && (
        <View style={styles.resultsSection}>
          <View style={styles.resultsHeader}>
            <View>
              <Text style={[TYPO.micro, { color: isDark ? 'rgba(255,255,255,0.5)' : '#7C8E82' }]}>
                {hotelsOnly ? 'FEATURED PROPERTIES' : 'CURATED SCHEDULES'}
              </Text>
              <Text style={[TYPO.h3, { color: t.ink, marginTop: 2 }]}>
                {hotelsOnly ? 'Recommended Hotels & Stays' : `Recommended ${activeType}`}
              </Text>
            </View>
            <View style={styles.otamigoTag}>
              <MaterialCommunityIcons name="ticket-percent-outline" size={14} color="#0B6A2E" />
              <Text style={[TYPO.caption, { color: '#0B6A2E', fontWeight: '700', marginLeft: 4 }]}>
                Member Rate
              </Text>
            </View>
          </View>

          {(hotelsOnly ? HOTEL_RESULTS : TRAVEL_RESULTS).map(([slot, price, hours]) => (
            <TravelTicketCard
              key={slot}
              theme={theme}
              slot={hotelsOnly ? slot : `${slot} Departure`}
              price={price}
              duration={hours}
              origin={query.from}
              destination={query.to}
              serviceType={activeType}
              onBook={() => handleBook(slot, price)}
            />
          ))}

          {/* Otamigo Live Redirect Banner */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => Linking.openURL(partnerUrl).catch(() => { })}
            style={[
              styles.partnerBanner,
              {
                backgroundColor: isDark ? 'rgba(11,106,46,0.18)' : '#F3F8F2',
                borderColor: isDark ? 'rgba(201,220,63,0.3)' : 'rgba(11,106,46,0.2)',
              },
            ]}
          >
            <View style={styles.partnerBannerLeft}>
              <Feather name="external-link" size={18} color="#0B6A2E" />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={[TYPO.bodyBold, { color: t.ink }]}>
                  {hotelsOnly ? 'View all live hotels on Otamigo' : 'View all live seats on Otamigo'}
                </Text>
                <Text style={[TYPO.caption, { color: isDark ? 'rgba(255,255,255,0.6)' : '#6B7E72' }]}>
                  {hotelsOnly
                    ? 'More boutique resorts, city hotels, and member rates'
                    : 'More ferry schedules, flight options, and seat choices'}
                </Text>
              </View>
            </View>
            <Feather name="chevron-right" size={18} color="#0B6A2E" />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  book: { backgroundColor: ISLAND.green, minHeight: 52, borderRadius: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  stay: { backgroundColor: 'white', borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  container: {
    paddingBottom: 20,
  },
  header: {
    marginBottom: 16,
  },
  taglineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  partnerMiniBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: RADII.pill,
  },
  serviceRow: {
    marginBottom: 16,
  },
  serviceScroll: {
    paddingRight: 10,
  },
  resultsSection: {
    marginTop: 4,
  },
  resultsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  otamigoTag: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  partnerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: RADII.md,
    borderWidth: 1,
    marginTop: 6,
    marginBottom: 16,
  },
  partnerBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
});
