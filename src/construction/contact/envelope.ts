/** Fast signed clearances in the actor's moving rib frame. Units are
 * head lengths. This proxy guides the arm. The separate panel test uses
 * the actual skinned triangles, including the yoke, apron and buckle. */
import {type V,add,sub,mix,mul,lerp,clamp,dist,O} from '../space'
import {type Basis,type Stage} from '../life/model'
import {suit} from '../life/torso'
import {handSkeleton,handStyle} from '../extremities'
import type {HandSpec,Joint} from '../handoff/hand'
import {apply,reverse} from '../handoff/geometry'

export type Probe={at:V,r:number,part:string}
export type Span={wrist:V,basis:Basis,pole:V}
type Ring={center:V,w:number,d:number}
export function envelope(v:Stage){
  const q=suit(v),a=v.ama
  const local=(p:V)=>reverse(v.chest,sub(p,q.waist.center))
  // Hip padding accommodates the trouser yoke and the apron. Measure
  // from the model, not the projected width of a turned character.
  const ring=(p:typeof q.waist,width:number,depth:number,front=0):Ring=>{
    const center=local(p.center)
    center[2]+=front
    return {center,w:p.w+width,d:p.d+depth}
  }
  const levels=[
    ring(q.lower,a?.19:.119,a?.197:.117,.075),ring(q.hem,a?.13:.042,a?.134:.067,a?.076:0),
    ring(q.hipRow,a?.103:.047,a?.095:.036,a?.073:0),ring(q.middle,a?.083:.06,a?.122:.064,a?.064:0),
    ring(q.waistY,a?.084:.058,a?.094:.092,.027),ring(q.waist,.057,a?.071:.115,.032),
    ring(q.lowrib,.033,.046),ring(q.bust,.025,.032),ring(q.tensor,.024,.031),
    ring(q.sleeve,.021,.038),ring(q.throat,.051,.09)
  ].sort((a,b)=>a.center[1]-b.center[1])
  if(v.job.actor==='sena'){
    levels.unshift({center:[0,levels[0]!.center[1]-.24,.044],w:q.hipRow.w+.337,d:q.hipRow.d+.217})
    for(const [i,l] of levels.entries()){
      if(i===0)continue
      const pad=.236*clamp((.29-l.center[1])/.94)
      l.w+=pad;l.d+=pad
    }
  }
  function gap(p:V,r=0){
    const [x,y,z]=local(p)
    if(!Number.isFinite(x+y+z+r)||r<0)throw Error('Invalid contact probe')
    let i=1
    while(i<levels.length-1&&y>levels[i]!.center[1])i++
    const u=levels[i-1]!,b=levels[i]!,s=clamp((y-u.center[1])/Math.max(1e-8,b.center[1]-u.center[1]))
    const dx=x-lerp(u.center[0],b.center[0],s),dz=z-lerp(u.center[2],b.center[2],s)
    const w=lerp(u.w,b.w,s),d=lerp(u.d,b.d,s)
    const t=Math.sqrt(dx*dx/(w*w)+dz*dz/(d*d))
    const radial=t>1e-8?Math.sqrt(dx*dx+dz*dz)*(1-1/t):-Math.min(w,d)
    return Math.max(radial,levels[0]!.center[1]-y,y-levels.at(-1)!.center[1])-r
  }
  return {gap,local,levels,ama:a,sena:v.job.actor==='sena'}
}
export type Envelope=ReturnType<typeof envelope>

/** Follow the actual thumb and four finger chains, including curl.
 * Interleave sample spheres so an edge cannot hide between knuckles. */
export function handProbes(spec:HandSpec){
  const {side,thumb,cup,size}=spec
  const style=handStyle.parse({side,cup,thumb,bends:spec.fingers.map(b=>b.slice(1))})
  const q=handSkeleton(style,undefined,false,spec.fingers.map(f=>f[0]) as Joint)
  const list:Probe[]=[]
  const put=(part:string,at:V,r:number)=>list.push({part,at:mul(at,size),r:r*size})
  put('heel',O,.135)
  for(const y of [.12,.265,.416])for(const x of [-1,0,1]){
    put('palm',[x*(.077+.141*y),y,x===0?-.019:.011],.108)
  }
  const thumbPath=[q.thumb.root,...q.thumb.joints]
  for(const {id,joints,r} of [{id:'thumb',joints:thumbPath,r:.072},...q.fingers]){
    for(let i=0;i<joints.length;i++){
      put(id,joints[i]!,r+.008)
      if(i)put(id,mix(joints[i-1]!,joints[i]!),r+.012)
    }
  }
  return list
}
// Stations follow the cut in handoff/sleeve. The gold lip is wider
// than the underlying bone. The costumes require different radii.
const puff=[[.013,.213],[.104,.259],[.225,.302],[.313,.305],[.4,.273],[.51,.218],[.57,.204],
  [.664,.147],[.75,.17],[.82,.166],[.928,.128],[1,.122]] as const
const cuff=[[0,.225],[.112,.232],[.24,.227],[.335,.248],[.4,.232],[.47,.212],[.55,.188],
  [.658,.157],[.77,.145],[.87,.137],[.938,.13],[1,.112]] as const
const braid=[[0,.235],[.11,.249],[.24,.244],[.313,.235],[.47,.225],[.57,.219],[.65,.213],
  [.741,.207],[.82,.199],[.89,.197],[.946,.191],[1,.123]] as const
export function limbProbes(ama:boolean,arm:Span,probes:Probe[],sena=false){
  const sleeve:Probe[]=(sena?braid:ama?puff:cuff).map(([u,r])=>({
    at:mix(arm.pole,arm.wrist,u),r,part:u<.59?'sleeve':'cuff'
  }))
  return sleeve.concat(probes.map(({at,r,part})=>({at:add(arm.wrist,apply(arm.basis,at)),r,part})))
}
export function handGap(body:Envelope,arm:Span,probes:Probe[],obstacle:Probe[]=[]){
  let gap=Infinity,part='forearm'
  const sample=(p:V,r:number,name:string)=>{
    const d=body.gap(p,r)
    if(d<gap){gap=d;part=name}
    for(const q of obstacle){
      const k=dist(q.at,p)-q.r-r
      if(k<gap){gap=k;part=name+' / '+q.part}
    }
  }
  for(const {at,r,part} of limbProbes(body.ama,arm,probes,body.sena))sample(at,r,part)
  return {gap,part}
}
