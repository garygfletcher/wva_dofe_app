import {useCallback,useEffect,useRef,useState} from 'react';
import {Linking,Pressable,RefreshControl,ScrollView,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Image} from 'expo-image';
import {Ionicons} from '@expo/vector-icons';
import {router,useFocusEffect} from 'expo-router';
import {useAuth} from '@/contexts/auth-context';
import {fetchCourse,Course,WEBSITE_ORIGIN} from '@/lib/course';
import {fetchNewsStories,NewsStory} from '@/lib/news-stories';
import {subscribeTabRefresh} from '@/lib/tab-refresh';
export default function HomeScreen(){
 const {session}=useAuth();
 return <HomeContent key={session?.user.id ?? 'guest'}/>;
}
function HomeContent(){
 const {session}=useAuth();const [course,setCourse]=useState<Course|null>(null),[news,setNews]=useState<NewsStory[]>([]),[loading,setLoading]=useState(false),[newsError,setNewsError]=useState(false);const seq=useRef(0);
 const {width}=useWindowDimensions();const cardWidth=Math.min(340,Math.max(220,width-72)),cardStep=cardWidth+14;const carousel=useRef<ScrollView>(null);const [newsIndex,setNewsIndex]=useState(0);
 const [events,setEvents]=useState<NewsStory[]>([]);
 const [eventsError,setEventsError]=useState(false);
 const student=session?.user.member_type==='sea_skills_participant';
 const load=useCallback(async()=>{
   const n=++seq.current;
   setLoading(true);
   const [stories,dates,progress]=await Promise.allSettled([
     fetchNewsStories({section:'news',perPage:8}),
     fetchNewsStories({section:'events',perPage:6}),
     student&&session?.token?fetchCourse(session.token):Promise.resolve(null),
   ]);
   if(n!==seq.current)return;
   setNewsError(stories.status==='rejected');
   setEventsError(dates.status==='rejected');
   if(stories.status==='fulfilled')setNews(stories.value.items);
   if(dates.status==='fulfilled')setEvents(dates.value.items);
   if(progress.status==='fulfilled')setCourse(progress.value);
   setLoading(false);
 },[session?.token,student]);
 useFocusEffect(useCallback(()=>{void load();return()=>{seq.current++}},[load]));useEffect(()=>subscribeTabRefresh('index',()=>void load()),[load]);
 const next=course?.lessons.find(l=>l.status!=='complete');
 return <SafeAreaView edges={['top']} style={s.screen}><ScrollView contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={()=>void load()}/>}>
 <View style={s.brandRow}><Image source={require('@/assets/images/icon.png')} style={{width:48,height:48,borderRadius:12}}/><View style={{flex:1}}><Text style={s.brand}>THE WVA</Text><Text style={s.small}>The Wartime Vessels Association</Text></View><Pressable accessibilityLabel="My Account" accessibilityRole="button" onPress={()=>router.navigate('/(tabs)/account')} style={s.iconButton}><Ionicons name="person-outline" size={22} color="#102a43"/></Pressable></View>
 <View style={s.hero}><View style={s.heroTop}><Text style={s.eyebrow}>WELCOME ABOARD</Text><Ionicons name="boat-outline" size={36} color="#ddbb76"/></View><Text style={s.headline}>Wartime vessels.{'\n'}Stories worth keeping.</Text><Text style={s.heroText}>Discover the boats, the people and the extraordinary stories behind our maritime history.</Text><Pressable accessibilityRole="button" style={s.goldButton} onPress={()=>router.navigate('/(tabs)/explore')}><Text style={s.goldText}>Explore Sea Skills</Text><Ionicons name="arrow-forward" size={20} color="#102a43"/></Pressable></View>
 <Text style={s.title}>{session ? 'Hello, '+session.user.name.split(' ')[0]+'.' : 'Explore the WVA'}</Text><Text style={s.body}>Make yourself at home. There’s plenty to discover.</Text>
 <View style={s.tiles}>{[{title:'Activities',text:'Learn, explore and take a challenge',icon:'compass-outline',path:'/(tabs)/explore'},{title:'Latest news',text:'Stories from our maritime community',icon:'newspaper-outline',path:'/(tabs)/news'},{title:'My Account',text:session?'Your details and membership':'Sign in or join for free',icon:'person-circle-outline',path:'/(tabs)/account'},{title:'Contact us',text:'A question? We’re here to help',icon:'chatbubbles-outline',path:'/contact'}].map(x=><Pressable accessibilityRole="button" key={x.title} onPress={()=>router.navigate(x.path as any)} style={s.tile}><Ionicons name={x.icon as any} size={28} color="#937039"/><Text style={s.tileTitle}>{x.title}</Text><Text style={s.small}>{x.text}</Text></Pressable>)}</View>
 {student&&course&&<View style={[s.learning,next?.status==='overdue'&&{backgroundColor:'#fce7ef',borderColor:'#e6a8bf'}]}><Text style={s.eyebrowDark}>YOUR SEA SKILLS JOURNEY</Text><Text style={s.tileTitle}>{next?'Pick up where you left off':'All lessons completed'}</Text><Text style={s.body}>{course.progress.completed_weeks} of {course.progress.total_weeks} weeks complete</Text>{next&&<Text style={s.body}>Week {next.week_label} · {next.title}</Text>}<Pressable accessibilityRole="button" onPress={()=>next?router.push({pathname:'/course/[code]',params:{code:next.code}}):router.navigate('/(tabs)/explore')}><Text style={s.link}>{next?'Continue learning':'Revisit your activities'} →</Text></Pressable>{course.certificate.days_remaining!==null&&<Pressable accessibilityRole="button" onPress={()=>router.push({pathname:'/contact',params:{subject:'Assessor report and certificate of completion'}})}><Text style={s.small}>{course.certificate.days_remaining>0?`Contact us for your assessor report and certificate in ${course.certificate.days_remaining} days.`:'Contact us about your assessor report and certificate.'}</Text></Pressable>}</View>}
 <View style={s.headingRow}><Text style={s.title}>From the WVA</Text><Pressable accessibilityRole="button" onPress={()=>router.navigate('/(tabs)/news')}><Text style={s.link}>All news →</Text></Pressable></View>
 {news.length>0?<View style={{gap:12}}>
 <Text style={s.small}>Swipe to explore the latest stories.</Text>
 <ScrollView ref={carousel} horizontal showsHorizontalScrollIndicator={false} nestedScrollEnabled directionalLockEnabled snapToInterval={cardStep} decelerationRate="fast" disableIntervalMomentum contentContainerStyle={{gap:14,paddingRight:Math.max(20,width-20-cardWidth)}} style={{marginRight:-20}} onMomentumScrollEnd={e=>setNewsIndex(Math.min(news.length-1,Math.max(0,Math.round(e.nativeEvent.contentOffset.x/cardStep))))}>
 {news.map((story,i)=><Pressable key={story.id} accessibilityRole="button" accessibilityLabel={`${story.title}. Story ${i+1} of ${news.length}. Read the story.`} style={[s.news,{width:cardWidth}]} onPress={()=>router.push({pathname:'/news/[slug]',params:{slug:story.slug}})}>{story.image_url?<Image source={story.image_url} contentFit="cover" style={{height:175,width:'100%'}}/>:<View style={{height:175,backgroundColor:'#102a43',alignItems:'center',justifyContent:'center'}}><Ionicons name="newspaper-outline" size={52} color="#ddbb76"/></View>}<View style={{padding:18,gap:12,flex:1}}><Text numberOfLines={3} style={s.tileTitle}>{story.title}</Text>{!!story.excerpt&&<Text numberOfLines={3} style={s.body}>{story.excerpt.replace(/<[^>]*>/g,'')}</Text>}<Text style={[s.link,{marginTop:'auto',paddingTop:6}]}>Read the story →</Text></View></Pressable>)}
 </ScrollView>
 {news.length>1&&<View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Pressable accessibilityRole="button" accessibilityLabel="Previous news story" disabled={newsIndex===0} style={[s.iconButton,{opacity:newsIndex===0?0.3:1}]} onPress={()=>{const i=Math.max(0,newsIndex-1);setNewsIndex(i);carousel.current?.scrollTo({x:i*cardStep,animated:true})}}><Ionicons name="chevron-back" size={20} color="#102a43"/></Pressable><Text accessibilityLiveRegion="polite" style={s.small}>{newsIndex+1} of {news.length}</Text><Pressable accessibilityRole="button" accessibilityLabel="Next news story" disabled={newsIndex===news.length-1} style={[s.iconButton,{opacity:newsIndex===news.length-1?0.3:1}]} onPress={()=>{const i=Math.min(news.length-1,newsIndex+1);setNewsIndex(i);carousel.current?.scrollTo({x:i*cardStep,animated:true})}}><Ionicons name="chevron-forward" size={20} color="#102a43"/></Pressable></View>}
 </View>:<Text style={s.body}>{newsError?'News couldn’t load. Pull down to try again.':'Look out for news and stories from the WVA here.'}</Text>}

 <View style={s.headingRow}>
   <Text style={s.title}>Events</Text>
   <Pressable accessibilityRole="link" onPress={()=>void Linking.openURL(WEBSITE_ORIGIN+'/events')}>
     <Text style={s.link}>All events →</Text>
   </Pressable>
 </View>
 {events.map(event=><Pressable key={event.id} accessibilityRole="button" style={s.learning}
   onPress={()=>router.push({pathname:'/news/[slug]',params:{slug:event.slug}})}>
   <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
     <Ionicons name="calendar-outline" size={20} color="#75431e"/>
     <Text style={[s.link,{flex:1}]}>{event.event_dates}</Text>
   </View>
   <Text style={s.tileTitle}>{event.title}</Text>
   {!!event.event_location&&<Text style={s.body}>{event.event_location}</Text>}
   <Text style={s.link}>Event details →</Text>
 </Pressable>)}
 {!events.length&&!loading&&<Text style={s.body}>{eventsError?'Events couldn’t load. Pull down to try again.':'No upcoming dates have been announced yet.'}</Text>}
 <View style={s.footer}><Ionicons name="water-outline" size={28} color="#937039"/><Text style={s.small}>Remembering the people. Preserving the stories.</Text></View>
 </ScrollView></SafeAreaView>
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:'#f3ead6'},content:{padding:20,gap:18,paddingBottom:36},brandRow:{flexDirection:'row',gap:12,alignItems:'center'},brand:{fontSize:20,fontWeight:'900',letterSpacing:2,color:'#102a43'},small:{fontSize:14,lineHeight:21,color:'#526375'},iconButton:{padding:12,borderRadius:24,backgroundColor:'#fffdf7'},hero:{backgroundColor:'#102a43',borderRadius:22,padding:25,gap:22},heroTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},eyebrow:{fontSize:12,fontWeight:'800',letterSpacing:2,color:'#ddbb76'},headline:{fontSize:34,lineHeight:39,fontWeight:'800',color:'#fff9ed'},heroText:{fontSize:17,lineHeight:26,color:'#e1e6ea'},goldButton:{backgroundColor:'#ddbb76',padding:16,borderRadius:12,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},goldText:{fontSize:17,fontWeight:'800',color:'#102a43'},title:{fontSize:23,fontWeight:'800',color:'#102a43'},body:{fontSize:16,lineHeight:24,color:'#475569'},tiles:{flexDirection:'row',flexWrap:'wrap',gap:12},tile:{flexBasis:'47%',flexGrow:1,padding:18,borderRadius:16,gap:12,backgroundColor:'#fffdf7',borderWidth:1,borderColor:'#ded5c3'},tileTitle:{fontSize:20,lineHeight:26,fontWeight:'700',color:'#102a43'},learning:{padding:20,gap:12,backgroundColor:'#e6ede8',borderWidth:1,borderColor:'#bdcfc3',borderRadius:16},eyebrowDark:{fontSize:12,fontWeight:'800',letterSpacing:1.5,color:'#4f6e5b'},link:{fontSize:16,fontWeight:'700',color:'#102a43'},headingRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},news:{borderRadius:16,overflow:'hidden',backgroundColor:'#fffdf7'},footer:{alignItems:'center',gap:10,paddingTop:12}});
