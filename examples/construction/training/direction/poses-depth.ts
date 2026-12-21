// Twelve authored families. The last three are absent from training AND validation.
// A shared lens, target and pose stay fixed across the 13 roughs of one trial.
import {figureItem} from '../../../../src/construction/pose'
import type {Verb} from '../../../../src/construction/action'
const templates=[
 ['relay','drive', [13,39,81,-9], [11,-41,52,-22],[4,-23,34],[9,38,76],17],
 ['snatch','drive',[41,62,26,-28],[29,-26,25,16],[18,-13,39],[6,29,33],14],
 ['buck','recoil',[28,51,62,-15],[52,44,43,15],[9,-20,32],[15,21,51],-14],
 ['slip','recoil',[100,18,48,9],[22,-11,34,17],[16,21,74],[7,40,26],-6],
 ['lookout','brace',[85,17,12,-11],[29,-28,94,-47],[4,0,6],[5,0,6],3],
 ['watch','brace',[14,26,74,-36],[19,21,81,-23],[1,2,11],[4,4,10],8],
 ['hurdle','drive',[59,39,60,-21],[47,-47,36,14],[13,-16,98],[15,55,39],26],
 ['fall','recoil',[5,24,120,-33],[6,18,96,22],[3,51,113],[14,37,58],-15],
 ['hoist','brace',[141,11,35,-35],[124,4,41,27],[4,7,13],[4,9,17],-3],
 ['dive','drive',[20,94,32,-10],[15,88,49,28],[26,25,61],[13,-23,73],23],
 ['catch','recoil',[52,63,21,-18],[62,64,35,34],[23,12,89],[8,-14,33],-19],
 ['guard','brace',[39,43,98,-6],[18,28,125,-27],[10,3,5],[6,1,4],13],
] as const
export function* poses(split:'train'|'validation'|'test'|'pilot'){
 let state={train:923417,validation:314817,test:9471012,pilot:17198}[split]
 const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
 const d=(width:number)=>Math.round((2*rand()-1)*width)
 const arm=([a,b,c,g]:readonly number[])=>({spread:a!+d(8),swing:b!+d(13),bend:Math.max(3,c!+d(13)),swivel:g!+d(17),pronation:48+d(47),wrist:[d(17),d(25),d(14)]})
 const leg=([a,b,c]:readonly number[],held:boolean)=>({stance:a!+d(held?2:8),swing:b!+d(held?1:10),bend:Math.max(2,c!+d(held?2:11)),
   swivel:d(held?2:11),foot:[0,held?0:Math.max(0,-b!)+d(13),0]})
 for(const [ix,[name,intent,a,b,c,g,f]] of templates.entries()){
   if(ix>=9&&split!=='test')continue
   for(let i=0;i<({train:16,validation:8,test:12,pilot:1}[split]);i++){
     const lead=i%2?'left':'right',k=lead==='left'?1:-1,held=intent==='brace'
     const twist=d(17),hipTilt=held?0:d(9)
     const side=(i%4<2?1:-1)
     const actor=figureItem.parse({
        type:'figure',id:'subject',story:name,heads:7.4+d(13)/10,handSize:.8+d(11)/100,footSize:1+d(11)/100,
        phase:held?'held':'airborne',support:held?'both':'none',garment:'unitard',build:1+d(19)/100,
        shoulders:1.73+d(20)/100, hips:1.28+d(14)/100,
        forward:f+d(6),lean:d(7),twist,hipTilt,ribTilt:d(5)-hipTilt,
        leftArm:arm(k===1?a:b),rightArm:arm(k===1?b:a),leftLeg:leg(k===1?c:g,held),rightLeg:leg(k===1?g:c,held),
        head:[side*(held?15:21)+d(16)-twist,-f*.67+d(9),d(7)]})
     const request={intent:intent as Verb,lead} as const
     const view={azimuth:side*((held?32:47)+d(25)),elevation:d(24),distance:23+d(3),fov:31}
     yield {id:split+'-'+name+'-'+i,name,novel:ix>=9,actor,request,view}
   }
 }
}
