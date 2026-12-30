/** The stage produces independent levels for the editable Xsheet. */
import {type V,dot} from '../../../src/construction/space.ts'
import {reaction} from '../../../src/construction/response/acting.ts'
import {drawWorkingPose} from '../../../src/construction/winding/print.ts'
import {doc,rect,group} from '../wind/ink.mts'
import {lever,featherDefs} from '../wind/bird.mts'
import {duskDefs} from '../wind/dusk.mts'
import {hallDefs} from '../wind/floor.mts'
import {cabinetDefs,cabinet,pendulum,ledge} from '../wind/case.mts'
import {dialArt,dialDefs} from '../wind/dial.mts'
import {airDefs} from '../wind/air.mts'
import {gardenDefs} from '../wind/garden.mts'
import {metals} from '../wind/metal.mts'
import {arbor} from '../wind/arbor.mts'
import {reflection} from './lenses.mts'
import {visitor} from './pip.mts'
import {returnSpring} from './flight.mts'
import {act,type Action,type Options} from './score.mts'
import {clockLight,soundWaves,cometTail,firelight} from './light.mts'
import {glass,stained,wildflowers} from './glass.mts'
import {panorama,blueHour} from './sky.mts'

export const levels=['District','Clock','Ama','Oru','Hourbird','Light'] as const
export type Level=typeof levels[number]
export type Exposure=Record<Level,string>
const definitions=metals()+dialDefs()+cabinetDefs()+duskDefs()+hallDefs()+featherDefs()+gardenDefs()+airDefs()+blueHour()+stained()

export function figure(s:Action,who:'Ama'|'Oru',opt:Options){
  const {frame,o,a,aBeat,oBeat}=s,{view,id}=frame
  const first=who==='Ama',actor=first?a:o
  const detailed=actor.v.job.quality==='detailed'
  const ray:V=first?[-.252,.583,1.022]:[.796,.547,.926]
  const sun:V=[dot(view.x,ray),dot(view.y,ray),dot(view.eye,ray)]
  const portrait=reaction(actor.v,first?aBeat:oBeat)
  const wide=id==='flight'
  const close=['listen','answer','breath','offer'].includes(id)
  const density=opt.density??(detailed?(wide?523:close?987:786):211)
  const weight=wide?1.23:close?.953:1.042
  return drawWorkingPose(actor,{portrait,reflect:reflection(s),carryKey:first,density,weight,sun,floor:frame.floor,
    feet:frame.floor<4.82?actor.stance.feet:undefined})
}
export function layers(t:number,opt:Options={},wanted:readonly Level[]=levels){
  const s=act(t,opt),{a,q,frame,drive}=s
  const {id,view,transform}=frame
  const wrap=(name:string,art:string)=>group(name,art,transform)
  const art:Exposure={District:'',Clock:'',Ama:'',Oru:'',Hourbird:'',Light:''}
  const has=(name:Level)=>wanted.includes(name)
  let triangles=0
  if(has('District'))art.District=opt.plain?rect(0,0,1920,1080,opt.pass&&opt.pass!=='color'?'#fffdf7':'#fce4c9'):panorama(frame)+glass(frame)+soundWaves(s)+cometTail(s)
  if(has('Light')&&!opt.plain)art.Light=firelight(s)+wildflowers(frame)+rect(0,0,1920,1080,'@edges')
  if(has('Clock')&&!opt.plain&&['strike','listen','flight','catch','six'].includes(id))
    art.Clock=wrap('clock',cabinet(view)+pendulum(view,drive)+lever(view,returnSpring(t))
      +dialArt(view,drive)+clockLight(s)+ledge(view,{...a,t:539+t})+arbor(view,drive))
  for(const who of ['Ama','Oru'] as const){
    if(!has(who))continue
    if(who==='Oru'&&(id==='strike'||id==='listen'))continue
    if(who==='Ama'&&id==='breath')continue
    const result=figure(s,who,opt)
    art[who]=wrap(who.toLowerCase(),result.art)
    triangles+=result.triangles
  }
  if(has('Hourbird')&&id!=='breath')art.Hourbird=wrap('bird',visitor(view,q,opt.pass))
  const defs='<defs>'+definitions+'</defs>'
  const svg=(parts:readonly Level[]=levels)=>doc(defs+parts.map(name=>art[name]).join(''))
  return {scene:s,art,defs,svg,triangles}
}
export function sceneSVG(t:number,opt:Options={}){
  return layers(t,opt).svg()
}
