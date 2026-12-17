import {useDesktop} from '../components/WebMotion';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatILCDate, LocationHierarchyResponse, validatePartnerApplicationInput } from '@ilc/shared';
import { ISLAND, TYPO } from '../constants/uiTokens';
import { useFeed } from '../components/Offers';
import { vodService } from '../services/vod';

const BUSINESS_CATEGORIES = [
  'Hotel / Resort',
  'Restaurant / Café',
  'Tour Operator / Travel',
  'Local Artisan / Retail',
  'Wellness & Spa',
  'Events & Entertainment',
  'Other Local Business',
];


const fields = {
  business_name: '', business_category: '', business_description: '', business_address: '',
  region_id: '', province_id: '', city_id: '', region_name: '', province_name: '', city_name: '',
  owner_representative: '', email: '', contact_number: '', social_url: '', website_url: '',
};
type Field = keyof typeof fields;
const stages = ['Your business', 'Where to find you', 'Contact & review'];
const steps = [
  ['business_name', 'business_category', 'business_description', 'social_url', 'website_url'],
  ['region_id', 'province_id', 'city_id', 'business_address'],
  ['owner_representative', 'email', 'contact_number'],
];

export function MerchantApplication({ onDone, onStep, hotel }: { hotel?:boolean; onDone: () => void; onStep: () => void }) {
  const [form, setForm] = useState(hotel ? {...fields,business_category:"Hotel / Resort"} : fields);
  const desktop=useDesktop();
  const [step, setStep] = useState(0);
  const [query, setQuery] = useState('');
  const [custom, setCustom] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [receipt, setReceipt] = useState<{id: string; created_at: string}>();
  const locations = useFeed<LocationHierarchyResponse>('/locations');
  const cities = (locations.data?.cities || []).map(city => ({
    city, province: locations.data?.provinces.find(p => p.id === city.province_id)?.name || '',
    region: locations.data?.regions.find(r => r.id === city.region_id)?.name || '',
  })).filter(place => [place.city.name, place.province, place.region].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const change = (key: Field, value: string) => {
    setForm(prev => ({ ...prev, [key]: value }));
    setErrors(prev => ({ ...prev, [key.replace('_name', '_id')]: '', [key]: '', general: '' }));
  };
  const go = (index: number) => { setStep(index); setErrors({}); onStep(); };
  const next = async () => {
    if (pending) return;
    const result = validatePartnerApplicationInput(form);
    const first = steps.findIndex((keys, index) => index <= step && keys.some(k => result.errors[k]));
    if (first >= 0) {
      setStep(first); setErrors(result.errors); onStep(); return;
    }
    if (step < 2) return go(step + 1);
    setPending(true);
    try {
      const response = await vodService.submitPartnerApplication({ ...form, email: form.email.trim().toLowerCase() });
      setReceipt(response.application);
      onStep();
    } catch (e) {
      setErrors({ general: e instanceof Error ? e.message : 'Unable to submit. Please try again.' });
    } finally { setPending(false); }
  };
  const warning = (key: string) => errors[key] ? <Text accessibilityRole="alert" style={styles.error}>{errors[key]}</Text> : null;
  const field = (key: Field, label: string, hint: string, keyboardType: 'default' | 'email-address' | 'phone-pad' | 'url' = 'default') => {
    const multiline = key === 'business_description';
    const errorKey = ['region_name', 'province_name', 'city_name'].includes(key) ? key.replace('_name','_id') : key;
    return <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholder={hint} placeholderTextColor={ISLAND.muted}
        style={[styles.input, multiline && styles.description, !!errors[errorKey] && styles.invalid]}
        value={form[key]} onChangeText={value => change(key, value)} editable={!pending}
        autoCapitalize={keyboardType === 'default' ? 'sentences' : 'none'} autoCorrect={multiline}
        keyboardType={keyboardType} multiline={multiline} maxLength={multiline ? 2000 : 255} />
      {warning(errorKey)}
    </View>;
  };
  const clearPlace = (manual: boolean) => {
    setForm({ ...form, region_id: '', province_id: '', city_id: '', region_name: '', province_name: '', city_name: '' });
    setQuery(''); setCustom(manual); setErrors({});
  };
  const place = [form.city_name, form.province_name, form.region_name].filter(Boolean).join(', ');
  if (receipt) return <View style={styles.stack}>
    <Ionicons name="checkmark-circle" color={ISLAND.green} size={54} />
    <Text style={styles.title}>Application received</Text>
    <Text style={styles.copy}>ILC will review {form.business_name}. Once approved, our team will email your merchant login to {form.email.trim()}.</Text>
    <View style={styles.summary}>
      <Text style={styles.label}>{formatILCDate(receipt.created_at, true)}</Text>
      <Text selectable style={styles.copy}>Reference {receipt.id}</Text>
    </View>
    <Pressable accessibilityRole="button" style={styles.next} onPress={onDone}><Text style={styles.white}>{hotel?'Back to bookings':'Back to merchants'}</Text></Pressable>
  </View>;

  return <View style={[styles.stack, desktop && {flexDirection:'row',alignItems:'flex-start',gap:48}]}>
    <View style={[styles.stack,{paddingBottom:0},desktop && {flex:2,padding:24,backgroundColor:ISLAND.mint,borderRadius:24}]}>
    <View style={styles.row}>{stages.map((name,i) => <View key={name} style={[styles.bar, i <= step && styles.filled]} />)}</View>
    <View style={styles.group}>
      <Text style={styles.link}>{hotel?'Hotel application':'Merchant application'} · {step + 1} of 3</Text>
      <Text accessibilityRole="header" style={styles.title}>{stages[step]}</Text>
      <Text style={styles.copy}>{[
        hotel?'Share your property details and official website so travelers can check availability directly.':'Introduce your business to Island Living viewers.',
        'Help viewers discover you in their area.',
        'Your business email will be your dashboard login. After approval, the ILC team will send access details to this address.',
      ][step]}</Text>
    </View>
    </View><View style={[styles.stack,desktop && {flex:3}]}>
    {step === 0 && <>
      {field('business_name', 'Business name', 'As shown on your storefront')}
      <View style={styles.group}>
        <Text style={styles.label}>Category</Text>
        <View style={styles.choices}>{BUSINESS_CATEGORIES.map(name => {
          const active = name === form.business_category;
          return <Pressable key={name} accessibilityRole="button" accessibilityState={{ selected: active }}
            style={[styles.chip, active && styles.filled]} onPress={() => change('business_category',name)}>
            <Text style={[styles.choice, active && { color: 'white' }]}>{name}</Text>
          </Pressable>;
        })}</View>
        {warning('business_category')}
      </View>
      {field('business_description','About your business','What makes a visit special? At least 15 characters.')}
      {field('social_url','Social page (optional)','https://instagram.com/…','url')}
      {field('website_url','Website (optional)','https://…','url')}
    </>}
    {step === 1 && <>
      {custom ? <>
        {field('region_name','Region','Region name')}
        {field('province_name','Province or district','Province or district')}
        {field('city_name','City or municipality','City or municipality')}
        <Text style={styles.copy}>New locations need ILC review before they appear in Explore.</Text>
      </> : form.city_id ? <View style={styles.summary}>
        <Text style={styles.label}>{place}</Text>
        <Pressable accessibilityRole="button" onPress={() => clearPlace(false)}><Text style={styles.link}>Change location</Text></Pressable>
      </View> : <View style={styles.group}>
        <Text style={styles.label}>City or municipality</Text>
        <TextInput accessibilityLabel="Find city" value={query} onChangeText={setQuery} style={styles.input} placeholder="Search by city, province or region" placeholderTextColor={ISLAND.muted} />
        {locations.status}
        {cities.slice(0,6).map(({ city, province, region }) => <Pressable key={city.id} accessibilityRole="button"
          style={styles.city} onPress={() => {
            setForm({ ...form, city_id: city.id, city_name: city.name, province_id: city.province_id, region_id: city.region_id, province_name: province, region_name: region });
            setErrors({});
          }}>
          <View style={{flex:1}}><Text style={styles.label}>{city.name}</Text><Text style={styles.copy}>{province} · {region}</Text></View>
          <Ionicons name="chevron-forward" size={17} color={ISLAND.blue} />
        </Pressable>)}
        {!locations.status && !cities.length && <Text style={styles.copy}>No matching places yet.</Text>}
        {warning('city_id')}
      </View>}
      {!form.city_id && <Pressable accessibilityRole="button" onPress={() => clearPlace(!custom)}>
        <Text style={styles.link}>{custom ? 'Search listed locations' : 'My area isn’t listed'}</Text>
      </Pressable>}
      {field('business_address','Street address','Building, street and barangay')}
    </>}
    {step === 2 && <>
      {field('owner_representative','Owner or representative','Full name')}
      {field('email','Business email','you@business.com','email-address')}
      {field('contact_number','Contact number','+63 9…','phone-pad')}
      <View style={styles.summary}>
        <Text style={styles.label}>{form.business_name}</Text>
        <Text style={styles.copy}>{form.business_category}</Text>
        <Text style={styles.copy}>{form.business_description}</Text>
        <Text style={styles.copy}>{form.business_address}, {place}</Text>
        <Pressable disabled={pending} accessibilityRole="button" onPress={() => go(0)}><Text style={styles.link}>Edit business details</Text></Pressable>
      </View>
    </>}
    {warning('general')}
    <View style={styles.row}>
      {step > 0 && <Pressable accessibilityRole="button" disabled={pending} onPress={() => go(step-1)} style={styles.back}><Text style={styles.link}>Back</Text></Pressable>}
      <Pressable accessibilityRole="button" disabled={pending} style={styles.next} onPress={next}>
        {pending ? <ActivityIndicator color="white" /> : <Text style={styles.white}>{step === 2 ? 'Submit application' : 'Continue'}</Text>}
      </Pressable>
    </View>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  stack: { gap: 19, paddingBottom: 28 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  bar: { height: 4, borderRadius: 3, backgroundColor: '#DCE8E6', flex: 1 },
  group: { gap: 7 },
  title: { ...TYPO.h1, letterSpacing: -0.8, color: ISLAND.ink },
  copy: { ...TYPO.subhead, color: ISLAND.muted },
  label: { ...TYPO.bodyBold, color: ISLAND.ink },
  input: { ...TYPO.body, fontSize: 16, color: ISLAND.ink, minHeight: 50, borderWidth: 1, borderColor: '#DBE6E5', borderRadius: 15, backgroundColor:'white', paddingHorizontal: 14 },
  description: { minHeight: 100, textAlignVertical:'top', paddingTop: 13 },
  choices: { flexDirection:'row', flexWrap:'wrap', gap: 7 },
  chip: { paddingHorizontal: 12, minHeight: 44, justifyContent: 'center', borderRadius: 22, backgroundColor: '#E5EFEE' },
  filled: { backgroundColor: ISLAND.green },
  choice: { ...TYPO.footnote, color: ISLAND.ink, fontWeight:'600' },
  city: { flexDirection:'row', gap: 10, alignItems:'center', padding: 13, borderRadius: 14, backgroundColor:'white' },
  summary: { borderRadius: 18, backgroundColor:'white', padding: 18, gap: 8 },
  link: { ...TYPO.bodyBold, color: ISLAND.blue, paddingVertical: 5 },
  error: { ...TYPO.footnote, color: '#AA2337' },
  invalid: { borderColor: '#BE3848' },
  next: { flexGrow: 1, borderRadius: 28, minHeight: 52, backgroundColor: ISLAND.green, alignItems:'center', justifyContent:'center' },
  white: { ...TYPO.h3, color:'white' },
  back: { padding: 14 },
});
