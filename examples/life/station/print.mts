/** The iris, hands and clasp have their own depth. Use a common
 * projection centre where two hands meet. Do not scale a finished head. */
import {type Camera} from '../../../src/construction/travel/course.ts'
import {type Surface,type Drawing,travel} from '../../../src/construction/handoff/geometry.ts'
import {type Position} from '../../../src/construction/winding/grip.ts'
import {drawWorkingPose,workingHands,type FigureOptions} from '../../../src/construction/winding/print.ts'
import {exposedKey} from '../../../src/construction/winding/spring.ts'
import {reaction} from '../../../src/construction/response/acting.ts'
import {group} from '../wind/ink.mts'
import {reflection} from '../return/light.mts'
import {type V,type Player,type PlayerId,stage,dot,add,norm} from './company.mts'

export type Pass='color'|'lines'|'flat'|'silhouette'
export type PrintOptions={motion?:FigureOptions['motion'],prop?:Drawing,bounce?:FigureOptions['bounce'],reflect?:FigureOptions['reflect'],pass?:Pass,density?:number,weight?:number,sun?:V,time?:number,pivot?:V,
  key?:Position,holder?:PlayerId,shaft?:PlayerId,other?:Player,night?:boolean}
export function printPlayer(p:Player,cam:Camera,opt:PrintOptions={}){
  const {who,place}=p
  const pivot=opt.pivot?place.local(opt.pivot):[0,cam.aim[1],0] as V
  const plate=cam.plate(place,pivot)
  const job={...p.actor.job,azimuth:plate.azimuth,elevation:plate.elevation,pass:opt.pass??'color'}
  const v=stage(job),actor={...p.actor,job,v},portrait=reaction(v,p.face)
  const camera=plate.view,night=opt.night??false
  const light=norm(add(norm(opt.sun??[-.692,.795,.694]),cam.eye,night?.91:.279))
  const sun:V=[dot(light,place.vector(camera.x)),dot(light,place.vector(camera.y)),dot(light,place.vector(camera.eye))]
  const density=opt.density??Math.round(Math.min(862,Math.max(409,153+2932/cam.width)))
  const weight=opt.weight??Math.min(1.56,.693+.0371*cam.width)
  const floor=cam.width<13?(plate.flat([0,0,0])[1]-1080)/(100*plate.scale)-.829:undefined
  const carryKey=who===opt.holder,shaft=opt.shaft??'sena'
  const shields:Surface[]=[]
  if(opt.key&&!carryKey)shields.push(...travel(exposedKey(0,shaft),actor.grip.at).surfaces)
  if(opt.other){
    const partner=opt.other
    const hand=workingHands(partner.actor,0,false,true).sections[partner.who==='oru'?'left':'right']
    shields.push(...travel({surfaces:hand,lines:[]},q=>place.local(partner.place.world(q))).surfaces)
  }
  const art=drawWorkingPose(actor,{portrait,project:plate.fit,prop:opt.prop,motion:opt.motion,bounce:opt.bounce,reflect:opt.reflect??reflection(opt.time??240,night),carryKey,
    occluders:shields.length?shields:undefined,shaft,density,weight,sun,floor,...p.dress})
  return {art:group(who,art.art,plate.transform),triangles:art.triangles,who,plate,density}
}
