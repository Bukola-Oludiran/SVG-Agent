/** A movable lamp aimed at the origin of the posed head. A projected
 * triangle interpolates reciprocal depth. A ray quickly leaves the
 * active light cone when it points away from the subject. */
import {type V,sub,norm,cross,perpendicular,dot,clamp} from '../space'
import {coneDepth,type Piece,type PlateView,type Volume} from './head-depth'
import {type Bounce,reflected} from './bounce'
import {group} from './ink'

export type Practical=Bounce&{housing?:string}

export function illuminate(q:Volume,c:PlateView,lamp:Practical){
  const shell=(name:string)=>lamp.housing&&name.startsWith('work:'+lamp.housing)
  const solids=[...q.pieces,...q.holdouts??[],...q.casting??[]]
  const cast=solids.filter(p=>!p.surfaces.every(s=>shell(s.name)))
  const reach=castLight(cast,lamp.source,Math.min(512,Math.round(.683*c.scale)))
  const protectedInk=/pupil|iris|catch|eyeball|lash|nostril|lip|brow|parted|teeth/
  const blocked=c.fields.map(f=>shell(f.name)||protectedInk.test(f.name))
  const result=reflected(c,lamp,(point,id)=>blocked[id]?0:reach(point))
  return group('lamp-light',result)
}

type Project=(point:V)=>V
export function castLight(pieces:Piece[],source:V,resolution:number){
  if(!Number.isFinite(resolution)||resolution<16||resolution>900)throw Error('Check the lamp resolution')
  const project=projection(source)
  const field=coneDepth(pieces.map(p=>projected(p,project)),resolution)
  return (point:V)=>transmission(field,project(point))
}

function projection(source:V):Project{
  const forward=norm(source),up=perpendicular(forward),right=cross(up,forward)
  return (point:V)=>{
    const ray=sub(source,point)
    const inverse=1/Math.max(.01,dot(ray,forward))
    return [dot(ray,right)*inverse,dot(ray,up)*inverse,inverse]
  }
}

function projected(piece:Piece,project:Project):Piece{
  const source=piece.pos,pos=new Float32Array(source.length)
  for(let i=0;i<pos.length;i+=3)pos.set(project([source[i]!,source[i+1]!,source[i+2]!]),i)
  return {...piece,pos}
}

function transmission(c:PlateView,[x,y,inverse]:V){
  const intensity=clamp((1.98-Math.hypot(x,y))*2.2)
  if(!intensity||inverse>=100)return 0
  const px=c.ox+x*c.scale,py=c.oy-y*c.scale
  const a=Math.floor(px),b=Math.floor(py)
  const i=a+b*c.w,k=px-a
  const bias=inverse*(.009*inverse+2.6/c.scale)
  const clear=(j:number)=>clamp(.5+(inverse+bias-c.depth[j]!)/bias)
  const scan=(j:number)=>(1-k)*clear(j)+k*clear(j+1)
  return intensity*((1-(py-b))*scan(i)+(py-b)*scan(i+c.w))
}
