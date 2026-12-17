import {swatKey,nearKey,limb} from './poses.mjs'
import * as H from '../hotel.mjs'
import * as C from './clerk.mjs'
import * as P from './props.mjs'
import {g,at,tr,fade,paint as u,path as p,line as l,oval as o,dot as d,box as b,times,clip,grad,spark,ink,cream,gold,wine,navy,dark,round as r,svg} from '../ink.mjs'
export const FPS=24,N=528,K=1920/1672
export const strikes=[68,108,121,133,143,151,159,174,188,201,208,215,230,246,254]
const timespan=Array.from({length:N},(_,i)=>i)
function chart(entries,f){
 let [t,...a]=entries[0]
 if(f<=t)return a
 for(const [end,...next] of entries.slice(1)){
  if(f<=end){
   const ratio=(1-Math.cos(Math.PI*(f-t)/(end-t)))/2
   return a.map((n,i)=>r(n+(next[i]-n)*ratio))
  }
  t=end;a=next
 }
 return a
}
const sample=(entries,f)=>chart(entries,f)[0]
const pulse=(f,rows)=>strikes.reduce((v,t)=>f>=t+rows[0][0]&&f<=t+rows.at(-1)[0]?sample(rows,f-t):v,0)
const press=f=>pulse(f,[[-1,0],[0,16],[1,16],[3,0]])
const push=f=>sample([[458,0],[461,15],[463,15],[466,0]],f)
const small=1222,large=1210,floor=766,scale=3.05
const boom=f=>f<461?0:Math.exp(-(f-461)*.116)
const kick=f=>boom(f)*Math.sin((f-461)*2.4+.4)
function tip(f){
 const [x,y,s]=chart([[0,700,-320,0],[20,700,-320,0],[37,311,-198,1],[54,-24,-107,2],[61,0,-75,3],[65,0,-114,3],[67,0,0,3],[69,0,0,3],[76,0,-84,4],[91,0,-57,2],[102,0,-114,1],[107,0,0,1],[254,0,0,1],[258,0,-76,3],[262,2,-88,4],[267,104,-193,5],[276,584,-349,7]],f)
 const bounce=pulse(f,[[0,0],[1,0],[3,-50],[4,-68],[6,0]])
 const t=strikes.findLast(t=>t<=f),next=strikes.find(t=>t>f)??260
 const lift=f>106&&f<254&&t&&f-t>1?
  -Math.min(95,(next-t)*9)*Math.sin(Math.PI*(f-t-1)/(next-t-1)):0
 return [x,y+(f>253?bounce:lift)+press(f),Math.round(f>106&&f<254?2+1.7*Math.sin(f*.43):s)]
}
const reveal=f=>sample([[0,936],[367,936],[381,620],[398,97],[405,-22],[411,6],[416,0]],f)
function head(f){
 const base=chart([[0,7,33,-7],[25,-1,20,-5],[56,5,37,-8],[67,5,37,-8],[71,-9,-16,3],[79,-2,6,-2],[91,0,0,0],
  [112,1,3,-1],[161,0,0,0],[178,-6,2,-3],[201,4,8,1],[221,12,14,4],[234,16,9,3],[249,-7,2,-3],[260,-46,-18,-9],[266,-8,10,0],[271,78,21,11],[276,104,18,12],[286,44,11,6],[304,-4,0,-4],[318,0,-9,-3],[334,4,24,-7],[352,7,36,-8],[377,4,23,-6],[399,6,38,-8],[407,-8,9,-1],[414,1,24,-6],[427,0,19,-6],[442,-21,3,-9],[456,-31,-10,-12],[460,-31,-10,-12],[462,-67,-39,-14],[467,-38,-62,-4],[471,-29,-74,-6],[478,-14,-34,0],[485,-16,-49,-3],[494,-11,-39,-1],[503,-10,-23,0],[509,-9,-41,-2],[522,-5,-39,-2]],f)
 const j=pulse(f,[[0,0],[1,1],[3,-.38],[5,0]])*(f>75&&f<254?1:0)
 const sleep=sample([[0,127],[26,136],[67,127],[72,92],[84,101],[101,0],[313,0],[345,127],[377,134],[400,127],[406,133],[421,132],[439,0]],f)
 return [base[0]-j*4+kick(f)*12,base[1]+sleep-j*5+kick(f)*8,base[2]-j*1.7+kick(f)*2]
}
const reaction=[[0,'asleep'],[70,'slit'],[73,'peek'],[80,'dozy'],[88,'tired'],[121,'slit'],[124,'tired'],[167,'look'],[175,'slit'],[178,'tired'],[189,'asleep'],[193,'slit'],[196,'tired'],[209,'glare'],[217,'squint'],[229,'glare'],[259,'squint'],[265,'glare'],[282,'look'],[289,'tired'],[308,'slit'],[311,'asleep'],[406,'slit'],[412,'asleep'],[422,'slit'],[432,'tired'],[437,'look'],[442,'up'],[461,'squint'],[466,'wide'],[486,'smile'],[502,'squint'],[505,'smile']]
const lips=[[0,'small'],[11,'snore'],[41,'small'],[57,'snore'],[71,'small'],[78,'flat'],[175,'fedup'],[206,'grit'],[225,'fedup'],[257,'grit'],[281,'flat'],[316,'small'],[336,'snore'],[364,'small'],[384,'snore'],[406,'small'],[428,'flat'],[443,'small'],[461,'grit'],[464,'gasp'],[467,'yell'],[482,'gasp'],[485,'small'],[487,'grin']]
export const lean=f=>sample([[0,0],[245,0],[258,-21],[266,14],[271,104],[277,133],[287,75],[304,0],[460,0],[464,-22],[477,0]],f)
export function stage(late=false, anatomy){
 const layers=[],tracks=[]
 const F=f=>late&&f>=457?Math.max(456,f-4):f
 function channel(target,property,values,pivot){
   const keys=values.map((value,i)=>({time:i/FPS,value,ease:'linear'}))
    .filter((_,i)=>!i||i===N-1||values[i-1]!==values[i]||values[i]!==values[i+1])
   tracks.push({id:target+'-'+property,target,property,keys,...(pivot?{pivot:{kind:'point',space:'document',x:pivot[0]*K,y:pivot[1]*K}}:{})})
 }
 function track(id,prop,fn,pivot){
   const m=prop==='x'?K:prop==='y'?-K:1
   const ambient=['clouds','wake','beacon','littleshine','hugeshine'].includes(id)
   channel(id,prop,timespan.map(f=>+((fn(ambient?f:F(f))*m).toFixed(5))),pivot)
 }
 const xy=(id,fn)=>['x','y'].forEach((q,i)=>track(id,q,f=>fn(f)[i]))
 const rot=(id,x,y,fn)=>track(id,'rotation',fn,[x,y])
 const opacity=(id,fn)=>track(id,'opacity',fn)
 function bank(id,pose,art){
   const names=new Map(),ranges=[]
   for(const f of timespan){
     const v=pose(F(f)),key=JSON.stringify(v)
     if(!names.has(key))names.set(key,{id:id+'-'+names.size,value:v})
     const drawing=names.get(key).id
     if(ranges.at(-1)?.drawing===drawing)ranges.at(-1).end++
     else ranges.push({start:f,end:f+1,drawing})
   }
   const rows=[...names.values()]
   layers.push({id,drawings:rows.map(r=>r.id),ranges})
   return g(id,rows.map(({id,value},i)=>g(id,art(value,id),'opacity="'+Number(i===0)+'"')).join(''))
 }
 const swap=(id,list,fn)=>bank(id,f=>list.findLast(([t])=>t<=f)[1],fn)
 const face=bank('eyes',f=>C.expression(reaction,f),C.eyes)+C.muzzle()+swap('mouth',lips,C.lips)
 const clerk=g('skull',g('frizz',C.frazzle())+C.ears()+g('backHat',C.hat())+C.skull()+face+g('frontHat',C.hat().replace('id="hat"','id="falling"')))
 opacity('backHat',f=>Number(f<464));opacity('frontHat',f=>Number(f>=464))
 xy('skull',head);rot('skull',504,519,f=>head(f)[2])
 opacity('frizz',f=>sample([[460,0],[461,1],[478,1],[482,0]],f))
 xy('falling',f=>chart([[0,0,0],[459,0,0],[461,0,-13],[466,36,-285],[476,74,-488],[488,119,-386],[496,134,-181],[502,105,56],[505,103,10],[511,101,48],[515,101,40],[519,101,45]],f))
 rot('falling',413,241,f=>sample([[460,0],[472,150],[489,322],[502,402],[505,388],[512,399],[518,395]],f))
 rot('earL',341,371,f=>sample([[0,0],[33,0],[36,-13],[39,7],[44,0],[460,0],[463,-34],[471,12],[481,0]],f))
 rot('earR',598,316,f=>pulse(f,[[0,0],[2,9],[6,0]])+kick(f)*23)
 track('tail','x',f=>15*Math.sin(f*.045)+kick(f)*25)
 rot('tail',142,770,f=>8*Math.sin(.045*f)+sample([[244,0],[265,-18],[278,18],[308,0],[460,0],[465,-27],[485,0]],f))
 if(anatomy){
   xy('body',f=>anatomy.posture(f).shift)
   rot('tilt',490,720,f=>anatomy.posture(f).rotation)
 } else {
 track('body','x',lean)
 track('body','y',f=>Math.max(0,head(f)[1]-40)*.72+Math.sin(f*.08)*3+sample([[458,0],[466,-31],[476,-22],[527,-22]],f))
 }
 xy('bow',f=>[head(f)[0]*.8,head(f)[1]*.95])
 rot('bow',579,576,f=>head(f)[2]*.74+kick(f)*9)
 if(!anatomy) track('nearArm','x',f=>lean(f)*.12)
 for(const [id,x,y,i] of [['seven',865,171,1],['fourteen',1012,298,2],['lastKey',842,431,3]]){
  rot(id,x,y,f=>Math.sin(f*.05+i)*2+Math.sin(f*.55)*boom(f)*(38+i*7))
 }
 track('clouds','x',f=>f*.092)
 track('wake','x',f=>7*Math.sin(f*.063))
 opacity('beacon',f=>.09+.67*Math.pow((Math.cos(f*.054)+1)*.5,5))
 opacity('lantern',f=>.99-.02*Math.sin(.3*f)-.34*Math.abs(kick(f)))
 const part=(name,near,side)=>bank(name,anatomy.exposure,f=>anatomy.drawArm(f,near)[side])
 const back=anatomy?part('sleeve',false,'outer'):bank('sleeve',swatKey,f=>limb(f,lean(f)).sleeve)
 const hand=anatomy?part('swat',false,'front'):bank('swat',swatKey,f=>limb(f,lean(f)).front)
 const shoulder=anatomy?part('shoulder',true,'outer'):''
 const near=anatomy?part('plant',true,'front'):g('nearArm',bank('plant',nearKey,f=>{
   const a=limb(f,0,true)
   return a.sleeve+a.front
 }))
 const handset=bank('curl',f=>f>279?0:tip(f)[2],v=>P.tentacle(small,604,(v-3)*11,0))
 xy('guest',tip)
 opacity('guest',f=>Number(f>=19&&f<277))
 const basic=g('small',at(small,floor,P.bell('little',wine)+g('ping',P.waves(false))))
 xy('small',f=>chart([[0,0,0],[270,0,0],[271,75,-29],[272,159,-61],[275,476,-115],[279,755,-102]],f))
 rot('small',1222,711,f=>sample([[269,0],[270,5],[272,26],[279,161]],f))
 track('littlebutton','y',press)
 rot('littlegong',1222,725,f=>pulse(f,[[0,0],[1,-5],[3,3],[5,-1],[6,0]]))
 opacity('ping',f=>pulse(f,[[-1,0],[0,1],[3,.78],[5,0]]))
 opacity('littleshine',f=>.23+.77*Math.pow(Math.cos(.12*f),6))
 const big=g('giant',at(large,floor,P.bell('huge',late?'#087e7c':'#a91e36')+g('roar',P.waves(true)),0,scale))
 track('giant','x',reveal)
 track('hugebutton','y',f=>push(f)*scale)
 rot('hugegong',large,655,f=>kick(f)*4)
 opacity('hugeshine',f=>.18+.82*Math.pow(Math.sin(f*.11),8))
 opacity('roar',f=>sample([[460,0],[461,1],[469,.9],[474,0]],f))
 const cap=floor-162*scale
 const returnArm=g('topArm',P.tentacle(large,cap,0,1))
 xy('topArm',f=>chart([[0,630,-134],[401,630,-134],[419,104,-79],[432,-13,-47],[443,0,-56],[456,0,-103],[460,0,0],[463,0,0],[470,81,-133],[480,568,-223]],f).map((v,i)=>v+(i?scale*push(f):0)))
 opacity('topArm',f=>Number(f>=400&&f<=480))
 const mover=g('mover',P.tentacle(1483,586,11,0))
 xy('mover',f=>[reveal(f)+sample([[410,0],[429,350]],f),sample([[408,0],[425,-94]],f)])
 opacity('mover',f=>Number(f>=366&&f<430))
 const shake=g('impact',times(18,i=>at(1210,565,p('M-9 486L0 368L12 490Z','#ffe594'),20*i)))+
  g('hit',b(-20,-20,1750,1000,'#fff3b6'))
 opacity('hit',f=>f===461?.44:f===462?.12:0)
 opacity('impact',f=>sample([[460,0],[461,.96],[463,.4],[466,0]],f))
 const torso=anatomy?g('body',g('tilt',C.torso(true).replace('id="body"','id="uniform"'))):C.torso()
 const room=H.room()+C.tail()+clip('below',b(-100,-100,1900,852,ink),back+torso+C.bow())+H.desk()+shoulder+clerk+near+hand
 const marks=g('tap',at(1167,611,p('M0 0Q-17 -39 -11 -53Q-1 -40 0 0ZM9 1Q22 -40 39 -35Q34 -24 9 1ZM24 8Q50 -9 64 -4Q63 3 24 8Z','#fff0ae')))+
  g('trail',l('M1303 630Q1353 648 1412 638M1327 657Q1354 663 1385 662','#ffda9f',4))
 opacity('tap',f=>sample([[269,0],[270,1],[271,1],[274,0]],f))
 xy('tap',f=>chart([[270,0,0],[274,47,-50]],f))
 opacity('trail',f=>sample([[273,0],[276,.86],[280,0]],f))
 xy('trail',f=>chart([[273,0,0],[280,139,-4]],f))
 const action=marks+basic+g('guest',handset)+big+mover+returnArm+shake
 const paint=svg(room+action,grad("glove",["#754953","#53323e","#382333"],65)+H.colors+C.colors+P.colors)
 const shot={width:1920,height:1080,frames:N,fps:FPS,background:'#15283a',title:'Ring Twice'}
 const motion={version:1,seed:105,presets:[],tracks,sequences:[]}
 const exposures={version:1,frames:N,fps:FPS,layers}
 return {art:paint,shot,motion,exposures}
}
export function cameras(late){
 const camera=(f,x,y,scale)=>({frame:f,x:r(x*K),y:r(y*K),scale})
 const shot=(id,start,end,camera,notes)=>({id,project:'study',motionStartFrame:start,durationFrames:end-start,camera,notes,visibility:[]})
 const d=late?4:0
 return [
  shot('midnight',0,103,[camera(0,836,470.25,1),camera(102,834,474,1.035)],'Guest enters from the right. One ring.'),
  shot('insist',103,167,[camera(0,1222,584,2.19),camera(63,1222,589,2.37)],'Brass and fingertip. Accelerate.'),
  shot('patience',167,239,[camera(0,504,409,1.93),camera(71,520,410,2.14)],'Hold the eyes while the bell continues off camera.'),
  shot('dismiss',239,356,[camera(0,879,497,1.095),camera(69,879,497,1.095),camera(116,882,483,1.06)],'Wind up and swat. Wait for sleep.'),
  shot('upgrade',356,N,[camera(0,836,470.25,1),camera(104+d,836,470.25,1),camera(105+d,842,461,1.067),camera(107+d,825,483,1.055),camera(109+d,855,466,1.044),camera(113+d,830,468,1.023),camera(119+d,836,470.25,1)],'A bigger bell. Smile for the customer.')]
}
