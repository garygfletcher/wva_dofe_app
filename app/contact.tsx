
import {useRef,useState} from 'react';
import {Alert,Keyboard,Platform,ScrollView,Text,TextInput,View,StyleSheet,Pressable,ActivityIndicator} from 'react-native';
import {Stack,router,useLocalSearchParams} from 'expo-router';
import {SafeAreaView} from 'react-native-safe-area-context';
import {usePreventRemove,useNavigation} from '@react-navigation/native';
import {Ionicons} from '@expo/vector-icons';
import {useAuth} from '@/contexts/auth-context';
import {sendContact} from '@/lib/contact';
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
  pending.current=true;
  setBusy(true);
  setError('');
  const fields={name:name.trim(),email:email.trim(),subject:subject.trim(),message:message.trim()};
  const body=JSON.stringify(fields);
  if(payload.current!==body){id.current=requestId();payload.current=body}
  try {
    await sendContact(fields,id.current,session?.token);
    setSent(true);
  } catch(e) {
    setError(e instanceof Error && e.name!=='AbortError' && !(e instanceof TypeError)
      ? e.message : 'Could not confirm delivery. Your message is still here. Check your connection and try again.');
  } finally {
    setBusy(false);
    pending.current=false;
  }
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
 {!!error&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}<Text style={s.note}>Your message and contact details will be sent to the WVA team so we can respond.</Text><Pressable accessibilityRole="button" accessibilityState={{disabled:busy}} disabled={busy} style={[s.button,busy&&{opacity:0.65}]} onPress={()=>void send()}>{busy?<ActivityIndicator color="white"/>:<><Ionicons name="send-outline" size={20} color="white"/><Text style={s.buttonText}>Send message</Text></>}</Pressable>
 </>}
 </ScrollView></SafeAreaView>
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:'#f3ead6'},content:{padding:24,gap:18,paddingBottom:48},title:{fontSize:29,fontWeight:'800',color:'#102a43'},body:{fontSize:17,lineHeight:25,color:'#475569'},label:{fontSize:16,fontWeight:'700',color:'#102a43'},input:{borderWidth:1.5,borderColor:'#a2a9ae',backgroundColor:'#fffdf7',padding:14,borderRadius:12,fontSize:17,color:'#102a43'},button:{backgroundColor:'#102a43',borderRadius:12,padding:18,flexDirection:'row',gap:10,alignItems:'center',justifyContent:'center'},buttonText:{fontSize:17,fontWeight:'700',color:'white'},note:{fontSize:14,lineHeight:21,color:'#526375'},error:{padding:14,backgroundColor:'#fce7ef',color:'#9d174d',borderRadius:10},success:{gap:22,paddingTop:30}});
