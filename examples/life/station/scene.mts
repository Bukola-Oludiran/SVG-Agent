/** One layered drawing. Every actor is constructed in the camera for the
 * current exposure. No painted cels or flattened puppets are inputs. */
import type {Camera} from '../../../src/construction/travel/course.ts'
import {dawn,stations} from '../return/sky.mts'
import {compose as last} from '../return/scene.mts'
import {roadway,rail,stationShadows} from '../return/bridge.mts'
import {gate} from '../return/gate.mts'
import {type V,type PlayerId,type Player,ease,pulse,mix} from './company.mts'
import {opening} from './blocking.mts'
import {type Frame,type Take,act,takeSchema} from './score.mts'
import {photograph,lookBook} from './camera.mts'
import {revolution} from './turn.mts'
import {printPlayer,type Pass} from './print.mts'
import {printBird} from './pip.mts'
import {leap,track,stationEnd,enamel,land,landingCamera} from './leap.mts'
import {gale,skyColors} from './weather.mts'
import {interior,glass} from './observation.mts'
import {ambience,gliss,signal,shutters,lens,focus,stops} from './air.mts'
import {onTime,step,vapour} from './train.mts'
import {gateTime} from './check.mts'
import {defs,doc,group,rect,star,round,oval,snow} from './style.mts'
import {tracking} from '../../../src/construction/travel/course.ts'

export const levels=['Sky','City','Express','Viaduct','Iris','Shade','Rear','Middle','Front','Pip','Rail','Light'] as const
export type Level=typeof levels[number]
export type Layers=Record<Level,string>
export type Options={density?:number,plain?:boolean,stage?:boolean,studyCamera?:Camera,studyWeight?:number}
type Credit={who:PlayerId,density:number,triangles:number}
function blank(){return Object.fromEntries(levels.map(k=>[k,''])) as Layers}
function frame(layers:Layers,cam:Camera,cast:Credit[],night:boolean,blur=0,bank=false){
  const colors=defs(night)+lens(blur)+'<defs>'+skyColors()+(bank?enamel():'')+'</defs>'
  const image=(keep:readonly Level[]=levels)=>doc(colors+keep.map(k=>group(k,layers[k])).join(''))
  return {layers,cast,cam,image}
}
function end(opt:Options){
  const h=last(opening,'close',opt)
  const p=h.layers
  return frame({...blank(),Sky:p.Sky,City:p.Spires,Viaduct:p.Bridge,Iris:p.Gate,Shade:p.Shadows,
    Rear:p.Rear,Front:p.Front,Light:p.Light},h.cam,h.cast,false)
}
function paper(pass:Pass){
  return rect(0,0,1920,1080,pass==='lines'?'#fffcf5':'#fff1db')
}
function playerTurn(t:number,pass:Pass,opt:Options){
  const {p}=revolution(t),cam=lookBook()
  const a=printPlayer(p,cam,{pass,density:opt.density,weight:1.086})
  const {who,density,triangles}=a
  const out={...blank(),Sky:paper(pass),Front:a.art}
  return frame(out,cam,[{who,triangles,density}],false)
}
function light(f:Frame,c:Camera,plate?:ReturnType<typeof printPlayer>['plate']){
  const {t}=f
  const hit=pulse(t,245,10,11)+pulse(t,332,14,19)+pulse(t,736,11,23)
  let s=''
  if(hit>.001&&plate){
    const [x,y]=plate.project(f[f.holder].place.local(f.jewel))
    const u=plate.scale*100
    s+=round(x,y,u*.406,'@blaze',undefined,0,.74*hit)+round(x,y,u*.19,'@cold',undefined,0,.79*hit)
      +oval(x,y,u*.81,u*.018,'@blaze',hit)+star(x,y,u*.155*hit,snow)
  }
  const lift=pulse(t,31,19,25)
  s+=round(382,-35,1009,'@blaze',undefined,0,.113)
  if(lift>0){
    const x=2321-2673*ease(t,13,53)
    s+=oval(x,530,779,1259,'@blaze',.39*lift)+oval(x,511,221,1463,'@milkVeil',.364*lift)
    s+=oval(x,422,1441,22,'@blaze',.77*lift)+oval(x,418,1481,6,'@blaze',.65*lift)
  }
  const a=pulse(t,774,21,19)
  if(a>0)s+=round(...c.screen([-13.46,5.261,0]),1588,'@cold',undefined,0,.34*a)
  return s+rect(0,0,1920,1080,'@corner')
}
export function compose(f:Frame,input:Take={},opt:Options={}){
  const {t}=f,{pass,performance,releaseDelay}=takeSchema.parse(input)
  const clean=performance==='exchange'
  if(!clean&&t===1&&pass==='color'&&!opt.stage)return end(opt)
  if(!clean&&f.t>stationEnd)return epilogue(t)
  const plan=photograph(f)
  const units=clean?['oru','sena'] as const:plan.players
  const cam=clean?(opt.studyCamera??tracking([-7.124,5.886,-1.19],33,5.22,36,8.966)):plan.cam
  const layers=blank(),cast:Credit[]=[]
  const plain=clean||opt.plain||pass!=='color'
  const active=(units.filter(u=>u!=='pip') as PlayerId[]).filter(w=>!(w==='sena'&&t<98)).map(w=>f[w])
  active.sort((a,b)=>cam.depth(b.eye)-cam.depth(a.eye))
  if(t>197&&t<302+releaseDelay)active.sort((a,b)=>Number(a.who!==f.holder)-Number(b.who!==f.holder))
  const order=active.length===3?['Rear','Middle','Front'] as const:active.length===2?['Rear','Front'] as const:['Front'] as const
  const prints=new Map<PlayerId,ReturnType<typeof printPlayer>>()
  function pivot(p:Player):V{
    const anchor=p.place.world([0,cam.aim[1],0])
    if(t<60)return mix([-6.114,5.253,-.24],anchor,ease(t,17,59))
    if((p.who==='oru'||p.who==='sena')&&t>=181&&t<306+releaseDelay)
      return mix(anchor,f.key.center,ease(t,181,217)*(1-ease(t,277+releaseDelay,306+releaseDelay)))
    return anchor
  }
  if(!opt.stage)for(const [i,p] of active.entries()){
    const use=p.who==='sena'?t>197:p.who==='oru'?t<302+releaseDelay:false
    const print=printPlayer(p,cam,{time:gateTime(t),key:use?f.key:undefined,pass,holder:f.holder,night:plan.night,
      other:t<=45&&i===1?active[0]:undefined,density:opt.density,pivot:pivot(p),weight:clean?opt.studyWeight:undefined})
    prints.set(p.who,print)
    const {who,art,triangles,density}=print
    layers[order[i]!]=!plain&&who==='sena'?shutters(cam,t,art):art
    cast.push({who,triangles,density})
  }
  if(units.some(id=>id==='pip')){
    const sen=prints.get('sena')
    layers.Pip=printBird(f.pip,cam,pass,sen?{p:f.sena,plate:sen.plate}:undefined)
  }
  const clock=t+239,blur=plain?0:stops(plan.start)
  if(plain)layers.Sky=paper(pass)
  else{
    if(plan.start===453){
      const q=gale(cam,f)
      layers.Sky=q.air
      layers.City=q.back
      layers.Rear=q.trail
      layers.Rail=q.front+q.veil
    }else if(plan.start===781){
      layers.Sky=paper(pass)
      layers.City=focus(interior(cam,t),blur)
      layers.Rail=glass(cam,t)
    }else{
      layers.Sky=dawn(cam,clock,plan.night)
      layers.City=stations(cam,clock,plan.night,true)
    }
    if(plan.station){
      layers.Express=focus(onTime(cam,t)+vapour(cam,t),blur)
      layers.Viaduct=roadway(cam,clock)+step(cam,t)
      layers.Iris=focus(gate(cam,gateTime(t))+signal(cam,t),blur)+ambience(cam,t,blur)
      if(!opt.stage&&active.length){
        layers.Shade=stationShadows(cam,active.map(p=>({...p,lead:p.who===f.holder})))
        if(t>98&&t<175&&cam.width>12){
          for(const side of ['left','right'] as const){
            const {foot}=f.sena.marks[side]
            const sole=f.sena.place.world(foot.at(0,0,.18))
            const u=cam.focal/cam.depth(sole)
            const a=ease(t,98,110)*(1-ease(sole[2],-4.642,-4.226))*(1-ease(sole[1],0,.257))
            if(a>0)layers.Shade+=shutters(cam,t,oval(...cam.screen([sole[0],0,sole[2]]),u*.521,u*.106,'@shade',.924*a),'foot-'+side)
          }
        }
      }
      layers.Rail=rail(cam,clock)
    }
    layers.Light=light(f,cam,prints.get(f.holder)?.plate)+gliss(t)
  }
  return frame(layers,cam,cast,plan.night,blur)
}
export function epilogue(t:number){
  const layers=blank(),arrival=t>=969,cam=arrival?landingCamera(t):track(t).cam
  if(arrival)land(t,layers,cam)
  else leap(t,layers)
  return frame(layers,cam,[],true,0,arrival)
}
export function draw(t:number,take:Take={},opt:Options={}){
  const v=takeSchema.parse(take)
  if(v.performance==='film'&&t>stationEnd)return epilogue(t)
  if(v.performance==='turn')return playerTurn(t,v.pass,opt)
  return compose(act(t,v),v,opt)
}
