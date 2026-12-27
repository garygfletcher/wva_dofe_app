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
  roles?: Array<string | { name?: string | null }>;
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

export async function saveAuthSession(session: AuthSession): Promise<void> {
  await AsyncStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
}

export async function getAuthSession(): Promise<AuthSession | null> {
  const raw = await AsyncStorage.getItem(AUTH_SESSION_KEY);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.token || !parsed?.user?.id) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function clearAuthSession(): Promise<void> {
  await AsyncStorage.removeItem(AUTH_SESSION_KEY);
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
