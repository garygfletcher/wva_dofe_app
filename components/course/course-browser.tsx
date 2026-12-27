import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/contexts/auth-context';
import { presentMembershipPass } from '@/components/membership/wallet-card';
import { MembershipWalletError } from '@/lib/membership-wallet';
import { useNavigation, usePreventRemove } from '@react-navigation/native';
import { WebView } from 'react-native-webview';
import { type CourseLaunch, isWebsiteUrl, WEBSITE_ORIGIN } from '@/lib/course';

// Observe unsaved writing only. The website remains responsible for validation and saving.
const observeDrafts = `(() => {
  if (location.origin !== ${JSON.stringify(WEBSITE_ORIGIN)} || window.wvaAppDraftObserver) return;
  window.wvaAppDraftObserver = true;
  const fields = [...document.querySelectorAll('textarea, #vessel-project-form input:not([type=radio]), #vessel-project-form select')];
  const original = new Map(fields.map(e => [e, e.value]));
  const notify = () => {
    const dirty = fields.some(e => !e.disabled && !e.readOnly && e.value !== original.get(e));
    const recording = document.getElementById('stop-recording');
    const saveRecording = document.getElementById('save-recording');
    window.ReactNativeWebView.postMessage(JSON.stringify({type:'draft', dirty:dirty || !!(recording && !recording.disabled) || !!(saveRecording && !saveRecording.disabled)}));
  };
  document.addEventListener('input', notify);
  document.addEventListener('change', notify);
  new MutationObserver(notify).observe(document.body,{subtree:true,attributes:true,attributeFilter:['disabled','readonly']});
  notify();
})(); true;`;

export default function CourseBrowser({ launch, onRetry, onSessionExpired }: { launch: CourseLaunch; onRetry: () => void; onSessionExpired: () => void }) {
  const navigation = useNavigation();
  const { session } = useAuth();
  const walletBusy = useRef(false);
  const openWallet = (url: string) => {
    if (!isWebsiteUrl(url) || new URL(url).pathname !== '/membership/apple-wallet') return false;
    if (!walletBusy.current && session?.token) {
      walletBusy.current = true;
      void presentMembershipPass(session.token).catch(error => {
        if (error instanceof MembershipWalletError && error.status === 401) onSessionExpired();
        Alert.alert('Apple Wallet', error instanceof Error ? error.message : 'Unable to open your membership card.');
      }).finally(() => { walletBusy.current = false; });
    }
    return true;
  };
  const web = useRef<WebView>(null);
  const currentPage = useRef(launch.url);
  const [error, setError] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [canGoBack, setCanGoBack] = useState(false);
  const [uri, setUri] = useState<string | null>(null);
  const source = useMemo(() => uri ? { uri } : { uri: launch.url, method: 'POST' as const, body: launch.body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }, [uri, launch]);
  usePreventRemove(dirty, ({ data }) => {
    Alert.alert('Leave this lesson?', 'You have writing or a recording that has not been saved. Use the Save button to keep it.', [
      { text: 'Keep working', style: 'cancel' },
      { text: 'Leave without saving', style: 'destructive', onPress: () => navigation.dispatch(data.action) },
    ]);
  });
  const nativeContact = (url: string) => {
    if (!isWebsiteUrl(url) || new URL(url).pathname !== '/contact') return false;
    router.push({pathname:'/contact', params:{help_week:new URL(url).searchParams.get('help_week') || ''}});
    return true;
  };
  const open = useCallback((url: string) => {
    if (nativeContact(url)) return;
    if (isWebsiteUrl(url)) { setUri(url); return; }
    if (/^(https:|mailto:|tel:)/i.test(url)) void Linking.openURL(url).catch(() => Alert.alert('Unable to open link', 'Please try again.'));
  }, []);
  useEffect(() => { setError(false); setDirty(false); setUri(null); }, [launch]);
  return <View style={styles.container}>
    <View style={styles.toolbar}>
      <Pressable disabled={!canGoBack} onPress={() => web.current?.goBack()} accessibilityRole="button"><Text style={[styles.link, !canGoBack && styles.disabled]}>‹ Previous page</Text></Pressable>
      <Text style={styles.live}>Live course</Text>
    </View>
    {error ? <View style={styles.message}>
      <Text style={styles.text}>The lesson could not load. Your previously saved work is safe.</Text>
      <Pressable style={styles.button} onPress={onRetry}><Text style={styles.buttonText}>Reconnect to lesson</Text></Pressable>
    </View> : <WebView
      ref={web}
      source={source}
      style={styles.container}
      incognito
      cacheEnabled={false}
      javaScriptEnabled
      domStorageEnabled
      allowsInlineMediaPlayback
      allowsFullscreenVideo
      mediaPlaybackRequiresUserAction
      mediaCapturePermissionGrantType="grantIfSameHostElsePrompt"
      originWhitelist={['https://*', 'about:blank', 'blob:*']}
      mixedContentMode="never"
      startInLoadingState
      renderLoading={() => <View style={styles.loading}><ActivityIndicator size="large" color="#102a43" /></View>}
      onError={() => setError(true)}
      onHttpError={event => { if (event.nativeEvent.url === currentPage.current && event.nativeEvent.statusCode >= 400) setError(true); }}
      onContentProcessDidTerminate={() => setError(true)}
      onRenderProcessGone={() => setError(true)}
      onNavigationStateChange={state => { setCanGoBack(state.canGoBack); currentPage.current = state.url; if (isWebsiteUrl(state.url) && new URL(state.url).pathname === '/login') {setDirty(false); onSessionExpired();} }}
      onShouldStartLoadWithRequest={request => {
        if (request.isTopFrame !== false && nativeContact(request.url)) return false;
        if (openWallet(request.url)) return false;
        if (request.isTopFrame === false) return true; // Video embeds remain inside the lesson.
        if (isWebsiteUrl(request.url) || request.url === 'about:blank' || request.url.startsWith('blob:')) return true;
        open(request.url); return false;
      }}
      onOpenWindow={event => { if (!openWallet(event.nativeEvent.targetUrl)) open(event.nativeEvent.targetUrl); }}
      injectedJavaScript={observeDrafts}
      onMessage={event => {
        if (!isWebsiteUrl(event.nativeEvent.url)) return;
        try { const message = JSON.parse(event.nativeEvent.data); if (message.type === 'draft') setDirty(message.dirty === true); } catch { /* Ignore messages from embedded media. */ }
      }}
    />}
  </View>;
}
const styles = StyleSheet.create({
  container:{flex:1,backgroundColor:'#f3ead6'},toolbar:{flexDirection:'row',justifyContent:'space-between',padding:12,borderBottomWidth:1,borderColor:'#ccb98f'},
  link:{color:'#102a43',fontSize:15,fontWeight:'600'},disabled:{opacity:0.35},live:{color:'#516459',fontSize:13},
  loading:{position:'absolute',inset:0,alignItems:'center',justifyContent:'center',backgroundColor:'#f3ead6'},
  message:{padding:24,gap:20},text:{fontSize:17,color:'#102a43'},button:{padding:15,borderRadius:8,backgroundColor:'#102a43'},buttonText:{color:'#fff',fontWeight:'700',textAlign:'center'},
});
