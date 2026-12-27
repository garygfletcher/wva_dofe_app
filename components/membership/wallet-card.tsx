import { Ionicons } from '@expo/vector-icons';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/contexts/auth-context';
import { googleWalletAvailable, googleWalletUrl, fetchMembershipPass, MembershipWalletError } from '@/lib/membership-wallet';

const wallet = Platform.OS === 'ios'
  ? requireOptionalNativeModule<{ addPass(base64: string): Promise<boolean> }>('WvaWallet') : null;

export async function presentMembershipPass(token: string): Promise<boolean> {
  if (!wallet) throw new Error('Please install the latest iPhone app to add your membership card to Apple Wallet.');
  return wallet.addPass(await fetchMembershipPass(token));
}

export default function WalletCard() {
  const { session, logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const active = useRef(false);
  const android = Platform.OS === 'android';
  const [ready, setReady] = useState<boolean | null>(null);
  const [retry, setRetry] = useState(0);
  const [failed, setFailed] = useState(false);
  const token = session?.token;
  useEffect(() => {
    setReady(null); setFailed(false);
    if (!android || !token) return;
    let current = true;
    googleWalletAvailable(token).then(value => { if (current) setReady(value); }).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [android, token, retry]);
  if (session && android && failed) return <View style={styles.card}>
    <Text style={styles.heading}>Your WVA membership</Text>
    <Text style={styles.description}>Couldn’t connect to Google Wallet.</Text>
    <Pressable accessibilityRole="button" style={styles.button} onPress={() => setRetry(n => n + 1)}>
      <Text style={styles.buttonText}>Try again</Text>
    </Pressable>
  </View>;
  if (!session || (Platform.OS !== 'ios' && !(android && ready))) return null;
  const add = async () => {
    if (active.current) return;
    active.current = true; setBusy(true);
    try {
      if (android) {
        await Linking.openURL(await googleWalletUrl(session.token));
        return;
      }
      const added = await presentMembershipPass(session.token);
      if (added) Alert.alert('Membership card ready', 'Your WVA membership card is available in Apple Wallet.');
    } catch (error) {
      if (error instanceof MembershipWalletError && error.status === 401) await logout();
      Alert.alert(android ? 'Google Wallet' : 'Apple Wallet', error instanceof MembershipWalletError || (!android && error instanceof Error) ? error.message : 'Unable to open your membership card. Please try again.');
    } finally { active.current = false; setBusy(false); }
  };
  return <View style={styles.card}>
    <Text style={styles.heading}>Your WVA membership</Text>
    <Text style={styles.name}>{session.user.name}</Text>
    <Text style={styles.description}>Keep your membership ID {android ? 'in Google Wallet.' : 'on your iPhone or Apple Watch.'}</Text>
    {android ?
    <Pressable accessibilityRole="button" accessibilityLabel="Add to Google Wallet" accessibilityState={{ busy, disabled: busy }} disabled={busy} onPress={() => void add()} style={[{alignItems:'center'}, busy && styles.disabled]}>
      <Image source={require('../../assets/images/add-to-google-wallet.png')} resizeMode="contain" style={{width: '100%', maxWidth: 283, aspectRatio: 283 / 50}} />
    </Pressable> :
    <Pressable accessibilityRole="button" accessibilityLabel="Add membership card to Apple Wallet" accessibilityState={{ busy, disabled: busy }} disabled={busy} onPress={() => void add()} style={[styles.button, busy && styles.disabled]}>
      {busy ? <ActivityIndicator color="#fff" /> : <Ionicons name="wallet-outline" size={25} color="#fff" />}
      <Text style={styles.buttonText}>{busy ? 'Opening your membership card…' : 'Add to Apple Wallet'}</Text>
    </Pressable>}
  </View>;
}
const styles = StyleSheet.create({
  card: { backgroundColor: '#102a43', borderRadius: 16, padding: 20, gap: 10 },
  heading: { color: '#ddbb76', fontWeight: '700', fontSize: 19 },
  name: { color: '#fff', fontSize: 18, fontWeight: '600' },
  description: { color: '#e2e8f0', fontSize: 15, lineHeight: 22 },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#000', borderRadius: 8, padding: 14, minHeight: 48 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600', flexShrink: 1 },
  disabled: { opacity: 0.6 },
});
