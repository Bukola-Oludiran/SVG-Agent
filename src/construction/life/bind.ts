/** A camera independent rest shape. The compact basis is made by
 * examples/life/shoulders/fit.py from 72 unposed adult MPFB shapes.
 * Shape and joint locations always use the same coefficients. */
import {clamp, dist, type V} from '../space'
import type {LifeCues} from './cues'
import {card} from './volume'
import model from './physique.json' with {type:'json'}

function bytes(s:string){
  return Uint8Array.from(atob(s),c=>c.charCodeAt(0))
}
function words(s:string){
  const data=new DataView(bytes(s).buffer)
  return Int16Array.from({length:data.byteLength/2},(_,k)=>data.getInt16(k*2,true))
}
type Packed={modes:string,faces:string,drivers:string}
export function decode(model:Packed){
  // Vertex indices fit in a signed 16 bit value, as do the quantized displacements.
  return {modes:words(model.modes), faces:words(model.faces), drivers:bytes(model.drivers)}
}
let packed:ReturnType<typeof decode>|undefined
export function topology(){
  return packed??=decode(model)
}
export const drivers:readonly string[]=model.bones
export type Points=Record<string,V>
export type BindShape={points:Points, xyz:V[], limited:boolean}
const saved=new Map<string,BindShape>()

export function measures(pose:LifeCues){
  const p=pose.points
  const d=(a:string,b:string)=>dist(p[a]!,p[b]!)
  // The separation of the hip sockets changes as the pelvis articulates.
  return [...card(pose).slice(1),d('base','leftHip'),d('leftCollar','rightCollar'),
    d('leftCollar','leftScapula'),d('leftScapula','leftShoulder'),d('waist','spine'),
    d('spine','chest'),d('chest','neck'),d('neck','leftCollar'),
    d('leftEye','rightEye'),d('leftAnkle','leftToe')]
}
export function bindShape(pose:LifeCues):BindShape{
  return fitMeasurements(measures(pose))
}
/** Fit the surface from the 19 rest measurements without any posed vertices. */
export function fitMeasurements(values:readonly number[]):BindShape{
  return fitBasis(values,model,topology(),saved,'shoulder')
}
type ShapeBasis=Packed&{landmarks:string[],size:number,mean:number[],deviation:number[],coefficients:number[][],units:number[]}
export function fitBasis(values:readonly number[],model:ShapeBasis,packed:ReturnType<typeof decode>,
  saved:Map<string,BindShape>,label:string):BindShape{
  if(values.length!==model.mean.length||!values.every(Number.isFinite)){
    throw Error(`Expected ${model.mean.length} finite measurements for this ${label} model.`)
  }
  // Round off capture noise before fitting, so repeated requests for a
  // build do not depend on which frame was rendered first.
  // A rigid turn can move a measurement a few ulps either side of
  // a half step (for example, 0.234935). Send these ties to the same
  // bin so the skin stays fixed as the actor turns.
  const input=values.map(n=>Math.round(n*1e5+1e-8)*1e-5)
  const key=input.join('/')
  const hit=saved.get(key)
  if(hit)return hit
  const x=input.map((n,j)=>(n-model.mean[j]!)/model.deviation[j]!)
  const scores=[1,...model.coefficients[0]!.map((_,j)=>
    x.reduce((s,n,i)=>s+n*model.coefficients[i]![j]!,0))]
  // A hand-authored cartoon may be well outside the calibration set.
  // Bound its distance from the mean rather than clipping single limbs.
  const radius=Math.hypot(...scores.slice(1))
  const scale=7/Math.max(7,radius)
  const units=scores.map((n,i)=>model.units[i]!*(i===0?n:clamp(n*scale,-4.5,4.5)))
  const {modes}=packed
  const count=model.size+model.landmarks.length
  const data=new Float64Array(count*3)
  for(let j=0;j<units.length;j++){
    const unit=units[j]!,base=j*data.length
    for(let i=0;i<data.length;i++)data[i]=data[i]!+unit*modes[base+i]!
  }
  const xyz=Array.from({length:count},(_,i):V=>[data[i*3]!,data[i*3+1]!,data[i*3+2]!])
  const points:Points=Object.fromEntries(model.landmarks.map((name,i)=>[name,xyz[i]!]))
  const shape={points,xyz:xyz.slice(model.landmarks.length),limited:scale<1||scores.some(n=>Math.abs(n)>4.5)}
  if(saved.size>=12)saved.delete(saved.keys().next().value!)
  saved.set(key,shape)
  return shape
}
