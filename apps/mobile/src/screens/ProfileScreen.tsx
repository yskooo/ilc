import { NearbySettings } from '../components/Nearby';
import { changeSounds, soundsEnabled, celebrate } from '../services/sound';
import { Celebration } from '../components/Celebration';
import { Inbox } from '../components/Inbox';
import { useDesktop, motion } from '../components/WebMotion';
import { api } from '../services/api';
import { Modal } from 'react-native';
import { WelcomeGift, isGiftEligible, formatILCDate } from '@ilc/shared';
import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MemberGift, MerchantOffer, MerchantRedemption } from '@ilc/shared';
import { MembershipCardView } from '../components/MembershipCardView';
import { PrototypeQrCode } from '../components/PrototypeArtwork';
import { ISLAND, TYPO } from '../constants/uiTokens';
import { OfferList, useFeed } from '../components/Offers';
import { AuthResponse } from '../services/auth';

interface Props {
  alertId?:string;
  member: AuthResponse | null;
  onLogin: () => void;
  onLogout: () => void;
  showCard: (offer?: MerchantOffer) => void;
  refresh: number;
}

export function DigitalCard({ member, offer, close }: { member: AuthResponse; offer?: MerchantOffer; close: () => void }) {
  const desktop=useDesktop();
  const width = useWindowDimensions().width;
  const code = member.membership?.public_membership_code;
  return (
    <ScrollView contentContainerStyle={[styles.full,desktop && {width:'100%',maxWidth:1264,alignSelf:'center',justifyContent:'flex-start',backgroundColor:ISLAND.background,paddingTop:32}]}>
      <View style={styles.top}>
        {desktop ? <Text accessibilityRole="header" style={styles.title}>Digital card</Text> :
          <Image source={require('../../assets/brand/ilc-light.png')} style={styles.logo} resizeMode="contain" />}
        <Pressable accessibilityRole="button" accessibilityLabel="Close digital card" onPress={close} style={styles.close}>
          <Ionicons name="close" color={ISLAND.ink} size={24} />
        </Pressable>
      </View>
      <View style={[styles.center,desktop && {flexDirection:'row',flexGrow:0,paddingVertical:56,backgroundColor:'white',borderRadius:28}]}>
        <View style={{alignItems:'center',flexShrink:1, width: desktop?'50%':'100%' }}>
          <MembershipCardView name={member.user.display_name} membershipCode={code} />
        </View>
        <View style={[styles.center,{flexGrow:0},desktop && {width:'50%',borderLeftWidth:1,borderColor:ISLAND.field}]}>
        {code && <PrototypeQrCode seed={code} size={Math.min(254, width - 48)} />}
        <Text selectable style={[TYPO.cardMono, { color: ISLAND.ink }]}>{code}</Text>
        <Text style={[styles.caption, { textAlign: 'center' }]}>Show this code to the cashier before you pay.</Text></View>
      </View>
      {offer && (
        <View style={styles.block}>
          <Text style={styles.label}>{offer.merchant_name}</Text>
          <Text style={styles.link}>{offer.title} · +{offer.points_awarded} pts</Text>
          <Text style={styles.caption}>{offer.description}</Text>
        </View>
      )}
    </ScrollView>
  );
}

function Wallet({ member, showCard, refresh }: Pick<Props, 'showCard' | 'refresh'> & { member: AuthResponse }) {
  const points = useFeed<{ points_balance: number; redemptions: MerchantRedemption[] }>('/member/points', refresh);
  const code = member.membership?.status === 'active' && member.membership.public_membership_code;
  return (
    <>
      {code ? (
        <>
          <MembershipCardView name={member.user.display_name} membershipCode={code} onPress={() => showCard()} />
          <Pressable accessibilityRole="button" onPress={() => showCard()} {...motion('control')} style={styles.join}>
            <Ionicons name="qr-code-outline" size={18} color={ISLAND.green} />
            <Text style={[TYPO.bodyBold, { color: ISLAND.green }]}>Show cashier QR</Text>
          </Pressable>
        </>
      ) : <Text style={styles.caption}>Your digital card is currently inactive.</Text>}
      {points.status}
      {points.data && (
        <View style={styles.block}>
          <Text style={styles.title}>{points.data.points_balance.toLocaleString()} points</Text>
          {points.data.redemptions.slice(0, 4).map(visit => (
            <View key={visit.id} style={styles.top}>
              <Text style={[styles.caption, { flex: 1 }]}>{visit.merchant_name} · {visit.offer_title}</Text>
              <Text style={styles.link}>+{visit.points_earned}</Text>
            </View>
          ))}
        </View>
      )}

    </>
  );
}

export function AccountScreen({member,alertId,onLogout,onLogin}:Pick<Props,'member'|'alertId'|'onLogout'|'onLogin'>) {
  const desktop=useDesktop();
  const [sounds,setSounds]=React.useState(soundsEnabled);
  return <View style={styles.stack}>
    <Text accessibilityRole="header" style={styles.title}>Profile</Text>
    <View style={desktop?{flexDirection:'row',gap:24}:styles.stack}>
    <View style={[styles.stack, desktop && {flex:1}]}>
    <View style={[styles.block,styles.top]}>
      <Ionicons name="person-circle" size={46} color={ISLAND.green}/>
      <View style={{flex:1}}>
        <Text style={[TYPO.h3,{color:ISLAND.ink}]}>{member?.user.display_name||'Guest'}</Text>
        {member && <Text style={styles.caption}>{member.user.email}</Text>}
      </View>
    </View>

      <Pressable accessibilityRole="switch" accessibilityState={{checked:sounds}} onPress={()=>{changeSounds(!sounds);setSounds(!sounds);}}
        style={[styles.top,{backgroundColor:'white',padding:16,borderRadius:18}]}>
        <Ionicons name={sounds?'volume-medium-outline':'volume-mute-outline'} size={23} color={ISLAND.green}/>
        <Text style={[TYPO.bodyBold,{flex:1,color:ISLAND.ink}]}>Sound effects</Text>
        <Text style={styles.link}>{sounds?'On':'Off'}</Text>
      </Pressable>

    {sounds&&<Pressable accessibilityRole="button" style={styles.join} onPress={()=>void celebrate().catch(()=>{})}>
      <Text style={styles.link}>Preview sound</Text>
    </Pressable>}
    <Pressable accessibilityRole="button" onPress={member?onLogout:onLogin} style={styles.join}>
      <Text style={styles.link}>{member?'Sign out':'Sign in'}</Text>
    </Pressable>
    </View><View style={[styles.stack,desktop && {flex:1.5}]}>
      <Text style={[TYPO.h3,{color:ISLAND.ink}]}>Notifications</Text>
      <NearbySettings/>
      <Inbox key={member?.user.id||'guest'} alertId={alertId} signedIn={!!member}/>
    </View></View>
  </View>;
}

export function ProfileScreen({ member, onLogin, showCard, refresh }: Omit<Props,'onLogout'|'alertId'>) {
  const desktop = useDesktop();
  const promotions = useFeed<{ offers: MerchantOffer[] }>('/merchant/offers', refresh);
  return (
    <View style={styles.stack}>
      <View style={styles.top}>
        <Text accessibilityRole="header" style={styles.title}>Rewards</Text>

      </View>
      <View style={desktop ? {flexDirection:'row', gap:36} : styles.stack}>
      <View style={[styles.stack, desktop && {flex:1}]}>
      <GiftSheet key={member?.user.id || "guest"} member={member} refresh={refresh} onLogin={onLogin} />
      {member ? <Wallet member={member} showCard={showCard} refresh={refresh} /> : (
        <>
          <MembershipCardView onPress={onLogin} />
          <Text style={styles.caption}>Use your digital card to claim merchant offers and collect points at checkout.</Text>
          <Pressable accessibilityRole="button" {...motion('control')} style={styles.join} onPress={onLogin}>
            <Text style={[TYPO.bodyBold, { color: ISLAND.green }]}>Sign in or join free</Text>
          </Pressable>
        </>
      )}
      </View>
      <View style={[styles.stack, desktop && {flex:1}]}>
      <Text style={styles.label}>Member offers</Text>
      {promotions.status}
      {promotions.data && !promotions.data.offers.length && <Text style={styles.caption}>No active offers right now.</Text>}
      <OfferList offers={promotions.data?.offers || []} showCard={showCard} />
      </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  full: { flexGrow: 1, justifyContent: 'space-between', padding: 20, gap: 24, backgroundColor: 'white' },
  center: { alignItems: 'center', justifyContent: 'center', gap: 12, flexGrow: 1 },
  close: { height: 44, width: 44, justifyContent: 'center', alignItems: 'center', backgroundColor: ISLAND.field, borderRadius: 22 },
  logo: { width: 108, height: 44 },
  title: { ...TYPO.h1, color: ISLAND.ink, letterSpacing: -1 },
  label: { ...TYPO.h2, color: ISLAND.ink },
  caption: { ...TYPO.body, color: ISLAND.muted },
  action: { minHeight: 44, justifyContent: 'center' },
  link: { ...TYPO.bodyBold, color: ISLAND.green },
  join: { flexDirection: 'row', gap: 10, backgroundColor: ISLAND.mint, alignItems: 'center', justifyContent: 'center', minHeight: 45, borderRadius: 25 },
  block: { backgroundColor: ISLAND.mint, borderRadius: 18, padding: 16, gap: 9 },
});


export function GiftSheet({member,refresh,onLogin,home}: Pick<Props,'member'|'refresh'|'onLogin'> & {home?:boolean}) {
  const [open,setOpen] = React.useState(false);
  const desktop = useDesktop();
  const [pending,setPending] = React.useState('');
  const [ready,setReady] = React.useState<MemberGift>();
  const close = () => { if(pending)return; setReady(undefined); setOpen(false); setError(''); };
  const [error,setError] = React.useState('');
  const [revision,update] = React.useReducer(n=>n+1,0);
  const campaigns = useFeed<{gifts:WelcomeGift[]}>('/gifts?view=app',refresh+revision);
  const wallet = useFeed<{member_gifts:MemberGift[]}>(member ? '/member-gifts' : null,refresh+revision);
  const issued = (id:string) => wallet.data?.member_gifts.find(v=>v.gift_id===id);
  const gifts = campaigns.data?.gifts.filter(g=>{
    if (!member) return true;
    const voucher = issued(g.id);
    return voucher ? voucher.status==='active' && Date.parse(voucher.expires_at)>Date.now() :
      wallet.data && isGiftEligible(g,member.user.created_at);
  });
  async function claim(id:string) {
    if (!member) { setOpen(false); onLogin(); return; }
    if (pending) return;
    setPending(id);
    setError('');
    try {
      const res = await api.fetch<{member_gift:MemberGift}>('/member-gifts',{method:'POST',body:JSON.stringify({action:'claim',gift_id:id})});
      if (!res.member_gift?.redemption_code) throw new Error('Check your gifts again in a moment.');
      setReady(res.member_gift);
      void celebrate().catch(()=>{});
      update();
    } catch(e) { setError(e instanceof Error ? e.message : 'Please try again.'); }
    finally { setPending(''); }
  }
  if (!gifts?.length) return campaigns.status || wallet.status || null;
  return <>
    {home ? <Pressable accessibilityRole="button" accessibilityLabel="Open welcome gifts" {...motion('tile')} onPress={()=>{update();setOpen(true);}}
      style={{flexDirection:'row',alignItems:'center',gap:14,marginHorizontal:16,marginTop:20,padding:17,backgroundColor:'#063F37',borderRadius:22}}>
      <View style={{backgroundColor:'#FEE7A7',padding:12,borderRadius:16}}><Ionicons name="gift" color="#885013" size={26}/></View>
      <View style={{flex:1,gap:4}}>
        <Text style={[TYPO.caption,{color:'#B7EAD7',letterSpacing:1.3}]}>WELCOME GIFTS</Text>
        <Text numberOfLines={2} style={[TYPO.h3,{color:'white'}]}>{gifts[0].title}</Text>
      </View>
      <Ionicons name="arrow-forward-circle" size={32} color="#E2FA9C"/>
    </Pressable> : <Pressable accessibilityRole="button" {...motion('tile')} onPress={()=>{update(); setOpen(true);}} style={[styles.top,{backgroundColor:'#e4f5ee',borderRadius:18,padding:16,gap:12}]}>
      <View style={{backgroundColor:'white',padding:11,borderRadius:18}}><Ionicons name="gift" size={28} color={ISLAND.green}/></View>
      <View style={{flex:1}}><Text style={styles.link}>Welcome gifts</Text>
        <Text numberOfLines={1} style={styles.caption}>{gifts[0].title}{gifts.length>1 ? ' +'+(gifts.length-1) : ''}</Text></View>
      <Ionicons name="chevron-forward" size={18} color={ISLAND.green}/>
    </Pressable>}
    <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
      <View style={{flex:1,justifyContent:desktop?'center':'flex-end',alignItems:'center',backgroundColor:'#062d2988'}}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Dismiss" onPress={close}/>
        <View style={{width:'100%',maxWidth:480,maxHeight:'85%',backgroundColor:'white',borderRadius:desktop?28:0,borderTopLeftRadius:28,borderTopRightRadius:28,padding:22,paddingBottom:38}}>
          {home && !ready && <Image source={require('../../assets/editorial/island-cove.png')} style={{width:'100%',height:112,borderRadius:20,marginBottom:12}}/>}
          <View style={styles.top}><Text style={[styles.title,{flex:1}]}>Welcome gifts</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close gifts" onPress={close} style={styles.close}><Ionicons name="close" size={22}/></Pressable>
          </View>
          <ScrollView contentContainerStyle={{gap:14,paddingTop:16}}>
            {gifts.filter(g=>!ready || ready.gift_id===g.id).map(g=>{
              const v=ready || issued(g.id);
              return <View key={g.id} style={styles.block}>
                {ready ? <Celebration /> : <Ionicons name="gift" size={30} color={ISLAND.green}/>}
                <Text style={styles.label}>{g.title}</Text>
                <Text style={styles.caption}>{g.description}</Text>
                {ready && v ? <>
                  <View style={{backgroundColor:'white',padding:16,borderRadius:14,alignItems:'center',gap:6}}>
                    <Text style={styles.caption}>Show this code to redeem</Text>
                    <Text selectable style={[TYPO.cardMono,{color:ISLAND.green,fontSize:20}]}>{v.redemption_code}</Text>
                  </View>
                  <Text style={styles.caption}>{g.redemption_instructions}</Text>
                  <Text style={styles.caption}>Valid until {formatILCDate(v.expires_at,true)}</Text>
                  <Pressable accessibilityRole="button" style={[styles.join,{backgroundColor:ISLAND.green}]} onPress={close}><Text style={[TYPO.bodyBold,{color:'white'}]}>Done</Text></Pressable>
                </> : <>
                  <Text style={styles.caption}>{v ? 'Valid until '+formatILCDate(v.expires_at,true) : (g.new_member_only ? 'New members' : 'All members')+' · Valid for '+g.validity_days+' days'}</Text>
                  <Pressable disabled={!!pending} accessibilityRole="button" onPress={()=>{if(v){setReady(v);void celebrate().catch(()=>{});}else void claim(g.id);}}
                    {...motion('pill')} style={[styles.join,{backgroundColor:ISLAND.green,opacity:pending?.length ? .7 : 1}]}>
                    <Ionicons name="ticket-outline" size={20} color="white"/>
                    <Text style={[TYPO.bodyBold,{color:'white'}]}>{pending===g.id?'Claiming…':v?'Reveal gift code':member?'Claim gift':'Sign in or join free'}</Text>
                  </Pressable>
                </>}
              </View>;
            })}
            {!!error && <Text accessibilityRole="alert">{error}</Text>}
          </ScrollView>
        </View>
      </View>
    </Modal>
  </>;
}
