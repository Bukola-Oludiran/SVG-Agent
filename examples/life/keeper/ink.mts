import {type V,dot,norm,add} from '../../../src/construction/space.ts'
import {drawWorkingPose} from '../../../src/construction/winding/print.ts'
import {reflection} from './gleam.mts'
import {type Frame,foreground,departing} from './timeline.mts'
import {type Options,type Player} from './acting.mts'
import {ease,group} from './paper.mts'

/** Use exactly the same hip yoke and apron motion in the contact pass. */
export function garments(f:Frame,p:Player){
  const {m,actor}=p,{t}=f
  const rest=ease(t,102,141)
  const phase=m.phase+.135*rest*Math.sin(.187*t)
  const flutter=Math.sin((phase-.36)*Math.PI)*(1-rest)+.318*rest*Math.sin(.162*t)
  return {feet:actor.stance.feet,flutter,stream:{phase,time:f.w,air:m.air}}
}
export function ink(f:Frame,p:Player,opt:Options={}){
  const {actor,plate,key,portrait}=p
  const {id}=f,detailed=actor.v.job.quality==='detailed',a=plate.view,back=departing(id)||id==='door'
  const ray=back?norm(add([-.73,.85,-.49],a.eye,.609)):norm(add([key?-.668:.767,.782,.779],a.eye,.112))
  const sun:V=[dot(a.x,ray),dot(a.y,ray),dot(a.eye,ray)]
  const close=foreground(id),call=id==='whistle'
  const density=opt.density??(detailed?(call?1198:close?927:id==='arrival'?738:485):215)
  const weight=call?.896:close?.985:id==='arrival'?1.096:1.405
  const floor=close?(plate.project([0,0,0])[1]-1080)/(100*plate.scale)-.65:undefined
  const result=drawWorkingPose(actor,{portrait,project:plate.fit,reflect:reflection(f),carryKey:key,density,weight,sun,floor,
    ...garments(f,p)})
  return {art:group(p.who,result.art,plate.transform),triangles:result.triangles}
}
