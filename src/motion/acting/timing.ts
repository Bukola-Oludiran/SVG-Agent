export type Timing={step:'ones'|'twos'|'mixed',pause:'rush'|'read'|'linger'}
export type BeatSheet={frames:number;fps:number;keys:number[];fast:[number,number][];waits:number[]}
/** Build a zero-based map from screen rows to source poses. All columns
 * on a common support take the same map. Fast windows are inclusive.
 * A wait is a source pose in a quiet window. Protect every sound key. */
export function exposureMap(b:BeatSheet,r:Timing){
 const {frames,fps,keys,fast,waits}=b
 if(!Number.isInteger(frames)||frames<1||frames>14400||!Number.isFinite(fps)||fps<=0||fps>120)
    throw Error('Invalid Xsheet range')
 for(const f of [...keys,...fast.flat(),...waits]){
   if(!Number.isInteger(f)||f<0||f>=frames)throw Error('Cue outside the performance')
 }
 if(fast.some(([a,z])=>a>z))throw Error('Fast windows must run forward')
 const fixed=new Set([0,...keys,frames-1])
 const live=(i:number)=>fast.some(([a,z])=>i>=a&&i<=z)
 const free=(i:number)=>!fixed.has(i)&&!live(i)
 const each=r.step==='ones'?1:Math.max(2,Math.round(fps/12))
 let prev=0
 const map=Array.from({length:frames},(_,i)=>{
   if(fixed.has(i)||i-prev>=each||r.step==='mixed'&&(live(i)||live(i-1)))prev=i
   return prev
 })
 const length=Math.round(fps*(r.pause==='read'?.134:r.pause==='linger'?.39:0))
 for(const key of [...waits].sort((a,b)=>a-b)){
   if(!length||live(key))continue
   map[key]=key
   let after=key
   while(after+1<frames&&after-key<length&&free(after+1))map[++after]=key
   if(after+1<frames)map[after+1]=after+1
 }
 // Keep adjacent holds in time even when two waiting poses are close.
 for(let f=1;f<frames;f++)map[f]=Math.max(map[f-1]!,map[f]!)
 return map
}
