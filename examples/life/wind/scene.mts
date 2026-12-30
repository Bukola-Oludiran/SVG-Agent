/** Camera cuts only. No pose changes on an edit. */
import {type V,dot} from '../../../src/construction/space.ts'
import {type Aim,camera} from '../../../src/construction/life/model.ts'
import {printHands} from '../../../src/construction/handoff/print.ts'
import {workingHands,drawWorkingPose} from '../../../src/construction/winding/print.ts'
import {act,beat,type Acting,type ActingEdit} from './score.mts'
import {doc,rect,group,pt,n} from './ink.mts'
import {hourbird,featherDefs} from './bird.mts'
import {windowArt,duskDefs} from './dusk.mts'
import {floor,chair,hallDefs,shadows} from './floor.mts'
import {cabinetDefs,cabinet,pendulum,ledge} from './case.mts'
import {dialArt,dialDefs} from './dial.mts'
import {guides} from './guides.mts'
import {air,airDefs} from './air.mts'
import {garden,gardenDefs} from './garden.mts'
import {metals} from './metal.mts'
import {arbor} from './arbor.mts'
export type Lens='portrait'|'rise'|'approach'|'socket'|'wind'|'chime'|'end'|'coda'
export type Take={lens?:Lens,azimuth?:number,elevation?:number,density?:number,pass?:Aim['pass'],quality?:Aim['quality'],plain?:boolean,sun?:V,study?:boolean,edit?:ActingEdit}
export const cuts:[number,Lens][]=[[1,'portrait'],[37,'rise'],[151,'approach'],[196,'socket'],[275,'wind'],[364,'chime'],[395,'end'],[473,'coda']]
export function framing(t:number,opt:Take={}){
  const k=beat(t)
  const lens=opt.lens??cuts.filter(([f])=>f<=t).at(-1)![1]
  type Crop=[number,number,number,number,number]
  // [camera yaw, elevation, horizontal centre, height above floor, field width]
  const chart:Record<Lens,Crop>={
    portrait:[k([1,-.89],[36,6]),6,-2.063,4.529,5.847],
    rise:[k([37,1],[150,14]),5.6,k([37,1.458],[91,1.587],[150,1.985]),4.368,k([37,17.7],[92,17.527],[150,16.72])],
    approach:[22,4.971,k([151,1.32],[195,1.727]),6.056,6.118],
    socket:[k([196,-9],[247,-5.569],[274,-4]),9.62,k([196,2.53],[225,2.765],[274,2.71]),5.47,k([196,3.323],[248,2.978],[274,3.174])],
    wind:[k([275,23],[363,19.65]),3.81,1.883,6.067,k([275,6.695],[363,6.202])],
    chime:[-3,1,k([364,4.468],[395,4.397]),7.052,k([364,6.386],[395,6.108])],
    end:[k([395,17],[452,23],[480,24.18]),3.61,k([395,1.974],[450,1.718],[480,1.781]),6.418,k([395,8.951],[445,8.13],[480,8.021])],
    coda:[k([473,14],[540,11]),4.37,k([473,1.325],[540,1.15]),4.348,k([473,17.128],[540,18.303])]
  }
  const [a,e,cx,cy,width]=chart[lens]
  let x=cx,y=cy,w=width
  const azimuth=opt.azimuth??a,elevation=opt.elevation??e
  const v=camera(azimuth,elevation)
  if(opt.study){
    const pose=act(t,{azimuth,elevation},opt.edit),{grip:g}=pose
    const whole=lens!=='socket'
    const points=whole?[pose.v.get('top'),pose.v.get('base'),...Object.values(pose.stance.feet).flatMap(f=>[f.heel,f.toe]),
      pose.left.chain.b,pose.right.chain.b,g.at([.658,0,0]),g.right.wrist,g.left.wrist]
      :[g.at([.658,0,0]),g.right.wrist,g.left.wrist,...[g.right,g.left].flatMap(h=>h.joints.flatMap(d=>d.points))]
    const horizontal=points.map(p=>dot(v.x,p)),vertical=points.map(p=>dot(v.y,p))
    const extent=(s:number[])=>Math.max(...s)-Math.min(...s)
    const center=(s:number[])=>(Math.max(...s)+Math.min(...s))*.5
    x=center(horizontal)
    y=center(vertical)+(whole?.155:0)
    w=Math.max(whole?9.81:3.02,extent(horizontal)+(whole?1.37:.713),(extent(vertical)+(whole?1.468:.804))*16/9)
  }
  const scale=19.2/w,px=960-100*x*scale,py=540+100*y*scale
  const transform=`translate(${pt(px,py)}) scale(${n(scale)})`
  return {t,lens,azimuth,elevation,view:v,scale,px,py,transform,width:w,floor:y-w*.28125-.156}
}
export type Frame=ReturnType<typeof framing>
export function figure(scene:Acting,frame:Frame,opt:Take){
  const {lens,view}=frame
  const detailed=scene.v.job.quality==='detailed'
  const depth=opt.study?0:scene.drive.depth
  const ray=opt.sun??[.971,.423,.777]
  const sun:V=[dot(view.x,ray),dot(view.y,ray),dot(view.eye,ray)]
  const weight=lens==='rise'||lens==='coda'?1.612:lens==='socket'?.89:lens==='end'?1.143:1
  if(lens==='socket'){
    const src=workingHands(scene,depth)
    return printHands(src,{...view,z:view.eye},{scale:opt.density??(detailed?1230:324),
      prefix:'touch',sun,wash:[-564,-442,view.pt(scene.grip.center)[0]],pass:scene.v.job.pass,weight})
  }
  const feet=lens==='rise'||lens==='coda'
  const params={sun,feet:scene.stance.feet,floor:frame.floor,weight,flutter:scene.flutter,
    density:opt.density??(detailed?(feet?436:813):224),depth}
  return drawWorkingPose(scene,params)
}
export function layers(t:number,opt:Take={}){
  const frame=framing(t,opt)
  const {azimuth,elevation,view,transform}=frame
  const scene=act(t,{azimuth,elevation,quality:opt.quality??'detailed',pass:opt.pass??'color'},opt.edit)
  const art=figure(scene,frame,opt)
  const wrap=(name:string,a:string)=>group(name,a,transform)
  const room=frame.lens==='rise'||frame.lens==='coda'?wrap('platform',floor(view,t)+shadows(view,scene)+chair(view,t)):''
  const set=opt.plain||opt.study?rect(0,0,1920,1080,'#fff2dc'):windowArt(frame)+room
  const machine=opt.study?'':wrap('clock',cabinet(view)+pendulum(view,scene.drive)+hourbird(view,t)+dialArt(view,scene.drive)+ledge(view,scene)+arbor(view,scene.drive))
  const actor=wrap('ama',art.art)
  const top=scene.v.job.pass==='structure'?wrap('guides',guides(scene,view,frame.lens==='socket')):
    opt.plain||opt.study?'':garden(frame)+air(scene,frame)
  const defs='<defs>'+metals()+dialDefs()+cabinetDefs()+duskDefs()+hallDefs()+featherDefs()+gardenDefs()+airDefs()+'</defs>'
  return {set,machine,actor,top,defs,frame,triangles:art.triangles,scene}
}
export function sceneSVG(t:number,opt:Take={}){
  const {set,machine,actor,top,defs}=layers(t,opt)
  return doc(defs+set+machine+actor+top)
}
