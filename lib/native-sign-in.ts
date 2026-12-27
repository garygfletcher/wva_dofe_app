import { Platform } from 'react-native';
import * as Apple from 'expo-apple-authentication';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { openAuthSessionAsync } from 'expo-web-browser';
import { API_BASE_URL } from './api';
import type { AuthSession } from './auth';

export type Pending = {
  step: 'register' | 'link' | 'code';
  ticket: string;
  email: string;
  name: string;
  fixed: boolean;
};
export type Result = AuthSession | Pending;
export class MemberError extends Error {}

export async function request<T>(
  action: string,
  body: Record<string, unknown> = {},
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch(API_BASE_URL + '/login/' + action, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      redirect: 'error',
      signal: controller.signal,
    });
    if (response.status === 429)
      throw new MemberError(
        'Too many attempts. Please wait a few minutes and try again.',
      );
    if (response.status >= 500)
      throw new MemberError(
        'The membership service is temporarily unavailable.',
      );
    const data = await response.json();
    if (!response.ok)
      throw new MemberError(
        Object.values<string[]>(data.errors ?? {})[0]?.[0] ??
          data.message ??
          'Please try again.',
      );
    return data;
  } finally {
    clearTimeout(timer);
  }
}

if (Platform.OS !== 'web') {
  GoogleSignin.configure({
    webClientId:
      '745584339215-75sos188lj1nnpb3elhe6dm4dcd5gllg.apps.googleusercontent.com',
    iosClientId:
      '745584339215-8vdidkom3608ef2b11s61kbt4huo5q6l.apps.googleusercontent.com',
  });
}

export async function identify(
  provider: 'apple' | 'google',
): Promise<Result | null> {
  if (provider === 'google') {
    if (Platform.OS === 'android')
      await GoogleSignin.hasPlayServices({
        showPlayServicesUpdateDialog: true,
      });
    if (GoogleSignin.hasPreviousSignIn()) await GoogleSignin.signOut();
    const result = await GoogleSignin.signIn();
    if (result.type !== 'success') return null;
    if (!result.data.idToken)
      throw new MemberError(
        'Google did not return a sign-in token. Please try again.',
      );
    return request<Result>('native/identify', {
      provider,
      credential: result.data.idToken,
    });
  }
  if (Platform.OS === 'ios') {
    const { nonce } = await request<{ nonce: string }>('native/nonce');
    const result = await Apple.signInAsync({
      nonce,
      requestedScopes: [
        Apple.AppleAuthenticationScope.FULL_NAME,
        Apple.AppleAuthenticationScope.EMAIL,
      ],
    });
    if (!result.identityToken)
      throw new MemberError('Apple could not verify this account.');
    return request<Result>('native/identify', {
      provider,
      nonce,
      credential: result.identityToken,
      name: [result.fullName?.givenName, result.fullName?.familyName]
        .filter(Boolean)
        .join(' '),
    });
  }
  // Apple offers no Android system sign-in sheet. Return to native UI using the proof-bound handoff.
  const { challenge, verifier } = await request<{
    challenge: string;
    verifier: string;
  }>('start', { provider, native: true });
  const callback = 'thewartimevesselsassociation://login';
  const result = await openAuthSessionAsync(
    new URL('/login/app?app=' + encodeURIComponent(challenge), API_BASE_URL)
      .href,
    callback,
  );
  if (result.type !== 'success') return null;
  if (!result.url.startsWith(callback + '?'))
    throw new MemberError('Unexpected sign-in response.');
  return request<Result>('exchange', {
    verifier,
    code: new URL(result.url).searchParams.get('code'),
  });
}
