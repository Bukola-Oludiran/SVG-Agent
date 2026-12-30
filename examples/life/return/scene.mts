import {type Take,act,type Frame} from './score.mts'
import {type Options,type CameraName,figures} from './camera.mts'
import {fireflies,finish} from './light.mts'
import {dawn,stations} from './sky.mts'
import {gate} from './gate.mts'
import {rail,roadway,shadows} from './bridge.mts'
import {doc,group,paint,rect} from './palette.mts'

export const levels=['Sky','Spires','Bridge','Gate','Shadows','Rear','Front','Light'] as const
export type Level=typeof levels[number]
export function compose(f:Frame,view:CameraName,options:Options={}){
  const {cam,players}=figures(f,view,options),{t}=f,night=view==='tower'
  const layers:Record<Level,string>={
    Sky:dawn(cam,t,night),Spires:stations(cam,t,night),Bridge:roadway(cam,t),Gate:gate(cam,t)+fireflies(cam,f,night),
    Shadows:shadows(f,cam),Rear:players[0]!.art,Front:players[1]!.art,Light:rail(cam,t)+finish(cam,f,players.find(p=>p.who===f.lead.who)!.plate,night)}
  if(options.plain)for(const level of levels)if(!['Front','Rear'].includes(level))
    layers[level]=level==='Sky'?rect(0,0,1920,1080,'#fff5e5'):''
  const image=(keep:readonly Level[]=levels)=>doc(paint(night)+keep.map(k=>group(k,layers[k])).join(''))
  const cast=players.map(({who,triangles,density})=>({who,triangles,density}))
  return {layers,cast,image,cam}
}
export function draw(t:number,name:CameraName,edit:Take={},options:Options={}){
  return compose(act(t,edit),name,options)
}
