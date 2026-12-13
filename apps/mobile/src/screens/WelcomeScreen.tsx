import React, { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { validateAuthInput } from '@ilc/shared';
import { ISLAND, TYPO } from '../constants/uiTokens';
import { authService, AuthResponse } from '../services/auth';
import { api } from '../services/api';

interface Props {
  welcome: boolean;
  onDismiss: () => void;
  onSuccess: (data: AuthResponse) => void;
}

export function WelcomeScreen({ welcome, onDismiss, onSuccess }: Props) {
  const { width, height } = useWindowDimensions();
  const heroHeight = Math.min(540, width, Math.max(208, height - 310));
  const [intro, setIntro] = useState(welcome);
  const [create, setCreate] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function submit() {
    if (pending) return;
    const address = email.trim().toLowerCase();
    const result = validateAuthInput({ email: address, password, display_name: create ? name.trim() : undefined });
    if (!result.valid) return setError(Object.values(result.errors)[0]);
    setPending(true);
    setError('');
    try {
      const data = create ? await authService.register(address, password, name.trim()) : await authService.login(address, password);
      if (!data.success || !data.token || data.user.role !== 'member') {
        api.setToken(null);
        setError('Use a viewer account here. Business accounts sign in on the merchant dashboard.');
        return;
      }
      onSuccess(data);
    } catch (err) {
      setError(err instanceof TypeError ? 'Can’t reach Island Living. Check your connection and try again.' :
        err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setPending(false);
    }
  }

  if (intro) return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.intro}>
      <View style={[styles.hero, { height: heroHeight }]}>
        <Image source={require('../../assets/editorial/negros-oriental-turtle.jpg')}
          style={{ width: '100%', height: '100%' }} resizeMode="cover" accessibilityLabel="Island Living Channel" />
      </View>
      <View style={styles.panel}>
        <Text style={[styles.headline, width < 360 && { fontSize: 26, lineHeight: 31 }]} accessibilityRole="header">Island Living,{ '\n' }now on your phone.</Text>
        <Text style={styles.copy}>Watch stories from across the Philippines, find local favorites and earn rewards with your digital card.</Text>
        <Pressable accessibilityRole="button" style={styles.primary} onPress={() => setIntro(false)}>
          <Text style={styles.primaryText}>Get started</Text>
          <Ionicons name="arrow-forward-circle" color="white" size={32} style={styles.arrow} />
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onDismiss} style={styles.secondary}>
          <Text style={styles.link}>Explore as a guest</Text>
        </Pressable>
        <Text style={styles.credit}>Photo courtesy of Negros Oriental Provincial Tourism Board</Text>
      </View>
    </ScrollView>
  );

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form} showsVerticalScrollIndicator={false}>
        <View style={styles.row}>
          <Image source={require('../../assets/brand/ilc-light.png')} style={styles.logo} resizeMode="contain" accessibilityLabel="Island Living Channel" />
          <Pressable accessibilityRole="button" disabled={pending} accessibilityLabel="Close sign in" onPress={onDismiss} style={styles.close}>
            <Ionicons name="close" size={23} color={ISLAND.ink} />
          </Pressable>
        </View>
        <Image source={require('../../assets/editorial/island-cove.png')} style={styles.cover} />
        <Text accessibilityRole="header" style={styles.title}>{create ? 'Join Island Living' : 'Welcome back'}</Text>
        <Text style={[TYPO.subhead, { color: ISLAND.muted }]}>
          {create ? 'Create your free account to get a digital card.' : 'Sign in to see your digital card, points and rewards.'}
        </Text>
        {create && <TextInput style={styles.input} placeholder="Full name" accessibilityLabel="Full name" autoComplete="name"
          placeholderTextColor={ISLAND.muted} value={name} onChangeText={setName} maxLength={80} />}
        <TextInput style={styles.input} accessibilityLabel="Email address" placeholder="Email address" placeholderTextColor={ISLAND.muted}
          autoCapitalize="none" keyboardType="email-address" autoComplete="email" autoCorrect={false} value={email} onChangeText={setEmail} />
        <TextInput style={styles.input} accessibilityLabel="Password" placeholder={create ? 'Password (6 or more characters)' : 'Password'}
          placeholderTextColor={ISLAND.muted} secureTextEntry autoComplete={create ? 'new-password' : 'current-password'}
          value={password} onChangeText={setPassword} onSubmitEditing={submit} />
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        <Pressable accessibilityRole="button" disabled={pending} style={styles.primary} onPress={submit}>
          <Text style={styles.primaryText}>{pending ? 'Please wait…' : create ? 'Create account' : 'Sign in'}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={pending} style={styles.secondary}
          onPress={() => { setCreate(!create); setError(''); setPassword(''); }}>
          <Text style={styles.link}>{create ? 'Already a member? Sign in' : 'Create a free account'}</Text>
        </Pressable>
        {welcome && <Pressable accessibilityRole="button" disabled={pending} style={styles.secondary} onPress={onDismiss}>
          <Text style={[TYPO.bodyMedium, { color: ISLAND.muted }]}>Explore as a guest</Text>
        </Pressable>}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'white' },
  intro: { flexGrow: 1, backgroundColor: 'white' },
  hero: { width: '100%', overflow: 'hidden' },
  panel: { marginTop: -35, padding: 24, paddingBottom: 16, backgroundColor: 'white', borderTopLeftRadius: 34,
    borderTopRightRadius: 34, flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  headline: { ...TYPO.h1, fontSize: 31, lineHeight: 36, letterSpacing: -1.15, textAlign: 'center', color: ISLAND.ink },
  copy: { ...TYPO.subhead, maxWidth: 315, textAlign: 'center', color: ISLAND.muted, marginTop: 14, marginBottom: 22 },
  primary: { minHeight: 54, width: '100%', borderRadius: 30, backgroundColor: ISLAND.green, alignItems: 'center', justifyContent: 'center' },
  primaryText: { ...TYPO.h3, color: 'white', fontWeight: '700' },
  arrow: { position: 'absolute', right: 12 },
  secondary: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  link: { ...TYPO.bodyBold, color: ISLAND.green },
  credit: { ...TYPO.footnote, color: ISLAND.muted, fontSize: 11, lineHeight: 14, textAlign: 'center', marginTop: 8 },
  form: { padding: 22, gap: 12, paddingBottom: 40 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  logo: { width: 123, height: 50 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: ISLAND.field, justifyContent: 'center', alignItems: 'center' },
  cover: { width: '100%', height: 148, borderRadius: 22, marginVertical: 6 },
  title: { ...TYPO.h1, color: ISLAND.ink, letterSpacing: -1 },
  input: { ...TYPO.body, fontSize: 16, color: ISLAND.ink, paddingHorizontal: 16, minHeight: 52, backgroundColor: ISLAND.field, borderRadius: 16 },
  error: { ...TYPO.bodyMedium, color: '#B0202B' },
});
