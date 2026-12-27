import {createContext,useContext,useEffect,useRef,useState,ReactNode} from 'react';
import {View,Text,PanResponder} from 'react-native';
type Target={scope:string;view:View;drop:(value:string)=>void};
type Drag={scope:string;value:string;label:string;x:number;y:number};
const Context=createContext<{targets:Map<string,Target>;move:(d:Drag|null)=>void;finish:(d:Drag)=>void}|null>(null);
export function DragProvider({children,onEdgeScroll}:{children:(dragging:boolean)=>ReactNode;onEdgeScroll?:(delta:number)=>void}){
 const targets=useRef(new Map<string,Target>()),root=useRef<View>(null),offset=useRef({x:0,y:0});const [drag,setDrag]=useState<Drag|null>(null);
 const latestDrag=useRef(drag);latestDrag.current=drag;const scroll=useRef(onEdgeScroll);scroll.current=onEdgeScroll;
 useEffect(()=>{if(!drag)return;const timer=setInterval(()=>{root.current?.measureInWindow((_x,y,_w,h)=>{const current=latestDrag.current;if(!current)return;if(current.y<y+85)scroll.current?.(-16);else if(current.y>y+h-85)scroll.current?.(16)})},50);return()=>clearInterval(timer)},[!!drag]); // eslint-disable-line react-hooks/exhaustive-deps
 const finish=(d:Drag)=>{setDrag(null);let placed=false;targets.current.forEach(t=>{if(t.scope!==d.scope)return;t.view.measureInWindow((x,y,w,h)=>{if(!placed&&d.x>=x&&d.x<=x+w&&d.y>=y&&d.y<=y+h){placed=true;t.drop(d.value)}})})};
 return <Context.Provider value={{targets:targets.current,move:setDrag,finish}}><View ref={root} style={{flex:1}} onLayout={()=>root.current?.measureInWindow((x,y)=>{offset.current={x,y}})}>{children(!!drag)}{drag&&<View pointerEvents="none" style={{position:'absolute',left:Math.max(0,drag.x-offset.current.x-65),top:drag.y-offset.current.y-55,width:130,padding:12,backgroundColor:'#102a43',borderRadius:10,zIndex:100,elevation:10}}><Text style={{color:'white',fontWeight:'700',textAlign:'center'}}>{drag.label}</Text></View>}</View></Context.Provider>
}
export function DragCard({scope,value,label,disabled,children}:{scope:string;value:string;label:string;disabled?:boolean;children:ReactNode}){
 const context=useContext(Context);const latest=useRef({context,scope,value,label,disabled});latest.current={context,scope,value,label,disabled};
 const gesture=useRef(PanResponder.create({onMoveShouldSetPanResponderCapture:(_,g)=>!latest.current.disabled&&(Math.abs(g.dx)>8||Math.abs(g.dy)>8),onPanResponderGrant:e=>{const p=latest.current;p.context?.move({scope:p.scope,value:p.value,label:p.label,x:e.nativeEvent.pageX,y:e.nativeEvent.pageY})},onPanResponderMove:e=>{const p=latest.current;p.context?.move({scope:p.scope,value:p.value,label:p.label,x:e.nativeEvent.pageX,y:e.nativeEvent.pageY})},onPanResponderRelease:e=>{const p=latest.current;p.context?.finish({scope:p.scope,value:p.value,label:p.label,x:e.nativeEvent.pageX,y:e.nativeEvent.pageY})},onPanResponderTerminate:()=>latest.current.context?.move(null),onPanResponderTerminationRequest:()=>false})).current;
 return <View {...gesture.panHandlers}>{children}</View>
}
export function DropTarget({scope,id,onDrop,disabled,children}:{scope:string;id:string;onDrop:(value:string)=>void;disabled?:boolean;children:ReactNode}){
 const context=useContext(Context),ref=useRef<View>(null),callback=useRef(onDrop);callback.current=onDrop;
 useEffect(()=>{const key=scope+':'+id;if(!disabled&&ref.current)context?.targets.set(key,{scope,view:ref.current,drop:value=>callback.current(value)});return()=>{context?.targets.delete(key)}},[context?.targets,scope,id,disabled]);
 return <View ref={ref} collapsable={false}>{children}</View>
}
