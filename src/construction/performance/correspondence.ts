/** A tensioned palm uses 96 points around a section. The grip model
 * can use 32. Split both sets of triangles on their common parameter
 * domain. Linear interpolation along a ring alone would cut off part of
 * the diagonal in every non-planar quad. Keep both diagonals and caps. */
import {type P,type V,mix,add} from '../space'
import type {Solid} from '../contact/solids'

function rings(surface:Solid,n:number){
  const {pos,indices,solid}=surface.mesh(),rows=(pos.length/3-2)/n
  if(surface.id!=='palm'||!Number.isInteger(rows)||rows<2||solid!==6*rows*n)
    throw Error('Unexpected palm mesh')
  let k=0
  function face(a:number,b:number,c:number){
    for(const i of [a,b,c])if(indices[k++]!==3*i)throw Error('Palm tessellation changed')
  }
  for(let r=0;r<rows-1;r++)for(let j=0;j<n;j++){
    const a=r*n+j,b=r*n+(j+1)%n
    face(a,b,b+n);face(a,b+n,a+n)
  }
  for(const r of [0,rows-1])for(let j=0;j<n;j++){
    const a=r*n+j,b=r*n+(j+1)%n
    if(!r)face(b,a,rows*n)
    else face(a,b,rows*n+1)
  }
  const get=(i:number):V=>[pos[3*i]!,pos[3*i+1]!,pos[3*i+2]!]
  const at=(r:number,j:number)=>get(r*n+j%n)
  function point(r:number,j:number,u:number,v:number){
    const a=at(r,j),b=u>=v?at(r,j+1):at(r+1,j),c=at(r+1,j+1)
    const m=Math.max(u,v),w=Math.min(u,v)
    return add(add(add([0,0,0],a,1-m),b,m-w),c,w)
  }
  return {rows,at,point,cap:(upper:boolean)=>get(rows*n+(upper?1:0))}
}
const eps=1e-11
function clip(polygon:P[],side:number){
  const out:P[]=[]
  const d=([x,y]:P)=>side*(x-y)
  for(let i=0;i<polygon.length;i++){
    const a=polygon[i]!,b=polygon[(i+1)%polygon.length]!,u=d(a),v=d(b)
    if(u>=-eps)out.push(a)
    if((u>eps&&v< -eps)||(u< -eps&&v>eps)){
      const x=a[0]+u/(u-v)*(b[0]-a[0])
      out.push([x,x])
    }
  }
  return out
}
export function matchPalm(a:Solid,b:Solid):[Solid,Solid]{
  if(a.id!=='palm'||b.id!=='palm'||a.side!==b.side)throw Error('Use the same palm')
  const x=a.mesh(),y=b.mesh()
  if(x.solid===y.solid)return [a,b]
  if(x.solid>y.solid){const [p,q]=matchPalm(b,a);return [q,p]}
  const small=rings(a,32),large=rings(b,96),rows=small.rows
  if(large.rows!==rows)throw Error('Palm sections changed')
  const before:number[]=[],after:number[]=[]
  function vertex(p:V,q:V){before.push(...p);after.push(...q)}
  for(let j=0;j<96;j++){
    const column=Math.floor(j/3),offset=j%3,lo=offset/3,hi=(offset+1)/3
    {
      const faces:P[][]=[[[lo,0],[hi,0],[hi,1]],[[lo,0],[hi,1],[lo,1]]]
      for(const face of faces)for(const sign of [-1,1]){
        const shape=clip(face,sign)
        if(shape.length<3)continue
        for(let i=1;i+1<shape.length;i++)for(let r=0;r<rows-1;r++)
          for(const [u,v] of [shape[0]!,shape[i]!,shape[i+1]!])
            vertex(small.point(r,column,u,v),large.point(r,j,3*u-offset,v))
      }
    }
    for(const end of [false,true]){
      const r=end?rows-1:0
      for(const u of end?[0,1]:[1,0])
        vertex(mix(small.at(r,column),small.at(r,column+1),(offset+u)/3),large.at(r,j+u))
      vertex(small.cap(end),large.cap(end))
    }
  }
  const indices=Uint32Array.from({length:before.length/3},(_,i)=>3*i)
  function mesh(s:Solid,values:number[]):Solid{
    const pos=Float64Array.from(values)
    return {...s,mesh:()=>({pos,indices,solid:indices.length})}
  }
  return [mesh(a,before),mesh(b,after)]
}
