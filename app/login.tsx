import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { openAuthSessionAsync } from 'expo-web-browser';
import { API_BASE_URL } from '@/lib/api';
import { saveAuthSession } from '@/lib/auth';
import { ChronicleFonts } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';

export default function LoginScreen() {
  const router = useRouter();
  const { authLoading, isAuthenticated, login, refreshSession } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isAuthenticated) {
      router.replace('/(tabs)');
    }
  }, [isAuthenticated, router]);

  const [providers, setProviders] = useState<string[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    fetch(API_BASE_URL + '/login/providers', { signal: controller.signal })
      .then(response => response.json())
      .then(data => { if (Array.isArray(data.providers)) setProviders(data.providers); })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const signInWith = async (provider: string) => {
    setSubmitting(true);
    setError('');
    try {
      const post = async (step: string, payload: Record<string, string>) => {
        const response = await fetch(API_BASE_URL + '/login/' + step, {
          method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!response.ok) throw new Error();
        return response.json();
      };
      const { challenge, verifier } = await post('start', { provider });
      const callback = 'thewartimevesselsassociation://login';
      const result = await openAuthSessionAsync(
        new URL('/login/app?app=' + encodeURIComponent(challenge), API_BASE_URL).href,
        callback, { preferEphemeralSession: true },
      );
      if (result.type !== 'success') return;
      if (!result.url.startsWith(callback + '?')) throw new Error();
      const code = new URL(result.url).searchParams.get('code');
      if (!code) throw new Error();
      const session = await post('exchange', { verifier, code });
      if (!session.user?.id || !session.token) throw new Error();
      await saveAuthSession(session);
      await refreshSession();
    } catch {
      setError('Sign-in failed. Please try again or use your WVA password.');
    } finally {
      setSubmitting(false);
    }
  };

  const onLogin = async () => {
    if (!email.trim() || !password.trim()) {
      setError('Please enter email and password.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      await login({
        email: email.trim(),
        password,
      });
      router.replace('/(tabs)');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log in.');
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading) {
    return (
      <SafeAreaView style={styles.loadingWrap}>
        <ActivityIndicator size="large" color="#2b1f12" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView
        behavior={Platform.select({ ios: 'padding', android: undefined })}
        style={styles.keyboardWrap}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.title}>WVA Sea Skills Login</Text>
          <Text style={styles.subtitle}>Sign in with your WVA account</Text>
          {['google', 'apple'].filter(provider => providers.includes(provider)).map(provider => (
            <Pressable key={provider} accessibilityRole="button" disabled={submitting}
              onPress={() => signInWith(provider)}
              style={[styles.button, { backgroundColor: provider === 'apple' ? '#000' : '#fff' }]}>
              <Text style={{ color: provider === 'apple' ? '#fff' : '#111', fontSize: 17, fontWeight: '600' }}>
                Sign in with {provider === 'apple' ? 'Apple' : 'Google'}
              </Text>
            </Pressable>
          ))}

          <Text style={styles.label}>Email</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            autoComplete="email"
            style={styles.input}
            placeholder="student@wartimevessels.org"
            editable={!submitting}
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            textContentType="password"
            autoComplete="password"
            style={styles.input}
            placeholder="Password"
            editable={!submitting}
          />

          {!!error && <Text style={styles.error}>{error}</Text>}

          <Pressable
            style={[styles.button, submitting && styles.buttonDisabled]}
            onPress={onLogin}
            accessibilityRole="button"
            accessibilityLabel="Sign in to your account"
            disabled={submitting}>
            <Text style={styles.buttonText}>{submitting ? 'Signing in...' : 'Sign in'}</Text>
          </Pressable>
        </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#e8dbc0',
    justifyContent: 'center',
    padding: 16,
  },
  keyboardWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e8dbc0',
  },
  card: {
    borderWidth: 2,
    borderColor: '#2b1f12',
    backgroundColor: '#f3ead6',
    padding: 16,
    gap: 10,
  },
  title: {
    color: '#2b1f12',
    fontFamily: ChronicleFonts.headingBlack,
    fontSize: 30,
    textAlign: 'center',
  },
  subtitle: {
    color: '#6b5a46',
    fontFamily: ChronicleFonts.headingItalic,
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 6,
  },
  label: {
    color: '#2b1f12',
    fontFamily: ChronicleFonts.bodySemiBold,
    fontSize: 15,
  },
  input: {
    borderWidth: 2,
    borderColor: '#2b1f12',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 10,
    backgroundColor: 'rgba(255,255,255,0.85)',
    color: '#2b1f12',
    fontFamily: ChronicleFonts.body,
    fontSize: 16,
  },
  error: {
    color: '#8b0000',
    fontFamily: ChronicleFonts.bodySemiBold,
    fontSize: 14,
  },
  button: {
    marginTop: 8,
    borderWidth: 2,
    borderColor: '#2b1f12',
    backgroundColor: 'rgba(236,198,110,0.9)',
    borderRadius: 6,
    paddingVertical: 12,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#2b1f12',
    fontFamily: ChronicleFonts.bodySemiBold,
    fontSize: 14,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
});
