import {studyView,type Study,type StudyActor,type StudyView,width,height} from './view'
import type {ForceRequest} from './pose'
import {bird} from './pip'
import {portrait} from './portrait'
import {furniture} from './furniture'
import {leg} from './legs'
import {arm} from './arm'
import {coat} from './coat'
import {gesture,volume,gravity} from './guides'
import {group} from './pen'
/** Layer order follows the live pose. An arm in front of the head and
 * an arm passing under it need different orders. Retain empty levels
 * so the caller can assign its own holds or visibility. */
export function studyLayers(v:Study):[string,string][]{
  if(v.pass==='volume')return [['Furniture',v.seat||v.bench?furniture(v):''],['Sections',volume(v)]]
  const far=arm(v,v.far),near=arm(v,v.side)
  const list:[string,string][]=[]
  if(v.seat)list.push(['Seat',furniture(v)])
  list.push(['FarArm',far.high+(v.seat?'':far.low)],['Body',leg(v,v.far)+leg(v,v.side)+coat(v)])
  if(v.seat)list.push(['OfferedHand',far.low])
  if(v.bench)list.push(['Bench',furniture(v)])
  const listen=v.q.beat==='listen'
  list.push(['NearArm',near.high+(listen?'':near.low)],['Head',portrait(v)])
  if(listen)list.push(['CuppedHand',near.low])
  list.push(['Pip',bird(v)])
  if(v.pass==='flow'||v.view.actionGuide)list.push(['Gesture',gesture(v)])
  else if(v.pass==='support')list.push(['Support',gravity(v)])
  return list
}
export function studyArt(v:Study){
  const content=studyLayers(v).map(([,paths])=>paths).join('')
  return group('study',content,v.mirror===1?'':`transform="translate(${width} 0) scale(-1 1)"`)
}
export function drawForce(actor:StudyActor,request:ForceRequest,options:StudyView={}){
  const v=studyView(actor,request,options)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" stroke-linejoin="round" stroke-linecap="round">${studyArt(v)}</svg>`
}
