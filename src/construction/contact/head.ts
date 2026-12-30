/** The skull, mobile jaw, hair and accessories use their actual head mount,
 * eye target and expression. Keep the vertex buffer in body or set space. */
import {type V,sub,dot} from '../space'
import type {Stage} from '../life/model'
import type {character} from '../life/cast'
import {faceMesh} from '../life/face-mesh'
import {boundsOf} from '../handoff/collisions'
export type Portrait=ReturnType<typeof character>
function compile(role:Portrait){
  const {xyz,indices,parts,surfaces,solid}=faceMesh(role),{point}=role.seat
  const pos=new Float64Array(xyz.length)
  for(let i=0;i<xyz.length;i+=3){
    const p=point([xyz[i]!,xyz[i+1]!,xyz[i+2]!])
    pos[i]=p[0];pos[i+1]=p[1];pos[i+2]=p[2]
  }
  const part=(triangle:number)=>surfaces[parts[triangle]!]!.name
  return {pos,indices,solid,part,...boundsOf({pos})}
}

const compiled=new WeakMap<Portrait,ReturnType<typeof compile>>()
export function headSkin(role:Portrait){
  let skin=compiled.get(role)
  if(!skin){skin=compile(role);compiled.set(role,skin)}
  return skin
}
export type HeadSkin=ReturnType<typeof headSkin>
/** The chest, not the camera, owns the collar. Find the underside of
 * the posed jaw near its standing edge. Use a rounded clearance field
 * so the cloth starts yielding before the chin reaches the piping. */
export function collarLoad(v:Stage,skin:HeadSkin){
  const p=skin.pos,n=v.get('neck'),b=v.chest
  const low:V[]=[]
  for(let i=0;i<p.length;i+=3){
    const q=sub([p[i]!,p[i+1]!,p[i+2]!],n),h=dot(q,b.y)
    if(h<.158)low.push([dot(q,b.x),h,dot(q,b.z)])
  }
  return (x:number,y:number,z:number)=>{
    let depth=-.02
    for(const [u,h,w] of low){
      const dr=(u-x)**2+(w-z)**2
      if(dr>.064)continue
      const value=y-h+.016-4*Math.max(0,Math.sqrt(dr)-.041)**2
      if(value>depth)depth=value
    }
    // Ease the first 0.02 head lengths into compression.
    return depth<=-.02?0:depth<.02?(depth+.02)**2/.08:depth
  }
}
