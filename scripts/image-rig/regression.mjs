import { sha256 } from './release.mjs'
import { drawing } from './surfaces.mjs'

export const digest=value=>sha256(JSON.stringify(value))
const index=entries=>Object.fromEntries(entries.map(([name,value])=>[name,digest(value)]))
export function fingerprint(plan){
  const {groups,source,trace,design,cuts,binding:b}=plan
  const assets=index([
    ...groups.map(g=>['part/'+g.id,g.body]),
    ...b.exposures.layers.map(l=>['timing/'+l.id,l]),
    ...Object.entries({source,trace,design,cuts,tree:b.tree,motion:b.motion,shot:b.shot,contacts:plan.contacts,points:plan.points})
  ])
  return {id:digest(plan),assets,landmarks:design.landmarks,dependencies:{source,trace,...design.landmarks.cutoutHashes}}
}

export function differences(a,b){
  return [...new Set([...Object.keys(a),...Object.keys(b)])].filter(key=>a[key]!==b[key]).sort()
}

// Edit a single declared owner. Keep an inverse patch and bind it to its child.
const locate=(plan,key)=>{
  const [kind,id]=key.split('/')
  const rows=kind==='part'?plan.groups:kind==='timing'?plan.binding.exposures.layers:[]
  const row=rows.find(g=>g.id===id)
  if(!row)throw Error('Unknown edit owner '+key)
  return row
}
function refresh(plan){
  plan.binding.geometry=sha256(drawing(plan.binding.shot.width,plan.groups))
}
export function reviseOne(base,key,operation){
  const parent=fingerprint(base), plan=structuredClone(base)
  const row=locate(plan,key), before=structuredClone(row)
  operation(row)
  refresh(plan)
  const child=fingerprint(plan)
  const changed=differences(parent.assets,child.assets)
  if(changed.length!==1||changed[0]!==key)throw Error('Unexpected changes '+changed)
  function rollback(){
    if(digest(plan)!==child.id)throw Error('Stale inverse patch')
    const restored=structuredClone(plan)
    Object.assign(locate(restored,key),before)
    refresh(restored)
    if(digest(restored)!==parent.id)throw Error('Rollback differs from parent')
    return restored
  }
  return {plan,rollback,record:{parent:parent.id,id:child.id,read:{[key]:parent.assets[key]},changed:{[key]:child.assets[key]}}}
}

// Compare premultiplied pixels. Rectangles use half-open screen coordinates.
// Alpha drift is meaningful for isolated art. An opaque film needs a separate mask.
export function errorMap(a,b,width,allowed=[]){
  if(!Number.isSafeInteger(width)||width<=0||!a.length||a.length!==b.length||a.length%(width*4))
    throw Error('Incompatible buffers')
  let changed=0,protectedPixels=0,drift=0,sum=0,max=0
  const box=[width,a.length/(width*4),0,0]
  for(let i=0;i<a.length;i+=4){
    if(a[i]===b[i]&&a[i+1]===b[i+1]&&a[i+2]===b[i+2]&&a[i+3]===b[i+3])continue
    const x=i/4%width,y=Math.floor(i/4/width)
    changed++
    if(!allowed.some(([l,t,r,d])=>x>=l&&x<r&&y>=t&&y<d))protectedPixels++
    if((a[i+3]>=128)!==(b[i+3]>=128))drift++
    for(let j=i;j<i+4;j++){
      const diff=Math.abs(a[j]-b[j])
      sum+=diff;max=Math.max(max,diff)
    }
    box[0]=Math.min(x,box[0]);box[1]=Math.min(y,box[1])
    box[2]=Math.max(x+1,box[2]);box[3]=Math.max(y+1,box[3])
  }
  return {changed,protectedPixels,drift,mean:sum/a.length,max,box:changed?box:null}
}

export function anomalies(samples){
  const isolated=[],reversals=[]
  for(let i=1;i<samples.length-1;i++){
    const [a,b,c]=samples.slice(i-1,i+2)
    if(a.cut!==b.cut||b.cut!==c.cut)continue
    if(a.hash===c.hash&&a.hash!==b.hash)isolated.push(i)
    // A large displacement that reverses within one frame.
    if(a.xy.some((v,k)=>Math.abs(v-c.xy[k])<.5&&Math.abs(v-b.xy[k])>3))reversals.push(i)
  }
  return {isolated,reversals}
}
