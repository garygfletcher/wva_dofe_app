import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { catalogue, type Catalogue } from '@/lib/games';
import { useAuth } from './auth-context';

const hidden: Catalogue = { visible: false, games: [] };
const GamesContext = createContext({ ...hidden, refreshing: false, refresh: () => {} });
export const useGames = () => useContext(GamesContext);

export function GamesProvider({ children }: { children: ReactNode }) {
  const { session, authLoading } = useAuth();
  const token = session?.token;
  const [result, setResult] = useState<{ token?: string; data: Catalogue }>();
  const [refreshing, setRefreshing] = useState(false);
  const sequence = useRef(0);
  const refresh = useCallback(() => {
    if (authLoading || Platform.OS === 'web') return;
    const id = ++sequence.current;
    setRefreshing(true);
    catalogue(token).catch(() => hidden).then(data => {
      if (id !== sequence.current) return;
      setResult({ token, data });
      setRefreshing(false);
    });
  }, [authLoading, token]);

  const invalidate = useCallback(() => { sequence.current++; }, []);
  useEffect(() => {
    refresh();
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => { invalidate(); listener.remove(); };
  }, [refresh, invalidate]);

  const data = result && result.token === token ? result.data : hidden;
  return <GamesContext.Provider value={{ ...data, refresh, refreshing }}>{children}</GamesContext.Provider>;
}
