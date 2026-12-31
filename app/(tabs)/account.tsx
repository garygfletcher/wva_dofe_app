import MemberSignIn from '@/components/auth/member-sign-in';
import Constants from 'expo-constants';
import * as Application from 'expo-application';
import {Ionicons} from '@expo/vector-icons';
import WalletCard from '@/components/membership/wallet-card';
import {useRouter} from 'expo-router';
import {Alert,Linking,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useAuth} from '@/contexts/auth-context';
import {WEBSITE_ORIGIN} from '@/lib/course';

export default function AccountScreen(){
 const router=useRouter();const {session,logout}=useAuth();
 const version=Application.nativeApplicationVersion||Constants.expoConfig?.version||'-';
 const build=Application.nativeBuildVersion||Constants.expoConfig?.ios?.buildNumber;
 const openExternal=async(url:string)=>{try{await Linking.openURL(url)}catch{Alert.alert('Unable to open link','Please try again shortly.')}};
 if(!session) return <MemberSignIn/>;
 const onSignOut=async()=>{await logout();router.navigate('/(tabs)')};
 return <SafeAreaView style={s.screen} edges={['top']}><ScrollView contentContainerStyle={s.content}>
 <View style={s.heading}><View style={s.avatar}><Ionicons name="person-outline" size={28} color="#102a43"/></View><View style={{flex:1,gap:4}}><Text style={s.title}>My Account</Text><Text style={s.body}>Your details and WVA membership</Text></View></View>
 <View style={s.card}><Text style={s.cardTitle}>Your details</Text><Text style={s.label}>NAME</Text><Text selectable style={s.value}>{session?.user.name||'-'}</Text><Text style={s.label}>EMAIL</Text><Text selectable style={s.value}>{session?.user.email||'-'}</Text></View>
 {(session.user.member_type === 'guardian' || session.user.member_type === 'sea_skills_participant') &&
   <View style={s.card}>
     <Text style={s.cardTitle}>DofE access</Text>
     <Text style={s.body}>{session.user.member_type === 'guardian' ? 'Verify your identity, invite students and check invitations.' : 'Add your guardian or check their approval status.'}</Text>
     <Pressable accessibilityRole="button" style={s.primary} onPress={() => router.push('/family')}>
       <Ionicons name="people-outline" size={22} color="white"/>
       <Text style={s.primaryText}>{session.user.member_type === 'guardian' ? 'Manage student access' : 'Guardian verification'}</Text>
     </Pressable>
   </View>}
 {session.user.member_type==='custodian'&&<View style={s.card}><Text style={s.cardTitle}>My fleet</Text><Text style={s.body}>Add a boat, edit vessel details, upload photos or invite crew.</Text><Pressable style={s.primary} accessibilityRole="button" onPress={()=>router.push('/fleet')}><Text style={s.primaryText}>Manage my fleet</Text></Pressable></View>}
 <Pressable accessibilityRole="button" onPress={()=>router.push('/join-crew')}><Text style={s.link}>Join a crew by invitation</Text></Pressable>
 <WalletCard/>
 <View style={s.card}><Text style={s.cardTitle}>Get in touch</Text><Text style={s.body}>A question about your membership or a lesson? We’re here to help.</Text><Pressable accessibilityRole="button" onPress={()=>router.push('/contact')} style={s.primary}><Ionicons name="chatbubbles-outline" size={22} color="white"/><Text style={s.primaryText}>Contact us</Text><Ionicons name="arrow-forward" size={20} color="white"/></Pressable><Pressable accessibilityRole="link" accessibilityLabel="Email signals at wartimevessels.org" style={s.row} onPress={()=>void openExternal('mailto:signals@wartimevessels.org')}><Ionicons name="mail-outline" size={22} color="#937039"/><Text style={s.link}>signals@wartimevessels.org</Text></Pressable></View>
 <View style={s.card}><Text style={s.cardTitle}>Policies and support</Text>{[{title:'Privacy policy',description:'How we look after your information',path:'/privacy',icon:'shield-checkmark-outline' as const},{title:'Complaints process',description:'Our policy register and complaints information',path:'/policies/policy-register',icon:'document-text-outline' as const}].map(item=><Pressable key={item.path} accessibilityRole="link" accessibilityLabel={`${item.title}, opens website`} style={s.row} onPress={()=>void openExternal(WEBSITE_ORIGIN+item.path)}><Ionicons name={item.icon} size={24} color="#937039"/><View style={{flex:1,gap:4}}><Text style={s.link}>{item.title}</Text><Text style={s.small}>{item.description}</Text></View><Ionicons name="open-outline" size={18} color="#526375"/></Pressable>)}</View>
 <Pressable accessibilityRole="button" accessibilityLabel="Sign out of your account" onPress={()=>void onSignOut()} style={s.signOut}><Ionicons name="log-out-outline" size={22} color="#102a43"/><Text style={s.signOutText}>Sign out</Text></Pressable>
 <Text style={[s.small,{textAlign:'center'}]}>The WVA · Version {version}{build?` · Build ${build}`:''}</Text>
 </ScrollView></SafeAreaView>
}
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:'#f3ead6'},content:{padding:20,gap:18,paddingBottom:36},heading:{flexDirection:'row',gap:14,alignItems:'center',paddingVertical:8},avatar:{width:58,height:58,borderRadius:29,backgroundColor:'#fffdf7',alignItems:'center',justifyContent:'center'},title:{fontSize:28,lineHeight:34,fontWeight:'800',color:'#102a43'},body:{fontSize:16,lineHeight:24,color:'#475569'},small:{fontSize:14,lineHeight:21,color:'#526375'},card:{backgroundColor:'#fffdf7',padding:20,borderRadius:16,borderWidth:1,borderColor:'#ded5c3',gap:12},cardTitle:{fontSize:20,lineHeight:26,fontWeight:'700',color:'#102a43'},label:{fontSize:12,letterSpacing:1.2,fontWeight:'700',color:'#526375',marginTop:4},value:{fontSize:18,lineHeight:26,color:'#102a43'},row:{flexDirection:'row',alignItems:'center',gap:12,minHeight:48,paddingVertical:10},link:{fontSize:16,lineHeight:23,fontWeight:'600',color:'#102a43',flexShrink:1},primary:{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:'#102a43',padding:16,borderRadius:12},primaryText:{flex:1,fontSize:17,fontWeight:'700',color:'white'},signOut:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10,minHeight:52,borderWidth:1,borderColor:'#b9ac91',borderRadius:12},signOutText:{fontSize:17,fontWeight:'700',color:'#102a43'}
});
