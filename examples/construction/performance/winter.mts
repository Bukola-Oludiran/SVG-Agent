/** Twelve new drawings for transfer. Determine every camera, costume and
 * expression before measuring the independent reference episode. */
import {readFileSync} from 'node:fs'
import {avg} from './bench.mts'
import {portrait,players} from './players.mts'
import {costume} from './wardrobe.mts'
import {story} from './courier.mts'
import {shot,oru} from './render.mts'
import {performBeat} from '../../../src/construction/flight'
import {directScene} from '../../../src/construction/scene'
import {performFace,type Emotion} from '../../../src/construction/acting'
import type {V} from '../../../src/construction/space'
import type {ConstructionPlan} from '../../../src/construction'
import type {Family} from './easels.mts'
type Sample={id:string;family:Family;plan:()=>ConstructionPlan}
export function winterViews():Sample[]{
 const views:Sample[]=[]
 const turns:V[]=[[35,8,-8],[-58,13,7],[-39,-13,-5],[54,8,5],[-56,7,-3],[33,-16,6]]
 const expressions:Emotion[]=['wry','protest','question','hush','alarm','smile']
 for(const [i,name] of players.entries()){
   for(const k of [0,1]){
     const j=i*2+k
     views.push({id:name+'-'+expressions[j],family:'head',
        plan:()=>performFace(portrait(name,turns[j]!),{emotion:expressions[j]!,strength:.864,lead:k?'left':'right'})})
   }
   views.push({id:name+'-turn',family:'uniform',plan:()=>costume(name,[-49,38,-41][i]!)})
 }
 views.push({id:'oru-push',family:'uniform',plan:()=>shot(performBeat(oru(),{beat:'bound',lead:'left',strength:.719}),-44,-13,.732,1.44)})
 for(const take of ['signal','rush'] as const){
   const lead=take==='signal'?'left':'right'
   views.push({id:'pip-'+take,family:'exchange',plan:()=>directScene(story(oru(),take,lead,.813,.213),
      {partner:'pip',lead,framing:'whole',energy:.431}).plan})
 }
 return views.map((v,i)=>({id:'winter-'+v.id,family:v.family,plan:()=>{
    const p=v.plan()
    const key:V=[i%3?.585:-.573,.949,.808+.12*(i%2)]
    return {...p,layers:['ink'],ink:'#211b29',paper:'#ffffff',spot:{features:'portrait',pass:'contour',line:'brush',key,feather:'none'}}
 }}))
}
export function winterReference(){
 const sheets=[1,2,3].map(n=>{
   const v=JSON.parse(readFileSync(new URL('./reference/winter-0'+n+'.json',import.meta.url),'utf8'))
   if(v.episode!==5||v.page!==n||v.source!=='d7b3a0abe43170e62d73f003357110ba9da02b642cb69205abdad0282b7cbb66')
     throw Error('Wrong source page for the transfer exercise.')
   return v.lines as Record<string,{count:number,q:number[]}>
 })
 const dist=(key:string)=>[0,1,2,3,4].map(j=>avg(sheets.map(s=>s[key]!.q[j]!/s.outside!.q[2]!)))
 return {outer:dist('outside'),overlap:dist('turn'),fine:dist('fine')}
}
