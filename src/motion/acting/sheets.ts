import type { MotionSpec,PropertyTrack } from '../types'
import type { XY } from './score'

/** One clock for native SVG swaps, motion tracks and one-based Xsheet cells. */
export function exposureRows(ids: readonly string[]){
 if(!ids.length||ids.some(n=>!n))throw Error('Missing drawing')
 const ranges:{start:number,end:number,drawing:string}[]=[]
 const drawings:string[]=[],indices=new Map<string,number>()
 const cells=ids.map((drawing,f)=>{
   if(!indices.has(drawing)){drawings.push(drawing);indices.set(drawing,drawings.length)}
   const prev=ranges.at(-1)
   if(prev?.drawing===drawing)prev.end++
   else ranges.push({start:f,end:f+1,drawing})
   return indices.get(drawing)!
 })
 return {ranges,drawings,cells}
}
export function filmRows<T>(frames:readonly T[], fps:number){
 if(!Number.isInteger(fps)||fps<=0||fps>120||!frames.length) throw Error('Invalid Xsheet rate or length')
 const tracks:PropertyTrack[]=[]
 const layers:{id:string,drawings:string[],ranges:ReturnType<typeof exposureRows>['ranges']}[]=[]
 const channel=(target:string,property:PropertyTrack['property'],read:(row:T,i:number)=>number,center?:XY,preserveVolume=false)=>{
   const keys=frames.map((r,i)=>({time:i/fps,value:read(r,i),ease:'hold'}))
        .filter((k,i,a)=>!i||k.value!==a[i-1]!.value)
   if(!keys.every(k=>Number.isFinite(k.value)))throw Error('Nonfinite key for '+target)
   const pivot=center&&{kind:'point' as const,space:'document' as const,x:center[0],y:center[1]}
   tracks.push({id:target+'-'+property,target,property,keys,...pivot?{pivot}:{},...preserveVolume?{preserveVolume}:{} })
 }
 /** The y conversion only belongs here. Input is parent motion in screen
  * coordinates at rest, before the parent's animated transform. */
 function move(name:string,at:(r:T)=>XY,scale=1){
   channel(name,'x',r=>at(r)[0]*scale)
   channel(name,'y',r=>-at(r)[1]*scale)
 }
 function spin(name:string,center:XY,f:(r:T)=>number){channel(name,'rotation',f,center)}
 function expose(id:string,at:(r:T,i:number)=>string,choices?:string[]){
   const {ranges,drawings,cells}=exposureRows(frames.map(at))
   if(choices && drawings.some(n=>!choices.includes(n)))throw Error('Missing drawing for '+id)
   layers.push({id,drawings:choices??drawings,ranges})
   return {drawings,ranges,cells}
 }
 function build(seed:number){
   const motion:MotionSpec={version:1,seed,previewDuration:frames.length/fps,presets:[],sequences:[],tracks}
   return {motion,sheet:{version:1,fps,frames:frames.length,layers}}
 }
 return {move,spin,expose,channel,build}
}
