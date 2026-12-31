import {Redirect, Stack, router} from 'expo-router';
import {useEffect, useRef, useState} from 'react';
import {ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import {useAuth} from '@/contexts/auth-context';
import type {AuthSession} from '@/lib/auth';
import {familyRequest, FamilyError, type FamilyStatus, type Clip} from '@/lib/family';
import VerificationVideo, {discardVideo} from '@/components/family/verification-video';
import BirthDatePicker, {calendarDate} from '@/components/auth/birth-date-picker';

export default function FamilyScreen(){
  const {session}=useAuth();
  if(!session || !['guardian','sea_skills_participant'].includes(session.user.member_type||''))return <Redirect href="/(tabs)/account"/>;
  return <Setup key={session.user.id} session={session}/>;
}

function Setup({session}:{session:AuthSession}){
  const {logout}=useAuth();
  const adult=session.user.member_type==='guardian';
  const [data,setData]=useState<FamilyStatus|null>(null);
  const [busy,setBusy]=useState(false), [recording,setRecording]=useState(false);
  const [error,setError]=useState(''),[success,setSuccess]=useState('');
  const [person,setPerson]=useState(adult?session.user.name:''),[email,setEmail]=useState('');
  const [role,setRole]=useState(''),[clip,setClip]=useState<Clip|null>(null);
  const [student,setStudent]=useState(''),[dob,setDob]=useState<Date|null>(null),[id,setId]=useState('');
  const [signature,setSignature]=useState(''),[consent,setConsent]=useState(false);
  const scroll=useRef<ScrollView>(null),pending=useRef(false),currentClip=useRef<Clip|null>(null);
  const change=(video:Clip|null)=>{discardVideo(currentClip.current);currentClip.current=video;setClip(video);};
  const locked=busy||recording;
  const approved=data?.status==='approved';
  const invite=adult&&approved;
  const form=data&&(adult?['unsubmitted','rejected'].includes(data.status):!data.linked);
  const today=data?.today||'';
  const statement='My name is '+(person.trim()||'[name]')+', it is '+today.split('-').reverse().join('/')+', I am over 18 and I am registering as '+(role==='instructor'?'an ':'a ')+(role||'[relationship]')+' to register students with consent.';
  async function run(submit=false){
    if(pending.current||recording)return;
    setError('');setSuccess('');
    if(submit){
      if (adult && !invite && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || email.trim().toLowerCase() === session.user.email.toLowerCase())) {
        setError('Enter the student’s email address. It must differ from your own.');return;
      }
      if(invite&&(!student.trim()||!email.trim()||!dob||!signature.trim()||!consent)){
        setError('Complete the student details, sign and confirm consent.');return;
      }
      if(!invite&&(!person.trim()||!role||(!adult&&!email.trim())||(adult&&!clip))){
        setError('Enter the adult’s details and relationship'+(adult?' and add a video.':'.'));return;
      }
    }
    pending.current=true;setBusy(true);
    try {
      const result=!submit?await familyRequest(session.token)
        :invite?await familyRequest(session.token,'invitations',{
          student_name:student,student_email:email,student_dob:calendarDate(dob!),student_edofe_id:id,
          consent_signed_name:signature,consent_signed_at:today,consent_confirmation:'1',
        })
        :adult?await familyRequest(session.token,'verification',{
          student_email:email,verification_statement_name:person,verification_role:role,verification_statement_date:today,
        },clip):await familyRequest(session.token,'guardian',{
          guardian_name:person,guardian_relationship:role,guardian_email:email,
        },clip);
      if (!submit && !data && result.pending_family_email) setEmail(result.pending_family_email);
      setData(result);
      if(submit){
        setSuccess(invite?'Invitation sent. The student will receive an email to set up their account.':
          adult?'Video submitted for director review.':'Guardian linked. Check the verification status below.');
        setStudent('');setEmail('');setDob(null);setId('');setConsent(false);setSignature('');
      }
      if(submit||result.linked||['approved','pending'].includes(result.status))change(null);
      scroll.current?.scrollTo({y:0});
    }catch(e){
      if(e instanceof FamilyError && e.status===401){await logout();return;}
      setError(e instanceof FamilyError?e.message:'Unable to confirm your request. Check your connection and refresh before retrying.');
    }finally{pending.current=false;setBusy(false);}
  }
  useEffect(()=>{
    void run();
    return ()=>discardVideo(currentClip.current);
    // One initial request per signed-in user. Refreshes are explicit to preserve drafts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);
  const field=(label:string,value:string,changeText:(v:string)=>void,mail=false)=><View style={{gap:5}}>
    <Text style={s.label}>{label}</Text><TextInput accessibilityLabel={label} style={s.input} value={value}
      keyboardType={mail?'email-address':'default'} autoCapitalize={mail?'none':'words'} autoCorrect={false}
      editable={!locked} maxLength={255} onChangeText={changeText}/>
  </View>;
  return <KeyboardAvoidingView style={{flex:1,backgroundColor:'#f3ead6'}} behavior={Platform.OS==='ios'?'padding':undefined} keyboardVerticalOffset={92}>
    <Stack.Screen options={{title:adult?'Student access':'Guardian verification',headerBackTitle:'Back',gestureEnabled:!locked,headerBackVisible:!locked}}/>
    <ScrollView ref={scroll} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <Text style={s.kicker}>DUKE OF EDINBURGH’S AWARD</Text>
      <Text style={s.heading}>{adult?'Manage student access':'Your guardian'}</Text>
      {!!success&&<Text accessibilityLiveRegion="polite" style={s.success}>{success}</Text>}
      {data&&<View style={s.card}>
        <Text style={s.title}>{({unsubmitted:'Verification needed',pending:'Awaiting director review',approved:'Guardian approved',rejected:'New video needed'})[data.status]}</Text>
        <Text style={s.body}>{approved?(adult?'You can now invite a student.':'You can now save your course progress.'):
          data.status==='pending'?'The video is with WVA for review. You can check back here.':
          adult?'Record a short statement for a WVA director to review. Once approved, you can invite students.':
          data.linked?'Ask your guardian to sign in and submit a video under My Account.':'Add the adult who will confirm your course access. You can read lessons while you wait for approval.'}</Text>
        {adult && data.status === 'pending' && !!data.pending_family_email && <Text style={s.body}>Student email saved for the invitation after approval.</Text>}
        {!!data.feedback&&<Text style={s.body}>{data.feedback}</Text>}
        {!adult&&approved&&<Pressable accessibilityRole="button" style={s.button} onPress={()=>router.dismissTo('/(tabs)/explore')}><Text style={s.action}>View activities</Text></Pressable>}
      </View>}
      {form&&<View style={s.card}>
        <Text style={s.title}>{adult?'Verify your identity':'Add your guardian'}</Text>
        {field(adult?'Your full name':'Guardian’s full name',person,setPerson)}
        {field(adult?'Student’s email':'Guardian’s email',email,setEmail,true)}
        <Text style={s.label}>Relationship to student</Text>
        <View style={s.choices}>{['parent','guardian','teacher','instructor','carer'].map(item=>
          <Pressable key={item} disabled={locked} accessibilityRole="radio" accessibilityState={{checked:role===item}}
            style={[s.choice,role===item&&s.active]} onPress={()=>setRole(item)}>
            <Text style={[s.label,role===item&&{color:'white'}]}>{item[0].toUpperCase()+item.slice(1)}</Text>
          </Pressable>)}</View>
        {!adult&&<Text style={s.body}>If your guardian already has a WVA guardian account, link it without a video. Otherwise, hand them the phone to record their statement. WVA will email them a setup link.</Text>}
        {!!role&&!!person.trim()&&<VerificationVideo busy={busy} onRecording={setRecording} statement={statement} clip={clip} change={change}/>}
      </View>}
      {invite&&<View style={s.card}>
        <Text style={s.title}>Invite a student</Text>
        {field('Student’s full name',student,setStudent)}
        {field('Student’s email',email,setEmail,true)}
        <BirthDatePicker value={dob} onChange={setDob} disabled={locked} student/>
        {field('eDofE ID (optional)',id,setId)}
        <Text style={s.title}>Parent or legal guardian consent</Text>
        <Text style={s.body}>Signed on {today.split('-').reverse().join('/')}</Text>
        {field('Type your full name to sign',signature,setSignature)}
        <Pressable accessibilityRole="checkbox" accessibilityState={{checked:consent}} disabled={locked} onPress={()=>setConsent(!consent)} style={s.check}>
          <Text style={s.title}>{consent?'☑':'☐'}</Text>
          <Text style={[s.body,{flex:1}]}>I confirm I am the parent or legal guardian of this student and agree to their participation in the Duke of Edinburgh’s Award programme and related communications.</Text>
        </Pressable>
      </View>}
      {!!error&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}
      {busy?<ActivityIndicator size="large" color="#102a43"/>:<>
        {(form||invite)&&!recording&&<Pressable accessibilityRole="button" style={s.button} onPress={()=>void run(true)}>
          <Text style={s.action}>{invite?'Send student invitation':adult?'Submit video for review':clip?'Link guardian and send video':'Link existing guardian'}</Text>
        </Pressable>}
        {!recording&&<Pressable accessibilityRole="button" onPress={()=>void run()}><Text style={s.link}>Refresh status</Text></Pressable>}
      </>}
      {adult&&!!data?.invitations.length&&<View style={s.card}><Text style={s.title}>Your invitations</Text>
        {data.invitations.map(row=><Text key={row.id} style={s.body}>{row.student_name} · {row.status==='registered'?'Registered':'Awaiting activation'}</Text>)}
      </View>}
    </ScrollView>
  </KeyboardAvoidingView>;
}
const s=StyleSheet.create({
  content:{padding:18,gap:15,paddingBottom:55},card:{borderRadius:16,padding:17,gap:14,backgroundColor:'#fffdf7'},
  kicker:{fontSize:12,fontWeight:'800',letterSpacing:1.2,color:'#735628'},
  heading:{color:'#102a43',fontSize:28,fontWeight:'800'},title:{color:'#102a43',fontSize:20,fontWeight:'700'},
  label:{fontSize:16,fontWeight:'600',color:'#102a43'},body:{color:'#40546a',fontSize:16,lineHeight:23},
  input:{padding:13,borderWidth:1,borderColor:'#98a9b5',backgroundColor:'#fff',borderRadius:9,fontSize:16,color:'#102a43'},
  choices:{flexDirection:'row',flexWrap:'wrap',gap:8},choice:{padding:12,borderRadius:12,borderWidth:1,borderColor:'#345571'},
  active:{backgroundColor:'#102a43'},check:{flexDirection:'row',gap:10},button:{backgroundColor:'#edc672',padding:16,borderRadius:12},
  action:{color:'#102a43',fontSize:17,textAlign:'center',fontWeight:'700'},link:{color:'#174a75',textAlign:'center',padding:12,fontSize:16,textDecorationLine:'underline'},
  success:{color:'#14532d',backgroundColor:'#dcfce7',padding:14,fontSize:16},error:{color:'#9d174d',backgroundColor:'#fce7ef',padding:14,fontSize:16},
});
