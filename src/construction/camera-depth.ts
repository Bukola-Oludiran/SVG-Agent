/** Choose a drawing once per shot. Report the worst error of the original
 * flat proposal in delivery pixels and the first frame ruling it out. */
import {type V,type P,dist,dot,sub} from './space'

export type DepthMode='flat'|'layers'|'solid'
export type Projection={at:V,screen:(p:V)=>P,depth:(p:V)=>number}
export type Landmark={name:string,world:V,flat:V,layers?:V,contact?:boolean,normal?:V}
export type ShapeSample={points:Landmark[],overlaps?:[string,string][]}
export type DepthPart={id:string,parent?:string,modes:readonly DepthMode[],sample:(frame:number,view:Projection)=>ShapeSample}
export type DepthShot={shot:string,first:number,last:number,width:number,height:number,
  camera:(frame:number)=>Projection,parts:DepthPart[]}
type Finding={frame:number,reason:string}
type Result={error:number,failed?:Finding}
type Trial={flat:Result,layers:Result}
type Exposure={frame:number,view:Projection,shot:DepthShot}

export function planDepth(shot:DepthShot){
  validateShot(shot)
  const results=shot.parts.map(():Trial=>({flat:{error:0},layers:{error:0}}))
  for(let frame=shot.first;frame<=shot.last;frame++){
    const at={frame,shot,view:readCamera(shot,frame)}
    shot.parts.forEach((part,i)=>evaluate(part,at,results[i]!))
  }
  return shot.parts.map((part,i)=>choose(shot,part,results[i]!))
}

function readCamera(shot:DepthShot,frame:number){
  const where=[shot.shot,shot.parts[0]!.id,frame,'invalid camera'].join(' / ')
  const view=shot.camera?.(frame)
  if(!view||!vector(view.at)||typeof view.screen!=='function'||typeof view.depth!=='function')
    throw Error(where)
  return view
}

function evaluate(part:DepthPart,at:Exposure,trial:Trial){
  const sample=inspect(part,at)
  for(const point of sample.points)measure(at,point,trial)
  checkOrder(at,sample,trial)
}

function choose(shot:DepthShot,part:DepthPart,trial:Trial){
  const mode=select(part,trial)
  const failure=mode==='solid'&&part.modes.includes('layers')?trial.layers.failed:trial.flat.failed
  if(!part.modes.includes(mode)){
    const {frame,reason}=failure??{frame:shot.first,reason:'no drawing'}
    throw Error([shot.shot,part.id,frame,'requires '+mode,reason].join(' / '))
  }
  return {id:part.id,mode,error:trial.flat.error,...failure}
}

function select(part:DepthPart,trial:Trial):DepthMode{
  if(part.modes.includes('flat')&&!trial.flat.failed)return 'flat'
  if(part.modes.includes('layers')&&!trial.layers.failed)return 'layers'
  return 'solid'
}

function measure(at:Exposure,point:Landmark,trial:Trial){
  const {view,frame,shot}=at
  const [x,y]=view.screen(point.world)
  for(const mode of ['flat','layers'] as const){
    const [u,v]=view.screen(point[mode]??point.flat)
    const delta=Math.hypot((x-u)*shot.width/1920,(y-v)*shot.height/1080)
    const result=trial[mode]
    if(point.normal&&dot(sub(view.at,point.world),point.normal)<=0)
      result.failed??={frame,reason:'back of '+point.name}
    result.error=Math.max(result.error,delta)
    if(point.contact&&dist(point.world,point[mode]??point.flat)>1e-7)
      result.failed??={frame,reason:'contact '+point.name}
    if(delta>1)result.failed??={frame,reason:point.name}
  }
}

function checkOrder(at:Exposure,sample:ShapeSample,trial:Trial){
  if(!sample.overlaps?.length)return
  const points=new Map(sample.points.map(p=>[p.name,p]))
  for(const [left,right] of sample.overlaps){
    const a=points.get(left)!,b=points.get(right)!
    const depth=(p:V,q:V)=>Math.sign(at.view.depth(p)-at.view.depth(q))
    const order=depth(a.world,b.world)
    const reason='overlap '+left+' / '+right
    if(order!==depth(a.flat,b.flat))trial.flat.failed??={frame:at.frame,reason}
    if(order!==depth(a.layers??a.flat,b.layers??b.flat))trial.layers.failed??={frame:at.frame,reason}
  }
}

function validateShot(data:DepthShot){
  const {first,last,width,height,parts,shot}=data
  const integers=[first,last,width,height].every(Number.isSafeInteger)
  if(!integers||first>last||width<=0||height<=0||!shot||!parts.length)
    throw Error('Check range, resolution and parts for '+shot)
  const parents=new Map<string,string|undefined>()
  for(const {id,parent,modes} of parts){
    if(!id||parents.has(id))throw Error(shot+' duplicate or empty part '+id)
    if(!Array.isArray(modes)||!modes.length||modes.some(m=>!['flat','layers','solid'].includes(m)))
      throw Error([shot,id,first,'missing drawing'].join(' / '))
    parents.set(id,parent)
  }
  const complete=new Set<string>()
  for(const part of parts)verifyBranch(part.id,parents,complete)
}

function verifyBranch(id:string,parents:Map<string,string|undefined>,done:Set<string>){
  const path=new Set<string>()
  let key:string|undefined=id
  while(key!==undefined&&!done.has(key)){
    if(path.has(key))throw Error('Parent cycle for '+id)
    if(!parents.has(key))throw Error(id+' needs parent '+key)
    path.add(key)
    key=parents.get(key)
  }
  for(const name of path)done.add(name)
}

function inspect(part:DepthPart,at:Exposure){
  const where=[at.shot.shot,part.id,at.frame].join(' / ')+' / '
  const shape=part.sample?.(at.frame,at.view)
  if(!Array.isArray(shape?.points)||!shape.points.length)throw Error(where+'missing shape')
  const names=new Set<string>()
  for(const point of shape.points){
    if(!point?.name||names.has(point.name)||!validPoint(point,at.view))throw Error(where+'invalid point '+point?.name)
    names.add(point.name)
  }
  for(const [a,b] of shape.overlaps??[]){
    if(!names.has(a)||!names.has(b)||a===b)throw Error(where+'invalid overlap '+a+' / '+b)
  }
  return shape
}

function vector(p:V){
  return Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)
}
function validPoint(point:Landmark,view:Projection){
  if(point.normal&&(!vector(point.normal)||!Math.hypot(...point.normal)))return false
  const positions=[point.world,point.flat,point.layers??point.flat]
  return positions.every(p=>{
    if(!vector(p))return false
    const d=view.depth(p),v=view.screen(p)
    return Number.isFinite(d)&&d>.05&&v?.length===2&&v.every(Number.isFinite)
  })
}

export type Inspection={shot:string,part:string,frame:number}
export type Probe={name:string,pixel:P,visible:boolean}
type Mask={width:number,height:number,pixels:Uint8Array}
type Proof={silhouette:Mask,parts:Readonly<Record<string,Mask>>}

/** Check the ink itself before the effects pass. Use the alpha channel of
 * the isolated, visible part. A flare or an unrelated object cannot pass. */
export function verifyDrawing(at:Inspection,proof:Proof,probes:readonly Probe[]){
  const prefix=[at.shot,at.part,at.frame].join(' / ')+' / '
  if(!probes.length)throw Error(prefix+'no depth probes')
  for(const {name,pixel,visible} of probes){
    const mask=Object.hasOwn(proof.parts,name)?proof.parts[name]:undefined
    if(!mask)throw Error(prefix+'missing mask '+name)
    const visiblePart=alpha(mask,pixel)
    const covered=alpha(proof.silhouette,pixel)
    if(visiblePart!==visible||covered===undefined||visible&&!covered)
      throw Error(prefix+'incorrect view of '+name+' at '+pixel.map(Math.round).join(', '))
  }
}

function alpha({width,height,pixels}:Mask,[x,y]:P){
  const i=Math.floor(x*width/1920),j=Math.floor(y*height/1080)
  if(!Number.isFinite(i+j)||i<0||j<0||i>=width||j>=height)return undefined
  if(pixels.length!==4*width*height)return undefined
  return pixels[4*(j*width+i)+3]!>=128
}
