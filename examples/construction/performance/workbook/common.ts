import type {ConstructionPlan} from '../../../../src/construction'

export type ViewMode='line'|'single'|'form'|'cast'|'both'
export type Key=[number,number,number]
export type Brush='previous'|'first'|'trained'|'light'
export type Options={
  mode:ViewMode;key:Key;weight:number;amount:number;brush:Brush;floor:boolean;full:boolean;deep:boolean
}
export type Sketch={
   file:string;plan:ConstructionPlan;label:string;group:string
   versions:Record<string,number>;reference:number
}
export type Study={id:string;file:string;heading:string;chapter:string;link:number}
export type Row={name:string;stage:string;id:string;before:number;after:number;count:number;losses:number;wins:number;note:string;error?:[number,number];original?:number}
export type Assets={worker:string;drawings:Sketch[];studies:Study[];rows:Row[]}
export function options(plan:ConstructionPlan):Options {
  const s=plan.spot
  return {
    mode:s?.pass!=='finish'?'line':s.shadows?.recipe.plane==='single'&&s.shadows.recipe.cast==='off'?'single':s.shadows?.mode??'both',
    key:Array.isArray(s?.key)?[...s.key]:[-.58,.94,.99],
    brush:!s?.weights||s.weights.outside==='prior'?'previous':!s?.touch?'first':s.touch.fine==='light'?'light':'trained',
    weight:plan.weight??1,
    deep:s?.shadows?.recipe.cast==='dark',floor:s?.shadows?.floor!==undefined,full:s?.handLines!=='scale',
    amount:s?.shadows?.amount??1,
  }
}
export function signature(state:Options){
  const {mode,key,weight,amount,brush,floor,full,deep}=state
  return JSON.stringify([mode,...key.map(q=>+q.toFixed(6)),+weight.toFixed(6),
      mode==='line'?0:+amount.toFixed(6),brush,mode==='both'||mode==='cast'?floor:false,full,mode==='both'||mode==='cast'?deep:false])
}
export type Work={plan:ConstructionPlan;options:Options}
export type Illustration={svg:string;plan:ConstructionPlan;warnings:string[]}
export type Reply=Illustration|{error:string}
