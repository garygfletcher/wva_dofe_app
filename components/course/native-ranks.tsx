import {DragCard,DropTarget} from './native-drag';
import {useEffect,useState} from 'react';
import {View,Text,Pressable,StyleSheet} from 'react-native';
import {Image} from 'expo-image';
import {Challenge} from '@/lib/native-course';
import {placeRank} from '@/lib/rank-placement';
import {Action,s,palette} from './native-controls';
export default function NativeRanks({group,busy,readOnly,onSave}:{group:Challenge;busy:boolean;readOnly:boolean;onSave:(id:string,answers:Record<string,string>)=>void}){
 const [selected,setSelected]=useState(''),[draft,setDraft]=useState(group.saved.answers);
 useEffect(()=>setDraft(group.saved.answers),[group.saved.answers]);
 const locked=group.questions.filter(q=>group.saved.results[q.id]?.correct).map(q=>q.id);
 const options=group.questions[0]?.options||[];
 const available=options.filter(o=>!locked.some(id=>group.saved.answers[id]===o.value)).sort((a,b)=>a.label.localeCompare(b.label));
 const chosen=options.find(o=>o.value===selected);
 const complete=group.saved.complete;
 const pending=JSON.stringify(draft)!==JSON.stringify(group.saved.answers);
 const place=(target:string,value=selected)=>{if(!value||busy||readOnly||complete)return;const next=placeRank(draft,locked,target,value);setDraft(next);setSelected('');onSave(group.id,next)};
 return <View style={s.panel}>
 <Text style={s.title}>{group.id==='ranks-officer'?'Build the officer rank ladder':'Build the ratings ladder'}</Text>
 <Text style={s.text}>Put the ranks in order, from the most junior at the top to the most senior at the bottom.</Text>
 {!complete&&<><Text style={styles.step}>1. Drag a rank card</Text><Text style={styles.hint}>Drag a card down to the ladder; hold near the bottom edge to scroll.</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:8,paddingBottom:10}}>{available.map(o=><DragCard key={o.value} scope={group.id} value={o.value} label={o.label} disabled={busy||readOnly}><Pressable accessibilityRole="button" accessibilityLabel={`Choose ${o.label}`} accessibilityState={{selected:selected===o.value,disabled:busy||readOnly}} disabled={busy||readOnly} onPress={()=>setSelected(o.value)} style={[styles.card,selected===o.value&&styles.selected]}>{o.image?<Image source={o.image} contentFit="contain" style={{height:70,width:'100%'}}/>:<View style={{height:70,justifyContent:'center'}}><Text style={styles.hint}>No separate badge</Text></View>}<Text style={styles.rank}>{o.label}</Text><Text style={styles.hint}>{selected===o.value?'Selected ✓':'Tap to choose'}</Text></Pressable></DragCard>)}</View><Text style={styles.step}>2. Drop it onto its place</Text><Text accessibilityLiveRegion="polite" style={styles.hint}>{chosen?`Place ${chosen.label} below.`:'Drag a card onto an empty or red place. You can also tap a card, then tap its place.'}</Text></>}
 <Text style={styles.end}>JUNIOR · START HERE ↓</Text>
 {group.questions.map((q,i)=>{const option=options.find(o=>o.value===draft[q.id]);const result=group.saved.results[q.id];const correct=!!result?.correct;const wrong=!!option&&result?.value===draft[q.id]&&!!result.message&&!correct;return <DropTarget key={q.id} scope={group.id} id={q.id} disabled={busy||readOnly||complete||correct} onDrop={v=>place(q.id,v)}><Pressable accessibilityRole="button" accessibilityLabel={`Position ${i+1}${i===0?', most junior':i===group.questions.length-1?', most senior':''}: ${option?.label||'empty'}${correct?', correct and saved':''}`} disabled={busy||readOnly||complete||correct||!selected} onPress={()=>place(q.id)} style={[styles.slot,correct&&styles.correct,wrong&&styles.wrong]}><Text style={styles.number}>{i+1}</Text>{option?.image&&<Image source={option.image} contentFit="contain" style={{width:52,height:56}}/>}<View style={{flex:1,gap:4}}><Text style={styles.rank}>{option?.label||'Place a rank here'}</Text><Text style={[styles.hint,correct&&{color:palette.green},wrong&&{color:palette.red}]}>{correct?'✓ Correct — saved':wrong?'Try another rank here':option?'Waiting to save':i===0?'Most junior':i===group.questions.length-1?'Most senior':'Tap to place your chosen card'}</Text></View></Pressable></DropTarget>})}
 <Text style={styles.end}>MOST SENIOR</Text>
 <Text style={styles.hint}>{locked.length} of {group.questions.length} ranks correctly placed. Correct ranks stay green and lock in place.</Text>
 {busy&&<Text accessibilityLiveRegion="polite" style={s.text}>Checking and saving…</Text>}
 {!busy&&pending&&!readOnly&&<Action label="Placement not saved — retry" onPress={()=>onSave(group.id,draft)}/>}
 {complete&&<Action label="Challenge passed and saved." green disabled onPress={()=>{}}/>}
 {readOnly&&!complete&&<Text style={styles.hint}>This lesson is read-only for this account.</Text>}
 </View>
}
const styles=StyleSheet.create({step:{fontSize:17,fontWeight:'700',color:palette.ink,marginTop:8},hint:{fontSize:14,lineHeight:20,color:'#526375'},card:{width:130,padding:12,gap:8,backgroundColor:'white',borderRadius:12,borderWidth:2,borderColor:palette.border},selected:{borderColor:palette.ink,backgroundColor:'#fff0c4'},rank:{fontSize:16,lineHeight:22,fontWeight:'700',color:palette.ink},end:{fontSize:12,fontWeight:'800',letterSpacing:1.5,color:'#82602a',paddingVertical:8},slot:{flexDirection:'row',gap:12,alignItems:'center',padding:12,borderWidth:1.5,borderStyle:'dashed',borderColor:palette.border,borderRadius:10,minHeight:78,backgroundColor:'white'},number:{fontSize:18,fontWeight:'800',color:palette.ink,width:23},correct:{backgroundColor:'#e2f1e8',borderColor:'#53876a',borderStyle:'solid'},wrong:{backgroundColor:'#fce9ec',borderColor:'#b25a68',borderStyle:'solid'}});
