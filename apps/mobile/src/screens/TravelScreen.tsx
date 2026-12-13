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
  onListHotel,
  hotelsOnly = false,
  onChangeQuery,
  onSearch,
  onPushToast,
}) => {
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
    const book = () => {
      void analyticsService.trackEvent('booking_initiated', { destination, check_in: query.date, partner: 'Otamigo' });
      Linking.openURL(partnerUrl).catch(() => onPushToast('Booking', 'Could not open Otamigo. Please try again.'));
    };
    return (
      <View style={{ gap: 14 }}>
        <Text accessibilityRole="header" style={[TYPO.h1, { color: ISLAND.ink, letterSpacing: -1 }]}>Hotels & resorts</Text>
        <View style={{gap:20, flexDirection:desktop ? 'row' : 'column'}}>
        <Image source={require('../../assets/editorial/island-cove.png')} resizeMode="cover"
          style={[{borderRadius:21}, desktop ? {flex:1, height:308} : {width:'100%',height:144}]} />
        <View style={[{gap:14},desktop && {flex:1}]}>
        <RouteSelectorCard theme={theme} serviceType="Stays" from="" to={query.to} date={query.date}
          onChangeFrom={() => {}} onChangeTo={to => onChangeQuery({ to }, true)}
          onChangeDate={date => onChangeQuery({ date }, true)} />
        <Pressable accessibilityRole="button" onPress={() => {
          if (!destination || !query.date) return onPushToast('Bookings', 'Choose a destination and a check-in date.');
          onSearch();
        }} {...motion('pill')} style={styles.book}>
          <Feather name="search" size={18} color="white" />
          <Text style={[TYPO.h3, { color: 'white' }]}>Find stays</Text>
        </Pressable>
        </View>
        </View>
        {searched && (
          <>
            <Text style={[TYPO.h2, { color: ISLAND.ink }]}>{destination} · {formatILCDate(query.date)}</Text>
            {directory.status}
            {matches.map(hotel=><View key={hotel.id} style={{padding:20,gap:10,borderRadius:22,backgroundColor:'white'}}>
              {hotel.logo && <Image source={{uri:hotel.logo}} style={{width:56,height:56,borderRadius:16}}/>}
              <Text style={[TYPO.h2,{color:ISLAND.ink}]}>{hotel.name}</Text>
              <Text style={TYPO.body}>{hotel.city} · {hotel.description}</Text>
              {hotel.website && <Pressable accessibilityRole="link" onPress={()=>Linking.openURL(hotel.website!).catch(()=>onPushToast('Hotels','Unable to open hotel website.'))}>
                <Text style={[TYPO.bodyBold,{color:ISLAND.green,paddingVertical:12}]}>Check with the hotel ↗</Text>
              </Pressable>}
            </View>)}
            {directory.data && !matches.length && <Text style={[TYPO.body,{color:ISLAND.muted}]}>No approved hotel listings here yet.</Text>}
            <Text style={[TYPO.body, { color: ISLAND.muted }]}>Enter your destination and dates on Otamigo to check live prices, availability and complete your booking.</Text>
            <Pressable accessibilityRole="link" onPress={book} {...motion('pill')} style={styles.book}>
              <Text style={[TYPO.h3, { color: 'white' }]}>Continue to Otamigo</Text>
              <Feather name="external-link" size={18} color="white" />
            </Pressable>
          </>
        )}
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
