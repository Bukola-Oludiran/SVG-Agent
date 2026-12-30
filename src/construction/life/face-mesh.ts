/** Compile the portrait drawing board once per performance. Store the actual
 * vertices and surface prints in local space. Neither a view nor a picture
 * belongs in this cache. The deformed neck is always built at exposure time. */
import {z} from 'zod'
import {Board,setup} from '../board'
import {drawHead} from '../head'
import {drawLathe} from '../lathe'
import {equipment} from './company'
import {drawSections} from '../sections'
import {drawDraft} from '../drafting'
import {type Pixel,type V,det} from '../space'
import type {headPlan} from './cast'

const settings=z.object(setup)
const piece=equipment
type Role=ReturnType<typeof headPlan>
export type Surface={name:string,paint:string}
export type Trail={id:string,points:V[],weight:number,bias:number,load?:number[]}
export type Model={
  xyz:Float32Array,normals:Float32Array,indices:Uint32Array,parts:Uint16Array,
  surfaces:Surface[],trails:Trail[],solid:number
}
function compile({plan}:Role):Model{
  // The registration view is a fixed oblique orthographic chart. It avoids
  // losing triangles edge-on to a principal axis. Invert it before caching.
  const b=new Board(settings.parse(plan),undefined,undefined,undefined,160000)
  for(const source of plan.items){
    const item=piece.parse(source),p=b.part(item)
    switch(item.type){
      case 'head':drawHead(p,item,item.bust,false,item.neck);break
      case 'patch':drawSections(p,item);break
      case 'lathe':drawLathe(p,item);break
      default:drawDraft(p,item)
    }
  }
  const xyz:number[]=[],normals:number[]=[],indices:number[]=[],parts:number[]=[]
  const surfaces:Surface[]=[],trails:Trail[]=[]
  const keys=new Map<string,number>()
  function tag(name:string,paint:string){
    const k=name+paint
    let v=keys.get(k)
    if(v===undefined){v=surfaces.length;surfaces.push({name,paint});keys.set(k,v)}
    return v
  }
  const point=(q:Pixel)=>b.cam.atDepth(q.p,q.depth)
  const seen=new Map<Pixel,number>()
  const prints:{layer:number,part:number,idx:number[]}[]=[]
  for(const f of b.faces){
    // Normals on the board are eye-facing. Undo that choice now, then
    // orient the interpolated normal to the new view at the visible sample.
    const direction=f.area>0?1:-1
    const corners=f.tri.map((q,k)=>{
      let j=seen.get(q)
      if(j===undefined){
        j=xyz.length/3;seen.set(q,j)
        const n=f.normals?.[k]??f.normal
        xyz.push(...point(q));normals.push(direction*n[0],direction*n[1],direction*n[2])
      }
      return j*3
    })
    indices.push(...corners);parts.push(tag(f.id,f.paint))
    // A printed pupil is a patch of the eyeball. Recover barycentric
    // coordinates on each of its host triangles, including at the cut edge.
    for(const p of f.prints??[]){
      const [a,c,d]=f.tri
      const slot={layer:p.order,part:tag(p.id,p.color),idx:[] as number[]}
      for(const poly of p.polys){
        const start=xyz.length
        for(const t of poly){
          const u=det(t,c.p,d.p)/f.area,v=det(a.p,t,d.p)/f.area,w=1-u-v
          const mix=(arr:number[],k:number)=>
            u*arr[corners[0]!+k]!+v*arr[corners[1]!+k]!+w*arr[corners[2]!+k]!
          for(let k=0;k<3;k++){xyz.push(mix(xyz,k));normals.push(mix(normals,k))}
        }
        for(let j=start+6;j<xyz.length;j+=3)slot.idx.push(start,j-3,j)
      }
      prints.push(slot)
    }
  }
  const solid=indices.length
  for(const {part,idx} of prints.sort((a,c)=>a.layer-c.layer)){
    for(let i=0;i<idx.length;i+=3){indices.push(idx[i]!,idx[i+1]!,idx[i+2]!);parts.push(part)}
  }
  for(const m of b.marks){
    if(!m.space||m.layer!=='ink'||m.id.endsWith('-edge')||m.id==='box-fold'||m.id==='shell-fold'||m.id==='mass-fold'||m.id==='pipe-fold')continue
    trails.push({id:m.id,weight:m.weight,bias:m.bias,load:m.load,points:m.space.map(point)})
  }
  return {xyz:Float32Array.from(xyz),normals:Float32Array.from(normals),indices:Uint32Array.from(indices),
    parts:Uint16Array.from(parts),surfaces,trails,solid}
}
const cache=new Map<string,Model>()
export function faceMesh(role:Role){
  if(!role.local)throw Error('The mesh requires a local head plan.')
  let q=cache.get(role.key)
  if(q)cache.delete(role.key)
  else q=compile(role)
  cache.set(role.key,q)
  if(cache.size>12)cache.delete(cache.keys().next().value!)
  return q
}
