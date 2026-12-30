/** Direct an orbit independently of the flight, lighting and film clock. */
import {camera} from '../../../src/construction/life/model.ts'
import {type Species} from '../../../src/construction/clockwork/bird.ts'
import {lockStudy,lockView} from './lock.mts'
import {birdStudy} from './plumage.mts'
import {checkWall,checkHub} from './mask-check.mts'
import {crossingDepth} from './crossing.mts'
import {flightPlan} from './dive.mts'
import {inspectionDepth} from './find.mts'
import {finaleDepth} from './finale.mts'
import {emergence,perchPlan} from './window.mts'
import {camera as portrait} from './portrait.mts'
import {windowPlan} from './shot-depth.mts'
import {shots} from './score.mts'

type Angle={azimuth:number,elevation:number,pass:'flat'}
export function reviewAngle(azimuth:number,elevation:number){
  const q:Angle={azimuth,elevation,pass:'flat'}
  return [mechanism(q),bird('pip',q),bird('copper',q)]
}

function mechanism(view:Angle){
  const flat=lockStudy(view),camera=lockView(view),checked:string[]=[]
  const at={part:'lock',shot:'orbit',frame:view.azimuth}
  if(Math.abs(Math.sin(view.azimuth*Math.PI/180))>.15){
    if(checkWall(camera,flat,at))checked.push('casing')
  }
  return {part:'lock',flat,checked}
}

function bird(part:Species,q:Angle){
  const cam=camera(q.azimuth,q.elevation),drawing=birdStudy(part,q)
  const checked:string[]=[]
  if(Math.abs(cam.eye[2])>.62){
    const port=cam.eye[2]>0
    const name=port?'hub-port':'hub-starboard'
    const point=drawing.sites[name]
    if(!point)throw Error(['orbit',part,q.azimuth,'no visible '+name].join(' / '))
    checkHub({shot:'orbit',part,frame:q.azimuth},drawing.art,{name,point})
    checked.push(name)
  }
  return {part:part==='pip'?'pip':'hatchling',flat:drawing.svg,checked}
}

const watch=(t:number)=>windowPlan(t,portrait)
const views:Record<string,(t:number)=>ReturnType<typeof flightPlan>>={
  inversion:crossingDepth,find:inspectionDepth,listen:watch,knock:watch,iris:emergence,
  hatch:perchPlan,drop:flightPlan,dive:flightPlan,lift:flightPlan,dawn:crossingDepth,pair:finaleDepth
}

export function decisionReport(){
  const items=shots.filter(s=>Object.hasOwn(views,s.part))
  return Object.fromEntries(items.map(({part,first})=>{
    const rows=views[part]!(first)
    return [part,Object.fromEntries(rows.map(r=>[r.id,r]))]
  }))
}
