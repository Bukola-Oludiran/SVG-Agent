/** Detailed color and the independent paint levels for the Xsheet. */
import {type V,dot} from '../../../src/construction/space.ts'
import {drawWorkingPose} from '../../../src/construction/winding/print.ts'
import {doc,rect,group,round,star} from '../wind/ink.mts'
import {featherDefs} from '../wind/bird.mts'
import {duskDefs} from '../wind/dusk.mts'
import {hallDefs} from '../wind/floor.mts'
import {cabinetDefs} from '../wind/case.mts'
import {dialDefs} from '../wind/dial.mts'
import {airDefs} from '../wind/air.mts'
import {gardenDefs} from '../wind/garden.mts'
import {metals} from '../wind/metal.mts'
import {glass,stained,wildflowers} from '../answer/glass.mts'
import {panorama,blueHour} from '../answer/sky.mts'
import {layers as lastShot,figure as onGlove} from '../answer/scene.mts'
import {firelight} from '../answer/light.mts'
import {visitor} from '../answer/pip.mts'
import {act,type Action,type Options,type Player,type Race} from './score.mts'
import {reflection} from './lenses.mts'
import {glowDefs,wake,finishing,launchLight} from './light.mts'
import {fallsDefs,lock,torrents} from './falls.mts'
import {arcade,piers} from './arcade.mts'
import {lamps} from './lamps.mts'
import {light,stepLight,shadows} from './shadows.mts'
import {skim} from './touch.mts'
import {painters} from './perspective.mts'
import {roadbed,roadDefs} from './paving.mts'
import {district,canalDefs} from './canal.mts'
import {flyingBird} from './bird.mts'
export const levels=['City','River','Shadows','Oru','Ama','Kingfisher','Light'] as const
export type Level=typeof levels[number]
export type Exposure=Record<Level,string>
export const definitions=metals()+dialDefs()+cabinetDefs()+duskDefs()+hallDefs()+featherDefs()+gardenDefs()+airDefs()+blueHour()+stained()+canalDefs()+roadDefs()+lamps()+fallsDefs()+glowDefs()
export function figure(s:Race,p:Player,opt:Options){
  const {actor,m,plate,key,portrait}=p
  const {id}=s.frame
  const detailed=actor.v.job.quality==='detailed'
  const a=plate.view
  const ray=light(s,p)
  const sun:V=[dot(a.x,ray),dot(a.y,ray),dot(a.eye,ray)]
  const close=id==='above'||id==='look'
  const density=opt.density??(detailed?(close?853:id==='boots'?537:468):205)
  const weight=close?.976:id==='boots'?1.192:1.42
  const origin=plate.project([0,0,0])
  const floor=close?(origin[1]-1080)/(100*plate.scale)-.514:undefined
  return drawWorkingPose(actor,{portrait,project:plate.fit,reflect:reflection(s),carryKey:key,density,weight,sun,floor,
    feet:actor.stance.feet,flutter:Math.sin((m.phase-.36)*Math.PI),
    stream:{phase:m.phase,time:s.w,air:m.air}})
}
export function layers(t:number,opt:Options={},wanted:readonly Level[]=levels){
  const scene:Action=act(t,opt)
  const art:Exposure={City:'',River:'',Shadows:'',Oru:'',Ama:'',Kingfisher:'',Light:''}
  const has=(name:Level)=>wanted.includes(name)
  const paper=rect(0,0,1920,1080,opt.pass&&opt.pass!=='color'?'#fffdf7':'#fae4c9')
  let triangles=0
  if(scene.kind==='glove'){
    const {s,transform,project}=scene
    const f=s.frame
    if(t===1&&!opt.plain){
      const prev=lastShot(600,{pass:opt.pass,quality:opt.quality,density:opt.density})
      art.City=prev.art.District
      art.River=prev.art.Clock
      art.Oru=prev.art.Oru
      art.Ama=prev.art.Ama
      art.Kingfisher=prev.art.Hourbird
      art.Light=prev.art.Light
      triangles=prev.triangles
    }else{
      if(has('City'))art.City=opt.plain?paper:panorama(f)+glass(f)
      if(has('Light')&&!opt.plain){
        const [x,y]=project(s.q.brooch)
        art.Light=firelight(s)+launchLight(scene)+wildflowers(f)+round(x,y,69,'@lagoon',undefined,0,.276)+star(x,y,14,'#ffffdb',.811)+rect(0,0,1920,1080,'@edges')
      }
      if(has('Kingfisher'))art.Kingfisher=group('bird',visitor(f.view,s.q,opt.pass),transform)
      for(const who of ['Ama','Oru'] as const)if(has(who)){
        const result=onGlove(s,who,{pass:opt.pass,quality:opt.quality,density:opt.density})
        art[who]=group(who.toLowerCase(),result.art,f.transform)
        triangles+=result.triangles
      }
    }
  }else{
    const s=scene,g=painters(s.frame)
    if(has('City'))art.City=opt.plain?paper:district(scene.frame)+lock(g)+torrents(g)
    if(has('River')&&!opt.plain)art.River=piers(g)+arcade(g)+roadbed(g)+skim(s,g)
    if(has('Shadows')&&!opt.plain)art.Shadows=shadows(s,g)+wake(s,g)
    if(has('Light')&&!opt.plain)art.Light=stepLight(s,g)+torrents(g,true)+finishing(s)
    if(has('Kingfisher'))art.Kingfisher=group('bird',flyingBird(s,opt.pass),s.bird.plate.transform)
    for(const who of ['Oru','Ama'] as const)if(has(who)){
      const p=who==='Oru'?s.o:s.a
      const result=figure(s,p,opt)
      art[who]=group(who.toLowerCase(),result.art,p.plate.transform)
      triangles+=result.triangles
    }
  }
  const defs='<defs>'+definitions+'</defs>'
  const svg=(parts:readonly Level[]=levels)=>doc(defs+parts.map(name=>art[name]).join(''))
  return {scene,art,defs,svg,triangles}
}
export function sceneSVG(t:number,opt:Options={}){return layers(t,opt).svg()}
