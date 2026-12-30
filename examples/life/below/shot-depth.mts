/** A scene submits the complete uninterrupted camera path, even when a
 * worker is asked for a single frame. This chapter also ships at 4K. */
import {planDepth,type Projection,type DepthPart} from '../../../src/construction/camera-depth.ts'
import {type V,add,mul} from '../../../src/construction/space.ts'
import {shots,range} from './score.mts'
import {port} from './answer.mts'

type Path=(frame:number)=>Projection
export function depthPlan(t:number,camera:Path,parts:DepthPart[]){
  const next=shots.findIndex(shot=>shot.first>t)
  const index=(next<0?shots.length:next)-1
  const {first,part}=shots[index]!
  const last=(shots[index+1]?.first??range.end+1)-1
  return planDepth({shot:part,first,last,width:3840,height:2160,camera,parts})
}

export const clockSize={lo:-167,hi:14,r:568}
export function clockPosition([x,y,z]:V){
  const {basis:b,center}=port,k=-.928/372
  return add(add(add(center,b.z,x*k),b.y,y*k),b.x,z*k)
}
const back=clockPosition([0,0,clockSize.lo])
const mark=clockPosition([0,332,0])
const lock:DepthPart={id:'housing',modes:['flat','solid'],sample:()=>({
  points:[{name:'outer wall',world:back,flat:port.center},
    {name:'brass face',world:port.center,flat:port.center,normal:mul(port.basis.x,-1)}]
})}
const glass:DepthPart={id:'glass',parent:lock.id,modes:['flat'],sample:()=>({
  points:[{name:'mark',world:mark,flat:mark},{name:'strike',world:port.center,flat:port.center,contact:true}]
})}

const portraits=new WeakMap<Path,Map<number,ReturnType<typeof planDepth>>>()
export function windowPlan(t:number,path:Path){
  const first=t<=780?640:781
  const series=portraits.get(path)??new Map()
  if(!series.has(first))series.set(first,depthPlan(t,path,[lock,glass]))
  portraits.set(path,series)
  return series.get(first)!
}
