import MemberSignIn from '@/components/auth/member-sign-in';
import { Stack, Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import NativeLesson from '@/components/course/native-lesson';
import CourseBrowser from '@/components/course/course-browser';
import { useAuth } from '@/contexts/auth-context';
import { CourseApiError, launchCourse, type CourseLaunch } from '@/lib/course';

export default function LessonScreen() {
  const { code, help_week } = useLocalSearchParams<{code:string;help_week?:string}>();
  const { session, logout } = useAuth();
  const [launch, setLaunch] = useState<CourseLaunch | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt(value => value + 1), []);
  useEffect(() => {
    if (!session?.token || !code || code !== 'introduction') return;
    let active = true;
    setLaunch(null); setError('');
    launchCourse(session.token, code, help_week).then(value => { if(active) setLaunch(value); }).catch(async error => {
      if (!active) return;
      if (error instanceof CourseApiError && error.status === 401) { await logout(); return; }
      setError(error instanceof Error ? error.message : 'Unable to open lesson.');
    });
    return () => { active = false; };
    // logout is recreated by the existing provider; a new render must not consume another ticket.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.token, code, help_week, attempt]);
  if (!session) return <>
    <Stack.Screen options={{ title:'Sea Skills', headerBackVisible:false, headerLeft:()=><Pressable hitSlop={12} onPress={()=>router.dismissTo('/(tabs)/explore')}><Text style={{fontSize:17,color:'#102a43'}}>‹ Activities</Text></Pressable> }} />
    <MemberSignIn lesson />
  </>;
  if (code === 'dashboard') return <Redirect href="/family" />;
  if (code === 'contact') return <Redirect href={{pathname:'/contact',params:{help_week:help_week||''}}} />;
  return <SafeAreaView style={{flex:1,backgroundColor:'#f3ead6'}} edges={['bottom']}>
    <Stack.Screen options={{title:'Sea Skills',headerStyle:{backgroundColor:'#f3ead6'},headerTintColor:'#102a43',headerShadowVisible:false,headerTitleStyle:{fontWeight:'700'},headerBackVisible:false,gestureEnabled:false,headerLeft:() => <Pressable accessibilityRole="button" accessibilityLabel="Back to Activities" hitSlop={12} onPress={() => router.dismissTo('/(tabs)/explore')} style={{paddingVertical:8,paddingRight:16}}><Text style={{fontSize:17,color:'#102a43'}}>‹ Activities</Text></Pressable>}} />
    {code !== 'introduction' ? <NativeLesson code={code} token={session.token} /> : launch ? <CourseBrowser key={`${code}-${attempt}`} launch={launch} onRetry={retry} onSessionExpired={() => {void logout();}} /> : error ? <View style={{padding:24,gap:20}}><Text>{error}</Text><Pressable onPress={retry}><Text style={{fontSize:18,color:'#102a43'}}>Try again</Text></Pressable></View> : <ActivityIndicator style={{flex:1}} size="large" color="#102a43" />}
  </SafeAreaView>;
}
