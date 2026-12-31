import {Ionicons} from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/contexts/auth-context';
import { CourseApiError, fetchCatalogue, fetchCourse, type Course, type PublicLesson } from '@/lib/course';
import { subscribeTabRefresh } from '@/lib/tab-refresh';

export default function CourseOverview({ home = false }: {home?:boolean}) {
  const {session} = useAuth();
  return session ? <MemberCourse key={session.user.id} home={home}/> : <PublicActivities/>;
}

function PublicActivities() {
  const router = useRouter();
  const [lessons, setLessons] = useState<PublicLesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    const controller = new AbortController();
    setLoading(true);
    setFailed(false);
    fetchCatalogue(controller.signal)
      .then(items => { if (!controller.signal.aborted) setLessons(items); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  useFocusEffect(load);
  return <SafeAreaView style={styles.screen} edges={['top']}>
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.brand}>MARITIME HERITAGE &amp; SEA SKILLS</Text>
      <Text style={styles.heading}>Activities</Text>
      <Text style={styles.description}>Explore 13 weeks of wartime stories, films and challenges. Sign in or join for free when you’re ready to start a lesson.</Text>
      {loading && <ActivityIndicator size="large" color="#102a43" />}
      {failed && <View style={styles.error}>
        <Text style={styles.body}>We couldn’t load the activities.</Text>
        <Pressable onPress={() => load()}><Text style={styles.link}>Try again</Text></Pressable>
      </View>}
      {lessons.map(lesson => <View key={lesson.code} style={styles.card}>
        <Text style={styles.week}>WEEK {lesson.week_label}</Text>
        <Text style={styles.cardTitle}>{lesson.title}</Text>
        <Text style={styles.body}>{lesson.focus}</Text>
        {!!lesson.suggested_minutes && <Text style={styles.meta}>{lesson.suggested_minutes} minutes</Text>}
        <Pressable accessibilityRole="button" accessibilityLabel={`Sign in to start ${lesson.title}`} style={styles.button}
          onPress={() => router.push({pathname:'/course/[code]',params:{code:lesson.code}})}>
          <Text style={styles.buttonText}>Sign in to start lesson</Text>
        </Pressable>
      </View>)}
    </ScrollView>
  </SafeAreaView>;
}

function MemberCourse({home}: {home:boolean}) {
  const { session, logout } = useAuth();
  const router = useRouter();
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const sequence = useRef(0);
  const logoutRef = useRef(logout); logoutRef.current = logout;
  const load = useCallback(async () => {
    if (!session?.token) return;
    const request = ++sequence.current;
    setLoading(true); setError('');
    try {
      const result = await fetchCourse(session.token);
      if (request === sequence.current) setCourse(result);
    } catch (error) {
      if (request !== sequence.current) return;
      if (error instanceof CourseApiError && error.status === 401) { await logoutRef.current(); return; }
      setError(error instanceof Error ? error.message : 'Unable to load your course.');
    } finally { if (request === sequence.current) setLoading(false); }
  }, [session?.token]);
  useFocusEffect(useCallback(() => { void load(); return () => {sequence.current++;}; }, [load]));
  useEffect(() => subscribeTabRefresh(home ? 'index' : 'explore', () => {void load();}), [home,load]);
  useEffect(() => { const sub = AppState.addEventListener('change', state => {if(state === 'active') void load();}); return () => sub.remove(); }, [load]);
  const nextLesson = course?.lessons.find(lesson => lesson.status !== 'complete');
  const overdueCount = course?.lessons.filter(lesson => lesson.status === 'overdue').length ?? 0;
  const open = (code:string) => code==='contact'?router.push('/contact'):router.push({pathname:'/course/[code]',params:{code}});
  return <SafeAreaView style={styles.screen} edges={['top']}>
    <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={loading && !!course} onRefresh={() => void load()} />}>
      <View style={{flexDirection:'row',alignItems:'center',gap:14,paddingVertical:8}}><View style={{width:58,height:58,borderRadius:29,backgroundColor:'#fffdf7',alignItems:'center',justifyContent:'center'}}><Ionicons name="compass-outline" size={28} color="#102a43"/></View><View><Text style={styles.heading}>{home ? 'Welcome to Sea Skills' : 'Activities'}</Text><Text style={styles.meta}>Your Sea Skills journey</Text></View></View>
      <Text style={styles.description}>{home ? 'Discover the vessels and people of wartime Britain through films, stories, games and your own research.' : 'Choose a lesson below. Your saved progress is shared with the website.'}</Text>
      <View style={styles.actions}>
        <Pressable style={styles.button} onPress={() => router.navigate('/(tabs)/account')}><Text style={styles.buttonText}>My dashboard</Text></Pressable>
        <Pressable style={styles.outline} onPress={() => open('introduction')}><Text style={styles.link}>About the course</Text></Pressable>
      </View>
      {loading && !course && <ActivityIndicator size="large" color="#102a43" />}
      {!!error && <View style={styles.error}><Text style={styles.body}>{error}</Text><Pressable onPress={() => void load()}><Text style={styles.link}>Try again</Text></Pressable></View>}
      {course && <>
        {home && <View style={styles.summary}>
          <Text style={styles.summaryText}>{course.progress.completed_weeks} of {course.progress.total_weeks} weeks completed • {course.progress.percent}%</Text>
          <Text style={styles.summaryText}>{course.progress.minutes_spent} minutes recorded</Text>
        </View>}
        {session?.user.member_type === 'sea_skills_participant' && !course.guardian_approved && <View style={styles.notice}><Text style={styles.body}>You can read the lessons now. Your guardian’s verification must be approved before you can save progress.</Text><Pressable onPress={() => router.push('/family')}><Text style={styles.link}>View guardian verification</Text></Pressable></View>}
        {home && <View style={styles.notice}>
          <Text style={styles.cardTitle}>Your assessor report and certificate</Text>
          <Text style={styles.body}>{course.certificate.days_remaining === null ? 'Your countdown will appear when you start the course.' : course.certificate.days_remaining > 0 ? `Contact us for your assessor report and certificate of completion in ${course.certificate.days_remaining} days.` : 'Your course completion date has arrived. Contact us to request your report and certificate.'}</Text>
          <Pressable onPress={() => open('contact')}><Text style={styles.link}>Contact us about your report</Text></Pressable>
        </View>}
        {home && overdueCount > 0 && <View style={[styles.notice, styles.overdue]}><Text style={styles.overdueText}>{overdueCount} {overdueCount === 1 ? 'lesson needs' : 'lessons need'} catching up</Text><Pressable onPress={() => router.navigate('/(tabs)/explore')}><Text style={styles.link}>View Activities</Text></Pressable></View>}
        <Text style={styles.sectionTitle}>{home ? 'Your next lesson' : 'DofE Program map'}</Text>
        {(home ? (nextLesson ? [nextLesson] : []) : course.lessons).map(lesson => <View key={lesson.code} style={[styles.card, lesson.status === 'overdue' && styles.overdue, lesson.status === 'complete' && styles.complete]}>
          <Text style={styles.week}>WEEK {lesson.week_label}</Text>
          <Text style={styles.cardTitle}>{lesson.title}</Text>
          <Text style={styles.body}>{lesson.focus}</Text>
          <Text style={styles.meta}>{lesson.minutes_spent} minutes recorded{lesson.suggested_minutes ? ` • Suggested: ${lesson.suggested_minutes} minutes` : ''}</Text>
          {lesson.status === 'overdue' && <Text style={styles.overdueText}>Overdue by {lesson.overdue_days} {lesson.overdue_days === 1 ? 'day' : 'days'}</Text>}
          <Pressable style={[styles.button, lesson.status === 'complete' && styles.completeButton]} onPress={() => open(lesson.code)} accessibilityLabel={`${lesson.status === 'complete' ? 'View' : 'Open'} Week ${lesson.week_label}: ${lesson.title}`}>
            <Text style={styles.buttonText}>{lesson.status === 'complete' ? 'View lesson' : 'Open lesson'}</Text>
          </Pressable>
        </View>)}
        {home && <>
          {!nextLesson && <Text style={styles.body}>You have completed all the lessons. You can revisit them in Activities.</Text>}
          <Pressable style={styles.button} onPress={() => router.navigate('/(tabs)/explore')}><Text style={styles.buttonText}>Browse all activities</Text></Pressable>
          <View style={styles.card}><Text style={styles.cardTitle}>Learn at your own pace</Text><Text style={styles.body}>Explore naval history, recognise different craft and build research skills. Read, watch and try the challenges, then save your work as you go. Your final project lets you share what interests you about a wartime vessel.</Text></View>
        </>}
      </>}
      <Pressable style={styles.help} onPress={() => open('contact')}><Text style={styles.cardTitle}>Need help?</Text><Text style={styles.body}>Contact us and let us know if you’re stuck.</Text></Pressable>
    </ScrollView>
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  screen:{flex:1,backgroundColor:'#f3ead6'},content:{padding:20,gap:18,paddingBottom:36},brand:{fontWeight:'800',letterSpacing:2,color:'#8b6422',fontSize:13},
  heading:{fontSize:28,lineHeight:34,fontWeight:'800',color:'#102a43'},description:{fontSize:16,lineHeight:24,color:'#475569'},actions:{gap:10},button:{backgroundColor:'#102a43',padding:16,borderRadius:12,alignItems:'center'},buttonText:{color:'#fff',fontSize:16,fontWeight:'700'},
  outline:{padding:12,alignItems:'center'},link:{fontSize:16,fontWeight:'700',color:'#102a43'},summary:{backgroundColor:'#102a43',padding:18,borderRadius:12,gap:8},summaryText:{fontSize:16,color:'#fff',fontWeight:'600'},
  notice:{backgroundColor:'#fff4d6',padding:16,borderRadius:12,gap:10,borderWidth:1,borderColor:'#d6ae60'},body:{fontSize:16,lineHeight:24,color:'#475569'},sectionTitle:{fontSize:23,fontWeight:'700',color:'#102a43'},
  card:{backgroundColor:'#fffdf7',padding:20,gap:12,borderRadius:16,borderWidth:1,borderColor:'#ded5c3'},week:{fontSize:13,fontWeight:'800',letterSpacing:1,color:'#526375'},cardTitle:{fontSize:20,lineHeight:26,fontWeight:'700',color:'#102a43'},meta:{fontSize:14,color:'#526375'},
  overdue:{backgroundColor:'#fce7ef',borderColor:'#e6a8bf'},overdueText:{fontWeight:'700',color:'#9d174d'},complete:{backgroundColor:'#e6ede8',borderColor:'#bdcfc3'},completeButton:{backgroundColor:'#14532d'},help:{backgroundColor:'#fffdf7',padding:20,borderRadius:16,gap:8,borderWidth:1,borderColor:'#ded5c3'},error:{padding:16,gap:12,backgroundColor:'#fee2e2',borderRadius:12},
});
