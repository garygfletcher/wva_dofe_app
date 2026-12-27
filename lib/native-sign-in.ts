import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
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
  appleRegistration?: boolean;
  appleCheck?: {
    claim: 'missing' | 'empty' | 'invalid' | 'unverified' | 'verified';
    receivedName: boolean;
  };
  diagnostics?: string[];
  debugResponse?: string;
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

const appleDraftKey = 'wva.apple.registration';
export async function clearAppleDraft() {
  if (Platform.OS === 'ios') {
    await SecureStore.deleteItemAsync(appleDraftKey).catch(() => {});
  }
}

// Preserve field names and blank values. Only explicitly safe values may be displayed.
function debugFields(data: object): unknown {
  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => {
      if (value === null || value === '' || typeof value === 'boolean')
        return [key, value];
      if (value === undefined) return [key, '[undefined]'];
      if (Array.isArray(value)) return [key, value.map(() => '[redacted]')];
      if (typeof value === 'object') return [key, debugFields(value)];
      if (key === 'step' && value === 'register') return [key, value];
      if (
        key === 'claim' &&
        ['missing', 'empty', 'invalid', 'unverified', 'verified'].includes(
          value,
        )
      )
        return [key, value];
      if (key === 'realUserStatus' && [0, 1, 2].includes(value))
        return [key, value];
      if (
        ['email_verified', 'is_private_email', 'nonce_supported'].includes(
          key,
        ) &&
        ['true', 'false'].includes(value)
      )
        return [key, value];
      if (
        ['iss', 'aud'].includes(key) &&
        [
          'https://appleid.apple.com',
          'com.gary.fletcher.icon.The-Wartime-Vessels-Association',
        ].includes(value)
      )
        return [key, value];
      return [key, '[redacted]'];
    }),
  );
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
    // Apple can omit both fields after first consent, even if registration
    // was interrupted. Keep only the latest Apple profile on this device.
    const key = appleDraftKey;
    let name = [
      result.fullName?.givenName,
      result.fullName?.middleName,
      result.fullName?.familyName,
    ]
      .filter(Boolean)
      .join(' ')
      .trim();
    let email = result.email?.trim() || '';
    const appleName = Boolean(name);
    const appleEmail = Boolean(email);
    if (result.user) {
      try {
        const previous = JSON.parse(
          (await SecureStore.getItemAsync(key)) || 'null',
        );
        const reuse =
          previous?.user === result.user && previous.expires > Date.now();
        if (reuse) {
          name ||= previous.name || '';
          email ||= previous.email || '';
        }
        if (name || email) {
          await SecureStore.setItemAsync(
            key,
            JSON.stringify({
              user: result.user,
              name,
              email,
              expires: reuse ? previous.expires : Date.now() + 86400000,
            }),
            { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY },
          );
        } else if (previous) {
          await SecureStore.deleteItemAsync(key);
        }
      } catch {
        // Keychain availability must never block authentication.
      }
    }
    const response = await request<Result>('native/identify', {
      provider,
      nonce,
      credential: result.identityToken,
      field_check: true,
      name,
    });
    if ('token' in response) {
      await clearAppleDraft();
      return response;
    }
    if (response.step !== 'register') return response;
    const scopes = result as typeof result & {
      wvaRequestedName?: boolean;
      wvaRequestedEmail?: boolean;
      wvaGrantedName?: boolean;
      wvaGrantedEmail?: boolean;
    };
    const check = response.appleCheck;
    const claim =
      check &&
      ['missing', 'empty', 'invalid', 'unverified', 'verified'].includes(
        check.claim,
      )
        ? check.claim
        : 'unknown';
    const present = (value: unknown) => (value ? 'yes' : 'no');
    const pair = (label: string, n: unknown, e: unknown) =>
      label + ' — name ' + present(n) + ', email ' + present(e);
    const flag = (value?: boolean) =>
      typeof value === 'boolean' ? present(value) : 'unknown';
    // Only the server can mark an email as verified. A local hint stays editable.
    return {
      ...response,
      appleRegistration: true,
      debugResponse: JSON.stringify(
        {
          appleCredential: debugFields(result),
          wvaResponse: debugFields(response),
        },
        null,
        2,
      ),
      diagnostics: [
        'iOS requested — name ' +
          flag(scopes.wvaRequestedName) +
          ', email ' +
          flag(scopes.wvaRequestedEmail),
        'Apple authorised this time — name ' +
          flag(scopes.wvaGrantedName) +
          ', email ' +
          flag(scopes.wvaGrantedEmail),
        pair('Apple to iPhone', appleName, appleEmail),
        pair('Restored on iPhone', !appleName && name, !appleEmail && email),
        'Name received by WVA — ' +
          (check ? present(check.receivedName) : 'unknown'),
        'Email in signed token — ' + claim,
        pair('WVA to iPhone', response.name, response.email),
        pair('Initial form', response.name || name, response.email || email),
      ],
      name: response.name || name,
      email: response.email || email,
      fixed: Boolean(response.fixed && response.email),
    };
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
