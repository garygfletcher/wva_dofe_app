import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '@/lib/api';

const API_LOGIN_URL = `${API_BASE_URL}/login`;
const AUTH_SESSION_KEY = 'wva_auth_session';

export type AuthUser = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  member_type: string | null;
  role?: string | null;
  user_type?: string | null;
  is_admin?: boolean | null;
  role_id?: number | null;
  roles?: (string | { name?: string | null })[];
};

export type AuthSession = {
  user: AuthUser;
  token: string;
};

type LoginPayload = {
  email: string;
  password: string;
};

export async function loginWithApi(payload: LoginPayload): Promise<AuthSession> {
  const response = await fetch(API_LOGIN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });

  let data: unknown;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      typeof data === 'object' &&
      data !== null &&
      'message' in data &&
      typeof (data as { message?: unknown }).message === 'string'
        ? (data as { message: string }).message
        : `Login failed (${response.status})`;

    throw new Error(message);
  }

  if (
    typeof data !== 'object' ||
    data === null ||
    !('token' in data) ||
    typeof (data as { token?: unknown }).token !== 'string' ||
    !('user' in data) ||
    typeof (data as { user?: unknown }).user !== 'object' ||
    (data as { user?: unknown }).user === null
  ) {
    throw new Error('Unexpected login response from server.');
  }

  const user = (data as { user: AuthUser }).user;
  const token = (data as { token: string }).token;

  return { user, token };
}

const secureKey = 'wva_session_v2';

export async function saveAuthSession(session: AuthSession): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
    return;
  }
  // Keep only an installation marker outside Keychain. iOS may retain keys after uninstall.
  const { id, name, email, member_type, phone } = session.user;
  const payload = JSON.stringify({ user: { id, name, email, member_type, phone }, token: session.token });
  await SecureStore.setItemAsync(secureKey, payload, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  await AsyncStorage.setItem(AUTH_SESSION_KEY, 'secure-v2');
}

export async function getAuthSession(): Promise<AuthSession | null> {
  const local = await AsyncStorage.getItem(AUTH_SESSION_KEY);
  if (!local) return null;
  const secure = local === 'secure-v2';
  const raw = secure ? await SecureStore.getItemAsync(secureKey) : local;
  if (!raw) return null;
  let session: AuthSession;
  try {
    session = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!session?.token || !session?.user?.id) return null;
  if (!secure && Platform.OS !== 'web') await saveAuthSession(session);
  return session;
}

export async function clearAuthSession(): Promise<void> {
  await AsyncStorage.removeItem(AUTH_SESSION_KEY);
  if (Platform.OS !== 'web') await SecureStore.deleteItemAsync(secureKey);
}

const ADMIN_ROLE_VALUES = new Set(['director']);

function isAdminRoleValue(value: string | null | undefined) {
  if (!value) {
    return false;
  }

  const normalized = value.trim().toLowerCase();
  return ADMIN_ROLE_VALUES.has(normalized);
}

export function isAdminUser(user: AuthUser | null | undefined) {
  if (!user) {
    return false;
  }

  return isAdminRoleValue(user.member_type);
}

export async function revokeAuthSession(token: string): Promise<void> {
  await fetch(`${API_BASE_URL}/logout`, {method: 'POST', headers:{Accept:'application/json', Authorization:`Bearer ${token}`}});
}
