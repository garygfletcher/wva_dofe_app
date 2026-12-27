import {useState} from 'react';
import {View,Text,Linking} from 'react-native';
import {WebView} from 'react-native-webview';
import {Action,s} from './native-controls';
export default function NativeFilm({url,title}:{url:string;title?:string}){
 const [attempt,setAttempt]=useState(0),[failed,setFailed]=useState(false);
 const parsed=new URL(url),id=parsed.pathname.split('/').pop()||'';
 const origin='https://www.wartimevessels.org';
 parsed.searchParams.set('playsinline','1');parsed.searchParams.set('origin',origin);
 const html=`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="strict-origin-when-cross-origin"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0;background:#000;overflow:hidden}</style></head><body><iframe src="${parsed.href.replace(/&/g,'&amp;').replace(/"/g,'&quot;')}" title="Lesson film" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></body></html>`;
 return <View style={{marginVertical:16,gap:8}}>{!!title&&<Text style={s.text}>{title}</Text>}<View style={{width:'100%',aspectRatio:16/9,backgroundColor:'black'}}><WebView key={attempt} source={{html,baseUrl:origin+'/app/film/'}} style={{flex:1,backgroundColor:'black'}} allowsInlineMediaPlayback allowsFullscreenVideo javaScriptEnabled mediaPlaybackRequiresUserAction scrollEnabled={false} originWhitelist={['https://*','about:*']} onError={()=>setFailed(true)} onShouldStartLoadWithRequest={r=>{if(!r.isTopFrame||r.url==='about:blank'||r.url.startsWith(origin))return true;if(/^https:\/\/(?:[a-z0-9-]+\.)*(?:youtube(?:-nocookie)?\.com|googlevideo\.com|google\.com)(?:\/|$)/i.test(r.url))return true;if(/^https?:/.test(r.url))void Linking.openURL(r.url);return false}}/></View>{failed&&<Action label="Retry video" onPress={()=>{setFailed(false);setAttempt(attempt+1)}}/>}<Text style={{color:'#526375',textDecorationLine:'underline',paddingVertical:8}} accessibilityRole="link" onPress={()=>void Linking.openURL('https://www.youtube.com/watch?v='+encodeURIComponent(id))}>Open this film in YouTube ↗</Text></View>
}
