import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import { File, Paths } from 'expo-file-system';
import * as Picker from 'expo-image-picker';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useIsFocused } from '@react-navigation/native';
import { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Clip } from '@/lib/family';

const limit = 200 * 1024 * 1024;
export function discardVideo(clip: Clip | null) {
  if (!clip?.uri.startsWith(Paths.cache.uri.replace(/\/$/, '') + '/')) return;
  try { new File(clip.uri).delete(); } catch { /* OS may already have purged this cache file. */ }
}

function Preview({uri}: {uri:string}) {
  const player = useVideoPlayer(uri);
  return <VideoView style={s.video} player={player} contentFit="contain" nativeControls />;
}

export default function VerificationVideo({clip, change, busy, statement, onRecording}: {
  clip: Clip | null; change:(clip: Clip|null)=>void; busy:boolean; statement:string; onRecording:(active:boolean)=>void;
}) {
  const camera = useRef<CameraView>(null);
  const [, allowCamera] = useCameraPermissions();
  const [, allowMic] = useMicrophonePermissions();
  const focused = useIsFocused();
  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const mounted = useRef(true);
  const running = useRef(false);
  useEffect(() => {
    mounted.current = true;
    const sub = AppState.addEventListener('change', state => {
      if (state !== 'active') {
        if (running.current) camera.current?.stopRecording();
        setVisible(false);
        setReady(false);
      }
    });
    return () => { mounted.current = false; sub.remove(); };
  }, []);
  function accept(uri:string, bytes?:number) {
    const ext = uri.split('.').pop()?.toLowerCase() || '';
    const type = ({mov:'video/quicktime',mp4:'video/mp4',m4v:'video/x-m4v',webm:'video/webm'} as Record<string,string>)[ext];
    const next = {uri, type, name: 'verification.' + ext};
    if (!mounted.current || !type || (bytes ?? new File(uri).size) > limit) {
      discardVideo(next);
      if (mounted.current) Alert.alert('Choose a different video', 'Use MP4, MOV, M4V or WebM up to 200 MB.');
      return;
    }
    change(next);
    setVisible(false);
    setReady(false);
  }
  async function choose(capture:boolean) {
    setChoosing(true);
    try {
      if (capture) {
        if (!(await allowCamera()).granted || !(await allowMic()).granted) {
          Alert.alert('Camera and microphone needed','Allow both in Settings or choose a video instead.',[
            {text:'Cancel'}, {text:'Settings',onPress:()=>void Linking.openSettings()}]);
          return;
        }
        setVisible(true);
      } else {
        const result = await Picker.launchImageLibraryAsync({ mediaTypes:['videos'], allowsEditing:false });
        if (!result.canceled) accept(result.assets[0].uri, result.assets[0].fileSize);
      }
    } catch { Alert.alert('Could not open video', 'Check permissions and try again.'); }
    finally { setChoosing(false); }
  }
  async function record() {
    if (!ready || !camera.current || running.current) return;
    running.current = true;
    setRecording(true);
    onRecording(true);
    try {
      const file = await camera.current.recordAsync({maxFileSize:limit});
      if (file?.uri) accept(file.uri);
      else if (mounted.current) Alert.alert('No recording saved', 'Please record again.');
    } catch { if (mounted.current) Alert.alert('Recording interrupted', 'Please try another take.'); }
    finally { running.current = false; setRecording(false); onRecording(false); }
  }
  return <View style={{gap:12}}>
    <Text style={s.title}>Read aloud on camera</Text>
    <Text style={s.statement}>{statement}</Text>
    {clip ? <>
      <Preview uri={clip.uri}/>
      <Text style={s.copy}>Play the video and check the sound before sending it for review.</Text>
      <Pressable disabled={busy} accessibilityRole="button" onPress={()=>change(null)} style={s.button}><Text style={s.text}>Discard and try again</Text></Pressable>
    </> : visible && focused ? <>
      <CameraView ref={camera} style={s.video} mode="video" facing="front" mute={false} videoQuality="480p"
        onCameraReady={()=>setReady(true)}
        onMountError={()=>{setVisible(false);setReady(false);Alert.alert('Camera unavailable','Choose a video or try again.');}}/>
      <Pressable accessibilityRole="button" disabled={!ready} style={[s.button,{backgroundColor:'#8b2636'}]}
        onPress={()=>recording ? camera.current?.stopRecording() : void record()}>
        <Text style={s.text}>{recording ? '■ Stop recording' : ready ? '● Start recording' : 'Starting camera…'}</Text>
      </Pressable>
      {!recording && <Pressable accessibilityRole="button" onPress={()=>{setVisible(false);setReady(false);}}><Text style={s.title}>Close camera</Text></Pressable>}
    </> : <>
      <Text style={s.copy}>Only the adult should appear in the video. Nothing is uploaded until you submit. Maximum 200 MB.</Text>
      {Platform.OS !== 'web' && <Pressable disabled={busy||choosing} style={s.button} accessibilityRole="button" onPress={()=>void choose(true)}><Text style={s.text}>Open front camera</Text></Pressable>}
      <Pressable disabled={busy||choosing} style={s.button} accessibilityRole="button" onPress={()=>void choose(false)}><Text style={s.text}>Choose an existing video</Text></Pressable>
    </>}
  </View>;
}
const s = StyleSheet.create({
  video:{width:'100%',height:250,backgroundColor:'#102a43',borderRadius:10},
  statement:{fontSize:18,lineHeight:25,fontWeight:'500',color:'#102a43',backgroundColor:'#e9f2fa',padding:14,borderRadius:10},
  copy:{color:'#425265',fontSize:16,lineHeight:22},title:{fontWeight:'700',fontSize:17,color:'#102a43'},
  button:{padding:14,borderRadius:10,backgroundColor:'#102a43'},text:{fontSize:16,color:'#fff',textAlign:'center',fontWeight:'700'},
});
