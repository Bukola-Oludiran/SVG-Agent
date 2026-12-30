/** Inspect actual hidden surfaces on the print grid. Both isolated
 * silhouettes share the same camera origin and use integer offsets. */
import {exposure,type PlateView,type Volume,type Piece} from './head-depth'

type Pixels=Record<string,number>
export function cover(c:PlateView,q:Volume,object:(name:string)=>boolean){
  const belongs=(p:Piece)=>p.surfaces.every(s=>object(s.name))
  const project=(pieces:Piece[])=>exposure({...q,pieces},c.scale,false).camera
  const prop=project(q.pieces.filter(belongs))
  const figure=project(q.pieces.filter(p=>!belongs(p)))
  const front:Pixels={},back:Pixels={},visible:Pixels={}
  const shown=c.fields.map(f=>object(f.name))
  for(let i=0;i<prop.n;i++){
    if(!prop.ids[i])continue
    const x=i%prop.w-prop.ox,y=Math.floor(i/prop.w)-prop.oy
    const other=sample(figure,x,y)
    const id=sample(c,x,y)
    if(shown[id])add(visible,c.fields[id]!.name)
    if(other)add(shown[id]?front:back,figure.fields[other]!.name)
  }
  return {front,back,visible}
}

function sample(c:PlateView,x:number,y:number){
  const i=x+c.ox,j=y+c.oy
  if(i<0||i>=c.w||j<0||j>=c.h)return 0
  return c.ids[i+j*c.w]!
}

function add(count:Pixels,key:string){
  count[key]=(count[key]??0)+1
}
