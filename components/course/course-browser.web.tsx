import { Linking, Pressable, Text, View } from 'react-native';
import { type CourseLaunch, isWebsiteUrl, WEBSITE_ORIGIN } from '@/lib/course';

export default function CourseBrowser({ launch }: { launch: CourseLaunch; onRetry: () => void; onSessionExpired: () => void }) {
  const url = launch.destination_url && isWebsiteUrl(launch.destination_url) ? launch.destination_url : `${WEBSITE_ORIGIN}/dofe`;
  return <View style={{padding:24,gap:20}}><Text>Open the live course on the website. Sign in there to access your saved progress.</Text><Pressable onPress={() => {void Linking.openURL(url);}} style={{backgroundColor:'#102a43',padding:16,borderRadius:8}}><Text style={{color:'white'}}>Open live course</Text></Pressable></View>;
}
