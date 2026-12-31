import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import {
  type AuthSession,
  clearAuthSession,
  revokeAuthSession,
  getAuthSession,
  loginWithApi,
  saveAuthSession,
} from '@/lib/auth';
import {
  registerForPushNotificationsAsync,
  setExpoTokenOnApi,
} from '@/lib/push-notifications';

type LoginInput = {
  email: string;
  password: string;
};

type AuthContextValue = {
  authLoading: boolean;
  isAuthenticated: boolean;
  session: AuthSession | null;
  login: (input: LoginInput) => Promise<AuthSession>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authLoading, setAuthLoading] = useState(true);
  const [session, setSession] = useState<AuthSession | null>(null);
  const lastRegisteredExpoTokenRef = useRef<string | null>(null);

  const refreshSession = async () => {
    const stored = await getAuthSession();
    setSession(stored);
  };

  useEffect(() => {
    const load = async () => {
      try {
        await refreshSession();
      } catch {
        setSession(null);
      } finally {
        setAuthLoading(false);
      }
    };

    void load();
  }, []);

  const login = async (input: LoginInput) => {
    const newSession = await loginWithApi(input);
    await saveAuthSession(newSession);
    setSession(newSession);

    return newSession;
  };

  const logout = async () => {
    const token = session?.token;
    await clearAuthSession().catch(() => undefined);
    lastRegisteredExpoTokenRef.current = null;
    setSession(null);
    if (token) await revokeAuthSession(token).catch(() => undefined);
  };

  useEffect(() => {
    const authToken = session?.token?.trim();
    if (!authToken) {
      return;
    }

    let isMounted = true;
    let syncInFlight = false;

    const syncPushToken = async () => {
      if (syncInFlight) {
        return;
      }

      syncInFlight = true;

      try {
        const expoToken = await registerForPushNotificationsAsync();
        if (!isMounted || !expoToken || expoToken === lastRegisteredExpoTokenRef.current) {
          return;
        }

        await setExpoTokenOnApi({
          authToken,
          expoToken,
        });

        lastRegisteredExpoTokenRef.current = expoToken;
      } catch (error) {
        console.log('Push token registration failed:', error);
      } finally {
        syncInFlight = false;
      }
    };

    void syncPushToken();

    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void syncPushToken();
      }
    });

    return () => {
      isMounted = false;
      appStateSubscription.remove();
    };
  }, [session?.token]);

  const value = useMemo<AuthContextValue>(
    () => ({
      authLoading,
      isAuthenticated: Boolean(session?.token),
      session,
      login,
      logout,
      refreshSession,
    }),
    [authLoading, session]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }

  return context;
}
