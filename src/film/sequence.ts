/** One-based film time. Only descendants of the directed event follow its shift. */
type Link={at:number}|{after:string,offset:number}
type Shift={id:string,delay:number,end:number}
type Mark={at:number,moved:boolean}

export function schedule<T extends Record<string,Link>>(links:T,shift:Shift){
  if(!Object.hasOwn(links,shift.id))throw Error('Unknown cue '+shift.id)
  const known=new Map<string,Mark>()
  const active=new Set<string>()
  function resolve(id:string):Mark{
    if(known.has(id))return known.get(id)!
    if(!Object.hasOwn(links,id))throw Error('Missing cue '+id)
    if(active.has(id))throw Error('Cue cycle at '+id)
    active.add(id)
    const current=anchor(links[id]!,resolve)
    const next=adjust(current,id,shift)
    active.delete(id)
    known.set(id,next)
    return next
  }
  return Object.fromEntries(Object.keys(links).map(k=>[k,resolve(k).at]))as Record<keyof T,number>
}

function anchor(link:Link,resolve:(id:string)=>Mark){
  if('at'in link)return {at:link.at,moved:false}
  const parent=resolve(link.after)
  return {at:parent.at+link.offset,moved:parent.moved}
}

function adjust(mark:Mark,id:string,shift:Shift){
  const at=mark.at+(id===shift.id?shift.delay:0)
  const moved=id===shift.id||mark.moved
  if(!Number.isSafeInteger(at)||at<1||moved&&at>shift.end)throw Error('Protected boundary at '+id)
  return {at,moved}
}

import type {Dependency,Range} from './retake'

type Window={first:number,last:number}
type Binding=Window&{shot:string,keys:string[]}
type CueChange={key:string,old:number,next:number}
type Span={original:Window,revised:Window,cues:CueChange[]}

/** Convert inclusive sheet rows to the zero-based half-open spans of the film journal. */
export function dependencyPlan(source:string,bindings:Binding[],span:Span){
  const first=Math.min(span.original.first,span.revised.first)+1
  const last=Math.max(span.original.last,span.revised.last)-1
  const links=span.cues.map(c=>c.key)
  const shots=bindings.filter(b=>b.last>=first&&b.first<=last).map(b=>{
    const {shot,keys}=b
    const old=intersection(b,span.original),next=intersection(b,span.revised)
    const entry:Dependency={source,shot,keys,links,old,next}
    return {...entry,first:Math.max(first,b.first),last:Math.min(last,b.last)}
  })
  return {shots,cues:span.cues}
}

function intersection(b:Binding,w:Window):Range{
  const clip=(t:number)=>Math.max(b.first-1,Math.min(t,b.last))
  return [clip(w.first),clip(w.last-1)]
}

export function changes<K extends string>(a:Record<K,number>,b:Record<K,number>){
  const keys=Object.keys(a)as K[]
  return keys.filter(k=>a[k]!==b[k]).map(key=>({key,old:a[key],next:b[key]}))
}
