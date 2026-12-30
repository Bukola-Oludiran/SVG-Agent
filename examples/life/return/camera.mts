import {type V,add,mix,dot,norm} from '../../../src/construction/space.ts'
import {tracking} from '../../../src/construction/travel/course.ts'
import {cue,type Marks} from '../../../src/construction/winding/timing.ts'
import {stage} from '../../../src/construction/life/model.ts'
import {reaction} from '../../../src/construction/response/acting.ts'
import {drawWorkingPose,workingHands} from '../../../src/construction/winding/print.ts'
import {travel} from '../../../src/construction/handoff/geometry.ts'
import {exposedKey} from '../../../src/construction/winding/spring.ts'
import {group} from '../wind/ink.mts'
import type {Frame,Player} from './score.mts'
import {ease} from './blocking.mts'
import {reflection} from './light.mts'

export type CameraName='river'|'tower'|'close'
export type Options={pass?:'color'|'lines'|'silhouette'|'flat',density?:number,plain?:boolean}
export function camera(t:number,name:CameraName){
  const c=(...p:Marks)=>cue(t,...p)
  const wide=name==='river'
  if(name!=='tower')return tracking([
    wide?c([1,-.276],[47,-.6],[72,-1.022],[94,-2.203],[111,-4.313],[126,-6.191],[145,-7.325],[181,-7.181],[212,-6.927],[240,-6.881]):c([1,.026],[31,.012],[56,-.063],[74,-.596],[88,-1.984],[99,-4.081],[117,-7.055],[131,-8.197],[150,-8.31],
      [170,-7.336],[195,-6.671],[223,-6.591],[240,-6.651]),
    wide?c([1,4.024],[50,4.096],[88,3.984],[116,4.258],[129,4.106],[164,4.018],[240,4.032]):c([1,5.866],[37,5.984],[51,5.914],[78,4.62],[100,4.162],[128,4.08],[145,4.338],[166,5.037],[198,5.83],[240,5.95]),
    c([1,.511],[55,.374],[88,.003],[160,.13],[191,.038])],
    c([1,-9],[43,2],[66,7],[92,15],[114,24],[134,19],[161,12],[193,-3],[240,-6]),
    c([1,5],[53,2],[91,6],[122,3],[148,-3],[183,1],[240,4]),
    c([1,32],[60,35],[115,43],[151,38],[200,34],[240,32]),
    wide?c([1,17.312],[49,16.865],[78,18.461],[105,21.244],[126,22.354],[145,21.85],[181,18.675],[230,16.887],[240,16.864]):c([1,8.146],[32,7.542],[47,7.581],[71,13.118],[96,17.37],[115,19.236],[142,18.683],
     [160,14.828],[190,10.577],[221,9.026],[240,8.859]),
    c([1,0],[55,0],[90,1.81],[118,-1.316],[138,-.37],[164,0]))
  return tracking([
    c([1,.041],[14,-.027],[37,-.036],[55,-.092],[77,-.376],[98,-1.937],[118,-4.844],[136,-6.063],[160,-7.298],
      [184,-7.16],[217,-6.862],[240,-6.753]),
    c([1,5.19],[17,5.368],[38,5.291],[51,5.278],[77,4.4],[100,4.066],[146,4.013],[167,4.082],[192,4.92],
      [212,5.67],[240,5.789]),
    c([1,1.373],[32,1.362],[51,1.416],[77,.213],[127,0],[198,.11])],
    c([1,173],[42,166],[73,154],[111,139],[132,134],[154,137],[192,156],[240,163]),
    c([1,9],[42,5],[76,17],[113,24],[140,19],[181,8],[213,4],[240,2]),
    c([1,24],[45,26],[84,44],[137,54],[181,35],[240,28]),
    c([1,5.545],[20,4.11],[36,3.887],[44,3.982],[60,9.7],[86,18.868],[112,23.591],[140,24.282],[163,20.25],
      [190,13.783],[215,9.683],[240,8.481]),
    c([1,-1.68],[49,.256],[101,-1.817],[141,1.518],[168,.454],[240,0]))
}
export function optics(f:Frame,name:CameraName){
  const cam=camera(f.t,name)
  function fit(p:Player){
    const h=5.757-1.617*ease(cam.width,9.83,15.31)
    const center=mix(p.place.local(f.key.center),[0,h,0],ease(f.t,63,83))
    const pivot=mix(center,p.place.local([-6.114,5.253,-.24]),ease(f.t,176,215))
    const plate=cam.plate(p.place,pivot)
    return {plate,p}
  }
  const first=fit(f.lead),last=fit(f.other)
  const order=cam.depth(f.lead.eye)>cam.depth(f.other.eye)?[first,last]:[last,first]
  return {cam,first,last,order}
}
export function figures(f:Frame,name:CameraName,opt:Options={}){
  const {cam,first,last,order}=optics(f,name)
  const t=f.t,shaft=f.other.who
  // Draw the key once. In the second plate it still writes depth and
  // shades the hand. At transfer both plates share the exact same pivot.
  function figure({plate,p}:typeof first){
    const job={...p.actor.job,azimuth:plate.azimuth,elevation:plate.elevation,pass:opt.pass??'color'}
    const v=stage(job),actor={...p.actor,job,v},portrait=reaction(v,p.face)
    const camera=plate.view
    const light=norm(add(norm([-.692,.795,.694]),cam.eye,name==='tower'?.987:.27))
    const sun:V=[dot(light,p.place.vector(camera.x)),dot(light,p.place.vector(camera.y)),dot(light,p.place.vector(camera.eye))]
    const cut=cam.width<13
    const density=opt.density??Math.round(Math.min(855,Math.max(412,149+2860/cam.width)))
    const weight=Math.min(1.553,.68+.039*cam.width)
    const floor=cut?(plate.flat([0,0,0])[1]-1080)/(100*plate.scale)-.71:undefined
    let occluders=!p.lead&&t<=66?travel(exposedKey(0,shaft),actor.grip.at).surfaces:undefined
    if(t>=215&&order[1]!.p===p){
      const partner=order[0]!.p
      const hand=workingHands(partner.actor,0,false,true).sections[partner.lead?'left':'right']
      occluders=travel({surfaces:hand,lines:[]},q=>p.place.local(partner.place.world(q))).surfaces
    }
    const art=drawWorkingPose(actor,{portrait,project:plate.fit,reflect:reflection(t,name==='tower'),carryKey:p.lead,occluders,shaft,density,weight,sun,floor,...p.dress})
    return {art:group(p.who,art.art,plate.transform),triangles:art.triangles,who:p.who,plate,density}
  }
  const players=(t<=66?[first,last]:order).map(figure)
  return {cam,players,art:players.map(p=>p.art).join('')}
}
