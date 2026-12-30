/** Where the River Climbs. All the acting marks, including the glance
 * between the two runners, are independent of the lens and the crop. */
import {type V,type P,mix,clamp,rad,lerp} from '../../../src/construction/space.ts'
import {type Aim} from '../../../src/construction/life/model.ts'
import {reaction,type FaceKey,type Beat} from '../../../src/construction/response/acting.ts'
import {ease} from '../../../src/construction/winding/spring.ts'
import {tracking,type Camera,type Plate} from '../../../src/construction/travel/course.ts'
import {type Motion} from '../../../src/construction/travel/stride.ts'
import {running,type Drive} from '../../../src/construction/travel/runner.ts'
import {shot} from '../poses.mts'
import type {View} from '../answer/oru.mts'
import {windowFrame,release} from './glove.mts'
import {oruRun,amaRun,road,first,rise,slab,count,stone} from './route.mts'
import {beat,blink,lens,type Take,worldTime} from './timeline.mts'
import {runBird,routeBird} from './flight.mts'

export type Options={edit?:Take,quality?:Aim['quality'],pass?:Aim['pass'],density?:number,plain?:boolean}
const oru:FaceKey[]=[
 [70,'smile',.862,.186],[89,'smile',.934,.383],[101,'smile',.92,.204],[116,'question',.69,.122],[132,'smile',.76,.34],[152,'wry',.61,.134],
 [178,'smile',.811,.452],[207,'question',.717,.157],[221,'alarm',.63,.213],[264,'smile',.741,.315],
 [290,'smile',.71,.218],[300,'question',.552,.102],[309,'alarm',.901,.377],[318,'worry',.854,.121],
 [332,'wry',.647,.026],[343,'smile',.826,.215],[354,'wry',.424,.016],[364,'worry',.476,.028],
 [373,'hush',.797,.348],[382,'smile',.92,.451],[390,'protest',.51,.23],[404,'smile',1,.542],
 [421,'smile',.849,.295],[456,'question',.619,.177],[479,'smile',.79,.29],[517,'question',.57,.177],[541,'hush',.625,.229],
 [555,'alarm',.851,.358],[567,'hush',.966,.524],[580,'question',.86,.138],[589,'hush',.69,.067],[599,'smile',.581,.127],
 [609,'smile',.96,.448],[616,'smile',.97,.344],[625,'smile',1,.544],[639,'smile',.927,.261],[671,'question',.675,.094],[702,'smile',.914,.262]]
const ama:FaceKey[]=[
 [70,'smile',.84,.331],[83,'question',.706,.22],[93,'wry',.573,.038],[105,'smile',.716,.295],[139,'smile',.883,.481],[156,'question',.549,.193],
 [191,'wry',.418,.121],[216,'hush',.524,.347],[268,'question',.463,.171],[288,'smile',.744,.241],
 [302,'question',.686,.11],[315,'alarm',.964,.454],[324,'worry',.681,.291],[337,'hush',.521,.147],
 [346,'question',.79,.233],[354,'wry',.651,.067],[370,'protest',.453,.125],[381,'hush',.812,.205],
 [391,'alarm',.865,.461],[399,'worry',.8,.235],[416,'smile',.782,.401],[434,'smile',.844,.23],[456,'alarm',.767,.261],
 [486,'smile',.716,.267],[534,'question',.71,.17],[551,'hush',.42,.143],[565,'question',.755,.307],
 [578,'alarm',.971,.45],[589,'hush',.69,.221],[599,'smile',.597,.172],[608,'smile',.922,.334],
 [618,'smile',1,.565],[628,'smile',.917,.315],[637,'question',.64,.148],[659,'smile',.752,.322],[700,'smile',.953,.432]]
export function framing(t:number,edit:Take={}){
  const w=worldTime(t),shot=lens(t,edit),{id,data}=shot
  const [angle,elevation,forward,height,x,width,distance,roll]=shot.view
  const s=oruRun.sAt(w)+forward
  const level=rise*clamp((s-first)/slab+.5,0,count)
  const here=road(s,x,level+height)
  const camera=tracking(here.p,here.yaw+angle,elevation,distance,width,roll)
  const window=t<=70?windowFrame(t,shot.view):undefined
  return {id,t,w,data,s,angle,x,height,level,width,camera,window,shot}
}
export type Frame=ReturnType<typeof framing>
export const camView=(v:Pick<Plate,'azimuth'|'elevation'>,opt:Options):View=>({
  azimuth:v.azimuth,elevation:v.elevation,pass:opt.pass??'color',quality:opt.quality??'detailed'
})
export const pulse=(w:number,a:number,b:number,c:number,d:number)=>ease(w,a,b)-ease(w,c,d)
export function party(frame:Frame,opt:Options={}){
  const {t,window}=frame
  if(!window)throw Error('The transfer window ends at the opening cut')
  const s=release(t,window,camView(window,opt))
  // Close to the lens, the bird crosses much faster than its two spectators.
  const mag=beat(t)([1,1],[26,1],[39,1.147],[47,1.424],[54,1.735],[61,2.353],[70,3.883])
  const [u,v]=window.view.pt(s.q.here)
  const transform=window.transform+(mag===1?'':' translate('+u+' '+v+') scale('+mag+') translate('+(-u)+' '+(-v)+')')
  const project=(p:V):P=>window.screen(mix(s.q.here,p,mag))
  return {frame,t,s,mag,transform,project}
}
export function viewOf(m:Motion,camera:Camera,id:string){
  const pivot:V=[0,id==='boots'?1.32:id==='look'||id==='above'?5.94:3.92,0]
  return camera.plate(m.place,pivot)
}
function runningPose(m:Motion,other:Motion,bird:ReturnType<typeof runBird>,a:boolean,frame:Frame,opt:Options){
  const {camera,w,id,data}=frame,who=a?'ama':'oru'
  const plate=viewOf(m,camera,id)
  const view=camView(plate,opt)
  const k=beat(w),phase=m.phase
  const preparing=pulse(w,355+(a?10:0),367+(a?10:0),
    371+(a?10:0),375+(a?10:0))
  const land=pulse(w,a?396:386,a?401:391,a?404:393,a?417:405)
  const rush=frame.w<444?pulse(w,337,357,409,431):0
  const shore=routeBird(w-3.86)
  const guide=bird.eye
  const glance=a?pulse(w,589,596,616,622):pulse(w,594,601,619,624)
  const check=a?pulse(w,317,322,336,342):0
  const glanceAt=other.place.world([0,other.root[1]+2.997,1.105])
  const toes=pulse(w,a?293:287,a?311:302,a?315:317,a?323:327)
  const landing=pulse(w,a?363:355,a?374:361,a?398:387,a?404:394)
  const focus=(point:V,mate:number,down=toes)=>{
    const water=mix(point,stone(1.14,m.lane,-.083),down)
    return m.place.local(mix(mix(water,stone(9.329,m.lane,.133),landing*.964),glanceAt,mate))
  }
  const look=focus(guide,glance+check)
  const face=focus(shore.point.p,(a?pulse(w,592,603,618,626):pulse(w,597,607,618,629))+.618*check,toes*.83)
  const [fx,fy,fz]=face
  const yaw=Math.atan2(fx,Math.max(.45,fz-.85))/rad
  const pitch=Math.atan2(6.559-fy,Math.max(.62,Math.hypot(fx,fz-.85)))/rad
  const turn=a?-1:1
  const reply=a?pulse(w,594,603,618,626):pulse(w,598,607,618,629)
  const body=turn*(14.67*reply+5.43*check)
  const lean=(a?14.15:19.65)+3.04*preparing+5.13*land+3.4*rush+3.1*pulse(w,437,454,555,576)
    -8.71*pulse(w,535,557,627,649)-3.21*pulse(w,280,297,328,347)
  const head:V=[lerp(clamp(yaw*.667,-41,41),turn*(a?41:47),reply)+2.585*m.wave(-.067)+turn*2.1,
    clamp(pitch*.624,-22,21)+1.851*Math.sin(2*Math.PI*(phase+.067))+6.773*land+1.75*preparing,
    -turn*(a?2.96:3.06)+3.687*m.wave(.046)+turn*(reply*7.84+3*m.air)+k([71,0],[119,3],[152,0],[301,4],[325,-3],[354,0],[555,3],[590,-4],[609,0],[626,4],[667,-2])]
  const drive:Drive={key:a,head,turn:body,lean,bank:-1.327+1.88*m.wave(.014)+turn*1.98*reply+3.712*m.air,
    energy:(1-.181*reply+.077*rush)*lerp(1,data.energy,pulse(w,341,356,409,428))}
  const job=shot(who,22,0,{...view,stroke:a?.87:.886,scarf:'none',seat:'none',prop:'none'})
  const actor=running(job,m,drive)
  const keys=a?ama:oru
  const lid=a?blink(w,92,144,187,235,278,305,341,375,401,438,477,525,562,592,617,644,681):
    blink(w,78,111,146,170,205,224,256,293,322,350,367,391,429,463,512,557,598,623,648,710)
  const faceBeat:Beat={time:w,keys,blink:lid,focus:look,lead:a?'left':'right',drop:11+11.757*m.wave(-.281)+7.13*m.air-7.94*land}
  const portrait=reaction(actor.v,faceBeat)
  return {actor,m,plate,drive,faceBeat,portrait,who,key:a,focus:look}
}
export type Player=ReturnType<typeof runningPose>
export function chase(frame:Frame,opt:Options={}){
  const {camera,w,t,data}=frame
  const flight=runBird(w,data.bank*pulse(w,341,357,408,424))
  const om=oruRun.at(w),am=amaRun.at(w)
  const o=runningPose(om,am,flight,false,frame,opt)
  const a=runningPose(am,om,flight,true,frame,opt)
  const plate=camera.plate(flight.point,[0,0,0])
  return {frame,t,w,o,a,bird:{...flight,plate}}
}
export type Race=ReturnType<typeof chase>
export function act(t:number,opt:Options={}){
  const frame=framing(t,opt.edit)
  return frame.window?{kind:'glove' as const,...party(frame,opt)}:{kind:'race' as const,...chase(frame,opt)}
}
export type Action=ReturnType<typeof act>
