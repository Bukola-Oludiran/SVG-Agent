/** Chapter VI. One time, all ink levels. Keep the brass key with
 * its owner and expose the jewels and streaks on an independent level. */
import {printPass} from '../answer/pip.mts'
import {definitions} from '../passage/scene.mts'
import {frameAt,departing,involves} from './timeline.mts'
import {actors,type Options} from './acting.mts'
import {bird,onAir} from './flight.mts'
import {arch,castOnBridge,enter,reverse} from './bridge.mts'
import {landing} from './landing.mts'
import {ink} from './ink.mts'
import {approve} from './contact.mts'
import {voyage,giants} from './camera.mts'
import {whole,lidPlate} from './enamel.mts'
import {town} from './roost.mts'
import {clockDefs} from './clock.mts'
import {eyeDefs} from './wake.mts'
import {roofs} from './spire.mts'
import {glitter,call,charge,airLight,hammer} from './spark.mts'
import {fishDefs,jet,east,onLanding} from './fish.mts'
import {ocean} from './sea.mts'
import {skyline} from './sky.mts'
import {colors,doc,rect} from './paper.mts'
export const levels=['Sky','School','City','Whale','Landing','Shadows','Oru','Ama','Pip','Fish','Light'] as const
export type Level=typeof levels[number]
export type Exposure=Record<Level,string>
const common=definitions+colors()+clockDefs()+roofs()+eyeDefs()+fishDefs()
export function act(t:number,opt:Options={}){
  const frame=frameAt(t,opt.edit),{id}=frame
  const v=voyage(frame)
  const pair=involves(id)?actors(frame,opt):undefined
  const pip=onAir(id)?bird(frame,v,pair):undefined
  return {frame,v,pair,pip}
}
export function layers(t:number,opt:Options={},wanted:readonly Level[]=levels){
  const scene=act(t,opt),{frame:f,v,pair,pip}=scene,{id}=f
  const contact=pair?approve(f,pair):undefined
  const art=Object.fromEntries(levels.map(l=>[l,''])) as Exposure
  const has=(name:Level)=>wanted.includes(name)
  const plain=opt.plain,paper=rect(0,0,1920,1080,'#fffaf1')
  let triangles=0
  if(id==='door'){
    const q=enter(f,castOnBridge(f,pair!),opt)
    art.Sky=q.art.City
    art.Landing=q.art.River
    art.Shadows=q.art.Shadows
    art.Oru=q.art.Oru
    art.Ama=q.art.Ama
    art.Pip=q.art.Kingfisher
    art.Light=q.art.Light
    triangles=q.triangles
  }else{
    if(has('Sky'))art.Sky=plain?paper:ocean(f)
    if(giants(id)){
      if(has('School')&&id==='morning'&&!plain)art.School=east(f,false)
      if(has('City')&&id!=='eye')art.City=v.place(town(v.w))
      if(has('Whale'))art.Whale=v.place(id==='eye'?lidPlate(v.w):whole(v.w))
      if(has('Light')&&(id==='jam'||id==='unlock')&&!plain)art.Light+=hammer(f,v)
    }
    if(pair){
      if(!plain&&(id==='arrival'||departing(id))){
        const s=castOnBridge(f,pair)
        const deck=landing(f,s)
        if(has('Landing'))art.Landing=(id==='arrival'?reverse(f,s):'')+deck.floor
        if(has('Shadows'))art.Shadows=deck.matte
        if(has('Light'))art.Light+=deck.spray
      }
      if(has('Oru')&&id!=='spark'&&id!=='offer'){
        const q=ink(f,pair.o,opt)
        art.Oru=q.art
        triangles+=q.triangles
      }
      if(has('Ama')&&id!=='whistle'){
        const q=ink(f,pair.a,opt)
        art.Ama=q.art
        triangles+=q.triangles
      }
      if(has('Light')&&!plain){
        if(id==='whistle')art.Light+=call(f,pair)
        if(id==='answer'||id==='offer'||id==='spark'||id==='laugh')art.Light+=charge(f,pair)
      }
    }
    if(pip){
      if(has('Pip'))art.Pip=(plain?'':glitter(f,pip,true))+pip.place(opt.pass??'color')
      if(has('Light')&&!plain)art.Light+=glitter(f,pip,false)
    }
    if(has('Fish')){
      if(id==='fountain')art.Fish=jet(f,v)
      if(id==='laugh')art.Fish=onLanding(f)
      if(id==='morning')art.Fish=east(f,true)
    }
    if(has('Light')&&!plain)art.Light+=airLight(f)+(id==='arrival'?arch(t):'')
  }
  // Map the painted mechanical levels through the same proof palette
  // as the bird. Keep masks, clips and strokes intact.
  if(opt.pass&&opt.pass!=='color'){
    const pigment:Record<string,string>={enamel:'#1d4665',spar:'#007790',belly:'#c3e2df',flipper:'#116987',india:'#101732',
      copper:'#dc762e',whitecap:'#bffff0',featherblue:'#51d4d1',hourGilt:'#ffe795',azurecoil:'#87fbee',suncoil:'#fff0a4'}
    for(const l of ['City','Whale','Fish','School'] as const){
      const paperInk=art[l].replace(/(fill|stroke)="url\(#([\w-]+)\)"/g,(m,attr:string,id:string)=>
        pigment[id]?attr+'="'+pigment[id]+'"':m)
      art[l]=printPass(paperInk,opt.pass)
    }
  }
  const defs='<defs>'+common+skyline(f)+'</defs>'
  const svg=(parts:readonly Level[]=levels)=>doc(defs+parts.map(l=>art[l]).join(''))
  return {defs,art,svg,scene,triangles,contact}
}
export function sceneSVG(t:number,opt:Options={}){return layers(t,opt).svg()}
