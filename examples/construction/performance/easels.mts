/** Page numbers always refer to the source art pack, not a translation.
 * Keep pages and scenes disjoint between selection and held-out proof. */
import {readFileSync} from 'node:fs'
import {portrait,type Player} from './players.mts'
import {costume} from './wardrobe.mts'
import {story,type Moment} from './courier.mts'
import {handoff} from './handoff.mts'
import {oru} from './render.mts'
import {type Split,avg} from './bench.mts'
import {directScene} from '../../../src/construction/scene'
import {performFace} from '../../../src/construction/acting'
import {type V} from '../../../src/construction/space'
import {type ConstructionPlan} from '../../../src/construction'
type Measures={q:number[],count:number}
type Deposit={page:number,lines:Record<'outside'|'turn'|'fine',Measures>,contrast:Measures}
export const references=(split:Split)=>{
 const pages={train:[1,2,3,4,5],validation:[6,7],test:[8,9]}[split]
 const data=pages.map(i=>JSON.parse(readFileSync(new URL('./reference/page-0'+i+'.json',import.meta.url),'utf8')) as Deposit)
 const dist=(key:'outside'|'turn'|'fine'|'contrast')=>[0,1,2,3,4].map(j=>avg(data.map(p=>
    key==='contrast'?p.contrast.q[j]!:p.lines[key].q[j]!/p.lines.outside.q[2]!)))
 return {pages,outer:dist('outside'),overlap:dist('turn'),fine:dist('fine'),contrast:dist('contrast')}
}
export type Family='head'|'uniform'|'exchange'
export const easels=(split:Split)=>{
 const at=split==='train'?0:split==='validation'?1:2
 const shift=[-22,19,42][at]!
 const frames:{id:string;family:Family;plan:()=>ConstructionPlan}[]=[]
 for(const [i,id] of (['ama','sena','miro'] as Player[]).entries()){
   const factor=i===1?-1:1
   const turn:V=[factor*(shift+5*i),[-8,7,-12][at]!+i*3,4*(i-at)]
   frames.push({family:'head',id:id+'-bust',plan:()=>performFace(portrait(id,turn),
     {emotion:at===0?'question':at===1?'smile':'worry',strength:.712})})
   frames.push({family:'uniform',id:id+'-body',plan:()=>costume(id,factor*(shift-9+2*i))})
 }
 const takes:Moment[][]=[['signal','bound'],['rush'],['fall','catch','bound']]
 for(const [i,take] of takes[at]!.entries()){
   const lead=(i+at)%3?'right':'left'
   frames.push({family:'exchange',id:'pip-'+take,plan:()=>directScene(
    story(oru(),take,lead,.952+at*.069,.056*(at+i)),{partner:'pip',lead,framing:(i+at)%2?'close':'whole'}).plan})
 }
 if(split==='test')frames.push({family:'exchange',id:'pip-clock',plan:()=>directScene(
    handoff('ama',.462,37).plan,{actor:'ama',partner:'pip',lead:'left'}).plan})
 return frames.map(({id,plan,family},j)=>({id:split+'-'+id,family,plan:()=>{
    const view=plan()
    const key:V=[(j+at)%2?.68:-.74,.927+.11*at,.768+.098*(j%3)]
    return {...view,layers:['ink'],ink:'#211b29',paper:'#ffffff',spot:{features:'portrait',pass:'contour',line:'brush',key,feather:'none'}} as ConstructionPlan
 }}))
}
export const penFiles=['easels.mts','pepper.py','players.mts','render.mts','handoff.mts','courier.mts','wardrobe.mts','../../../src/construction/uniform.ts','../../../src/construction/hand-lines.ts',
   ...Array.from({length:7},(_,i)=>'reference/page-0'+(i+1)+'.json')]
