import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

import { useAuth } from '@/contexts/auth-context';
import { useGames } from '@/contexts/games-context';
import { type CourseLaunch, isWebsiteUrl } from '@/lib/course';
import { launchGame } from '@/lib/games';

function KeepGameAwake() {
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  return null;
}

export default function GameScreen() {
  const focused = useIsFocused();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { session } = useAuth();
  const { games } = useGames();
  const token = session?.token;
  const known = games.some(game => game.slug === slug);
  const [launch, setLaunch] = useState<CourseLaunch>();
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    let active = true;
    setLaunch(undefined);
    setFailed(false);
    if (known && token) {
      launchGame(token, slug).then(value => {
        if (active) setLaunch(value);
      }).catch(() => { if (active) setFailed(true); });
    }
    return () => { active = false; };
  }, [known, token, slug, attempt]);

  const source = useMemo(() => launch && ({
    uri: launch.url, method: launch.method, body: launch.body,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  }), [launch]);

  return <View style={s.screen}>
    <StatusBar hidden />
    {focused && known && token && source && !failed && <KeepGameAwake />}
    {!known || !token || failed ? <View style={s.center}>
      <Text style={s.text}>The game couldn’t open. Check your connection and sign-in.</Text>
      {known && token && <Pressable onPress={() => setAttempt(n => n + 1)} accessibilityRole="button">
        <Text style={s.retry}>Try again</Text>
      </Pressable>}
    </View> : source ? <WebView
      source={source} style={s.screen} incognito cacheEnabled={false}
      allowsInlineMediaPlayback allowsFullscreenVideo mediaPlaybackRequiresUserAction={false}
      mixedContentMode="never" setSupportMultipleWindows={false}
      contentInsetAdjustmentBehavior="never" startInLoadingState
      renderLoading={() => <ActivityIndicator style={StyleSheet.absoluteFill} size="large" color="white" />}
      originWhitelist={['*']}
      onShouldStartLoadWithRequest={({ url }) => {
        if (url === 'about:blank') return true;
        if (!isWebsiteUrl(url)) return false;
        const path = new URL(url).pathname;
        if (path === '/app/course/open' || path.startsWith('/immersive/ww2/')) return true;
        router.back();
        return false;
      }}
      onError={() => setFailed(true)}
      onHttpError={({ nativeEvent }) => {
        // A 403 on the player page displays the site's age check and birthday form.
        if (nativeEvent.statusCode !== 403 && !nativeEvent.url.includes('/assets/')) setFailed(true);
      }}
      onContentProcessDidTerminate={() => setFailed(true)}
      onRenderProcessGone={() => setFailed(true)}
    /> : <ActivityIndicator style={s.center} size="large" color="white" />}
    <Pressable accessibilityLabel="Close game" accessibilityRole="button" hitSlop={5}
      style={[s.close, { left: insets.left + 6, top: insets.top + 6 }]} onPress={() => router.back()}>
      <Ionicons name="close" color="white" size={23} />
    </Pressable>
  </View>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#071927' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 50 },
  text: { color: 'white', fontSize: 17, textAlign: 'center' },
  retry: { padding: 16, color: '#f6d190', fontSize: 18, fontWeight: '700' },
  close: { position: 'absolute', padding: 7, borderRadius: 22, backgroundColor: '#071927bb' },
});
