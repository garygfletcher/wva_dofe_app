
import {useRef,useState} from 'react';
import {Alert,Linking,Keyboard,Platform,ScrollView,Text,TextInput,View,StyleSheet,Pressable,ActivityIndicator} from 'react-native';
import {Stack,router,useLocalSearchParams} from 'expo-router';
import {SafeAreaView} from 'react-native-safe-area-context';
import {usePreventRemove,useNavigation} from '@react-navigation/native';
import {Ionicons} from '@expo/vector-icons';
import {useAuth} from '@/contexts/auth-context';
import {API_BASE_URL} from '@/lib/api';
const requestId=()=> 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.floor(Math.random()*16);return(c==='x'?r:(r&3)|8).toString(16)});
export default function ContactScreen(){
 const {session}=useAuth();
 return <ContactForm key={session?.user.id||'guest'}/>;
}
export function ContactForm({tab=false}:{tab?:boolean}){
 const {session}=useAuth();const navigation=useNavigation();const params=useLocalSearchParams<{help_week?:string;subject?:string}>();
 const initialSubject=params.subject||(params.help_week?`Help with week ${params.help_week}`:'');
 const [name,setName]=useState(session?.user.name||''),[email,setEmail]=useState(session?.user.email||''),[subject,setSubject]=useState(initialSubject),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[sent,setSent]=useState(false),[error,setError]=useState('');
 const pending=useRef(false),id=useRef(requestId()),payload=useRef('');
 const dirty=!sent&&(!!message||subject!==initialSubject||name!==(session?.user.name||'')||email!==(session?.user.email||''));
 usePreventRemove(dirty,({data})=>Alert.alert('Discard your message?','Your message has not been sent.',[{text:'Keep writing',style:'cancel'},{text:'Discard',style:'destructive',onPress:()=>navigation.dispatch(data.action)}]));

 const send=async()=>{
  if(pending.current)return;
  if(Platform.OS==='ios')Keyboard.dismiss();
  if(!name.trim()||!email.trim()||!subject.trim()||!message.trim()){setError('Please complete all four fields.');return}
  if(!session){
    const text=message.trim()+'\n\n'+name.trim()+'\n'+email.trim();
    try{await Linking.openURL('mailto:signals@wartimevessels.org?subject='+encodeURIComponent(subject.trim())+'&body='+encodeURIComponent(text))}
    catch{setError('No email app available. Sign in to send directly or email signals@wartimevessels.org.')}
    return;
  }
  pending.current=true;setBusy(true);setError('');
  const body=JSON.stringify({name:name.trim(),email:email.trim(),subject:subject.trim(),message:message.trim()});
  if(payload.current!==body){id.current=requestId();payload.current=body}
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),30000);
  try{const response=await fetch(`${API_BASE_URL}/contact`,{method:'POST',signal:controller.signal,headers:{Authorization:`Bearer ${session.token}`,Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify({...JSON.parse(body),request_id:id.current})});const data=await response.json().catch(()=>null);if(!response.ok)throw new Error(response.status===401?'Your sign-in has expired. Sign in again before sending.':response.status===429?'Please wait a minute before trying again.':Object.values(data?.errors||{}).flat().join('\n')||data?.message||'Unable to send your message. Please try again.');setSent(true)}catch(e){setError(e instanceof Error&&e.name!=='AbortError'?e.message:'Could not confirm delivery. Your message is still here; retrying will not send it twice.')}finally{clearTimeout(timer);setBusy(false);pending.current=false}
 };
 return <SafeAreaView style={s.screen} edges={tab?['top']:['bottom']}>{!tab&&<Stack.Screen options={{title:'Contact us',headerBackTitle:'Back'}}/>}
 <ScrollView
   style={{flex:1}}
   automaticallyAdjustKeyboardInsets={Platform.OS==='ios'}
   keyboardDismissMode={Platform.OS==='ios'?'interactive':'none'}
   keyboardShouldPersistTaps="handled"
   contentContainerStyle={s.content}
 >
 {sent?<View style={s.success}><Ionicons name="checkmark-circle" size={54} color="#14532d"/><Text style={s.title}>Message received</Text><Text style={s.body}>Thank you, {name}. We’ll reply to {email}.</Text><Pressable accessibilityRole="button" style={s.button} onPress={()=>{if(tab){setMessage('');setSubject('');setSent(false);id.current=requestId();}else if(router.canGoBack())router.back();else router.replace('/(tabs)')}}><Text style={s.buttonText}>Done</Text></Pressable></View>:<>
 <Ionicons name="chatbubbles-outline" size={36} color="#102a43"/><Text style={s.title}>We’re here to help</Text><Text style={s.body}>Stuck on a lesson, have a membership question or want to share something? Send the WVA team a message.</Text>
 {[{label:'Your name',value:name,change:setName,max:255},{label:'Email address',value:email,change:setEmail,max:255},{label:'Subject',value:subject,change:setSubject,max:255},{label:'Message',value:message,change:setMessage,max:10000}].map(f=><View key={f.label} style={{gap:8}}><Text style={s.label}>{f.label}</Text><TextInput accessibilityLabel={f.label} value={f.value} onChangeText={f.change} editable={!busy} maxLength={f.max} multiline={f.label==='Message'}
   scrollEnabled={Platform.OS!=='ios'||f.label!=='Message'}
   keyboardType={f.label==='Email address'?'email-address':'default'} autoCapitalize={f.label==='Email address'?'none':'sentences'} autoCorrect={f.label!=='Email address'} style={[s.input,f.label==='Message'&&{minHeight:170,textAlignVertical:'top'}]}/></View>)}
 {!!error&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}<Text style={s.note}>{session?'Your message and contact details will be sent to the WVA team so we can respond.':'As a guest, you can review and send this message in your email app. Sign in to send directly from WVA.'}</Text><Pressable accessibilityRole="button" accessibilityState={{disabled:busy}} disabled={busy} style={[s.button,busy&&{opacity:0.65}]} onPress={()=>void send()}>{busy?<ActivityIndicator color="white"/>:<><Ionicons name="send-outline" size={20} color="white"/><Text style={s.buttonText}>{session?'Send message':'Open email draft'}</Text></>}</Pressable>
 </>}
 </ScrollView></SafeAreaView>
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:'#f3ead6'},content:{padding:24,gap:18,paddingBottom:48},title:{fontSize:29,fontWeight:'800',color:'#102a43'},body:{fontSize:17,lineHeight:25,color:'#475569'},label:{fontSize:16,fontWeight:'700',color:'#102a43'},input:{borderWidth:1.5,borderColor:'#a2a9ae',backgroundColor:'#fffdf7',padding:14,borderRadius:12,fontSize:17,color:'#102a43'},button:{backgroundColor:'#102a43',borderRadius:12,padding:18,flexDirection:'row',gap:10,alignItems:'center',justifyContent:'center'},buttonText:{fontSize:17,fontWeight:'700',color:'white'},note:{fontSize:14,lineHeight:21,color:'#526375'},error:{padding:14,backgroundColor:'#fce7ef',color:'#9d174d',borderRadius:10},success:{gap:22,paddingTop:30}});
