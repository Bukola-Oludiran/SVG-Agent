import {compileMotion,sampleTrack} from '../core'
export type Overlap={response:'weld'|'ring'|'settle',chain:'uniform'|'distal'|'reverse'}
/** Use the player's follow preset once for each attachment. Input samples
 * are measured in world space. Return only the lag to add to a local
 * drawing, so an existing pivot cannot receive the same motion twice. */
export function drag(signal:number[],fps:number,flex:number,position:number,rule:Overlap){
 if(!signal.length||!signal.every(Number.isFinite)||![fps,flex,position].every(Number.isFinite)||
    fps<=0||flex<=0||position<0||position>1)throw Error('Invalid follow driver or attachment')
 if(rule.response==='weld')return signal.map(()=>0)
 const reach=rule.chain==='uniform'?0:rule.chain==='distal'?position:1-position
 const frequency=Math.min(24,2.94/(flex*(1+.83*reach)))
 const damping=rule.response==='ring'?.132:.57-.075*reach
 const keys=signal.map((x,i)=>({time:i/fps,value:x-signal[0]!,ease:'linear'}))
 const built=compileMotion({version:1,seed:1,previewDuration:signal.length/fps,sequences:[],
    tracks:[{id:'drive',target:'root',property:'x',keys}],
    presets:[{id:'drag',target:'tip',verb:'follow',mode:'drag',period:1,
      source:[{target:'root',property:'x'}],frequency,damping,property:'x'}]})
 const curve=built.tracks.find(v=>v.target==='tip')!
 return signal.map((_,i)=>sampleTrack(curve,i/fps)??0)
}
