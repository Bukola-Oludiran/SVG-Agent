/** Orthographic visibility for a posed portrait. Interpolate in the
 * actor's head units. The camera and the light see the same triangles. */
import {type V,type P,sub,mul,range,norm,cross,dot,X,Y,Z} from '../space'
import type {character,headPlan} from './cast'
import {type Model,type Surface,faceMesh} from './face-mesh'
import {type Stage,move} from './model'
import {neckOpening,neckShell} from './neck-art'
import {normals as vertexNormals,type Shell} from './contour'

type Role=ReturnType<typeof character>
type Plate=Pick<Model,'indices'|'surfaces'|'parts'|'solid'>
export type Piece=Plate & {pos:Float32Array,normal:Float32Array}
export type View={x:V,y:V,z:V}
function orient(q:Float32Array,{x,y,z}:View){
  const out=new Float32Array(q.length)
  for(let i=0;i<q.length;i+=3){
    const a=q[i]!,b=q[i+1]!,c=q[i+2]!
    out[i]=x[0]*a+x[1]*b+x[2]*c
    out[i+1]=y[0]*a+y[1]*b+y[2]*c
    out[i+2]=z[0]*a+z[1]*b+z[2]*c
  }
  return out
}
/** The near wall clips the neck on the same rim for board and colour. */
export function collarWall(v:Stage):Shell{
  const rim=neckOpening(v),n=64
  const angle=Math.atan2(dot(v.eye,v.chest.x)/rim.width,dot(v.eye,v.chest.z)/rim.depth)
  const row=(h:number,k:number)=>range(n,i=>{
    const a=angle+(i/(n-1)-.5)*Math.PI
    return move(v.get('neck'),v.chest,rim.width*k*Math.sin(a),h,rim.center+rim.depth*k*Math.cos(a))
  })
  const xyz=[...row(rim.height+.001,1.016),...row(-.218,1.48),move(v.get('neck'),v.chest,0,-.218,rim.center)]
  const faces:number[]=[]
  for(let i=0;i<n-1;i++){
    faces.push(i,i+1,i+n+1,i,i+n+1,i+n)
    if(dot(v.eye,v.chest.y)<0)faces.push(n*2,i+n+1,i+n)
  }
  return {xyz,faces}
}
export function shell(q:Shell,name:string,view:View,camera:(p:V)=>V):Piece{
  const pos=Float32Array.from(q.xyz.flatMap(camera))
  const normal=orient(Float32Array.from(vertexNormals(q,name==='cervical'?5:2).flat()),view)
  return {pos,normal,surfaces:[{name,paint:''}],indices:Uint32Array.from(q.faces,x=>x*3),
    solid:q.faces.length,parts:new Uint16Array(q.faces.length/3)}
}
export function projectHead(role:ReturnType<typeof headPlan>,view:View){
  const mesh=faceMesh(role)
  const head={...mesh,pos:orient(mesh.xyz,view),normal:orient(mesh.normals,view)}
  return {view,pieces:[head] as Piece[],trails:mesh.trails,triangles:head.solid/3}
}
export function volume(v:Stage,role:Role,withCoat=false){
  const frame={x:v.x,y:v.y,z:v.eye}
  const rows=(a:V):V=>[dot(a,v.head.x),dot(a,v.head.y),dot(a,v.head.z)]
  const view:View={x:rows(frame.x),y:rows(frame.y),z:rows(frame.z)}
  const {origin,height}=role.seat
  const camera=(p:V):V=>{
    const u=mul(sub(p,origin),1/height)
    return [dot(frame.x,u),dot(frame.y,u),dot(frame.z,u)]
  }
  const base=projectHead(role,view)
  const {pieces}=base
  const neck=v.job.neck==='fitted'?neckShell(v,true,role.underChin):undefined
  if(neck)pieces.push(shell(neck,'cervical',frame,camera))
  const collar=neck&&!withCoat?shell(collarWall(v),'opening',frame,camera):undefined
  return {...base,frame,camera,collar,triangles:pieces.reduce((n,x)=>n+x.solid/3,0)}
}
export type Volume=ReturnType<typeof projectHead>&{collar?:Piece,holdouts?:Piece[],casting?:Piece[],sun?:V,bottom?:number,oralGate?:boolean}
const portraitSun=norm([-.64,.86,.80])
/** Input positions already contain perspective coordinates and reciprocal
 * distance. Bound the light field independently of the scenery behind it. */
export function coneDepth(pieces:Piece[],scale:number){
  const view={x:X,y:Y,z:Z}
  return plate({pieces,view,trails:[],triangles:0},scale,true,{...view,aperture:2})
}
function plate(assembly:Volume,scale:number,light:boolean,lamp:View&{aperture?:number}){
  const layers=assembly.pieces.slice()
  if(light&&assembly.casting)layers.push(...assembly.casting)
  if(!light&&assembly.collar)layers.push(assembly.collar)
  // Shared props can be printed by another actor. They still write
  // depth and cast shadows here, without widening this actor's plate.
  const bounds=light?assembly.pieces.length:layers.length
  if(assembly.holdouts)layers.push(...assembly.holdouts)
  const locations=layers.map(q=>light?orient(q.pos,lamp):q.pos)
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
  // External objects can throw shadows without extending the drawing
  // or the light plate beyond the receivers.
  for(const [k,pos] of locations.slice(0,bounds).entries()){
    const film=layers[k]!.pos
    for(let i=0;i<pos.length;i+=3){
      // Limit the receiving field, including its footprint in the light.
      // All triangles still participate as occluders in the depth pass.
      if(assembly.bottom!==undefined&&-film[i+1]!>assembly.bottom+.33)continue
      const a=pos[i]!,b=-pos[i+1]!
      if(a<left)left=a
      if(a>right)right=a
      if(b<top)top=b
      if(b>bottom)bottom=b
    }
  }
  if(assembly.bottom!==undefined&&!light)bottom=Math.min(bottom,assembly.bottom)
  if(lamp.aperture){
    left=top=-lamp.aperture
    right=bottom=lamp.aperture
  }
  const ox=4-Math.floor(left*scale),oy=4-Math.floor(top*scale)
  const w=Math.ceil(right*scale)+ox+5,h=Math.ceil(bottom*scale)+oy+5,n=w*h
  if(!Number.isSafeInteger(n)||w<1||h<1||n>16_000_000)throw Error('Portrait exceeds the image budget. Check the head and neck spacing.')
  const depth=new Float32Array(n).fill(-Infinity)
  const ids=new Uint16Array(n)
  const nx=new Float32Array(light?0:n),ny=new Float32Array(nx.length),nz=new Float32Array(nx.length)
  const border=assembly.bottom!==undefined?3:0
  const fields:Surface[]=[{name:'air',paint:''}]
  for(const [index,q] of layers.entries()){
    const pos=locations[index]!,{indices,parts,normal}=q
    const base=fields.length
    fields.push(...q.surfaces)
    const collar=q===assembly.collar||(!light&&index>=bounds)
    // A tooth sits inside the mouth. For articulated lips, accept a
    // crown only through the visible mouth pocket. The pocket is built
    // before the two dental arches and shares the wet edges with the lips.
    // This preserves both solids while the corners narrow or turn away.
    const gate=assembly.oralGate&&q.surfaces.some(p=>p.name.endsWith('-parted'))
      ?q.surfaces.map(f=>f.name.endsWith('-parted')?1:f.name.endsWith('-teeth')?2:0):undefined
    const end=light?q.solid:indices.length
    for(let j=0;j<end;j+=3){
      const a=indices[j]!,b=indices[j+1]!,c=indices[j+2]!
      const x0=ox+scale*pos[a]!,y0=oy-scale*pos[a+1]!,z0=pos[a+2]!
      const x1=ox+scale*pos[b]!,y1=oy-scale*pos[b+1]!
      const x2=ox+scale*pos[c]!,y2=oy-scale*pos[c+1]!
      const lo=Math.max(border,Math.ceil(Math.min(x0,x1,x2))),hi=Math.min(w-1-border,Math.floor(Math.max(x0,x1,x2)))
      const start=Math.max(border,Math.ceil(Math.min(y0,y1,y2))),finish=Math.min(h-1-border,Math.floor(Math.max(y0,y1,y2)))
      if(lo>hi||start>finish)continue
      const u=x1-x0,r=y1-y0,t=x2-x0,s=y2-y0,det=u*s-r*t
      if(Math.abs(det)<1e-10)continue
      const inv=1/det,bz=pos[b+2]!-z0,cz=pos[c+2]!-z0
      const id=base+parts[j/3]!,print=j>=q.solid
      const crown=gate?.[id-base]===2
      const dx=s*inv,ex=-r*inv
      for(let row=start;row<=finish;row++){
        let beta=((lo-x0)*s-(row-y0)*t)*inv,gamma=((row-y0)*u-(lo-x0)*r)*inv
        for(let i=row*w+lo,last=row*w+hi;i<=last;i++,beta+=dx,gamma+=ex){
          if(beta< -1e-7||gamma< -1e-7||beta+gamma>1.0000001)continue
          const z=z0+bz*beta+cz*gamma
          if(print){
            if(Math.abs(z-depth[i]!)<.000002)ids[i]=id
            continue
          }
          if(z<=depth[i]!||crown&&!gate![ids[i]!-base])continue
          depth[i]=z
          if(light){ids[i]=id;continue}
          if(collar){ids[i]=0;continue}
          ids[i]=id
          const alpha=1-beta-gamma
          nx[i]=alpha*normal[a]!+beta*normal[b]!+gamma*normal[c]!
          ny[i]=alpha*normal[a+1]!+beta*normal[b+1]!+gamma*normal[c+1]!
          nz[i]=alpha*normal[a+2]!+beta*normal[b+2]!+gamma*normal[c+2]!
        }
      }
    }
  }
  const xy=(i:number):P=>[(i%w-ox-.5)*100/scale,(Math.floor(i/w)-oy-.5)*100/scale]
  return {w,h,n,ox,oy,scale,depth,ids,nx,ny,nz,fields,xy}
}
export type PlateView=ReturnType<typeof plate>
export function exposure(assembly:Volume,scale:number,shade:boolean){
  const sun=assembly.sun?norm(assembly.sun):portraitSun
  const right=norm(cross(Y,sun))
  const lamp:View={x:right,y:cross(sun,right),z:sun}
  const camera=plate(assembly,scale,false,lamp)
  const sunMap=shade?plate(assembly,Math.round(scale*.86),true,lamp):undefined
  function shadow(x:number,y:number,z:number){
    if(!sunMap)return 0
    const {w,h,ox,oy,scale,depth}=sunMap
    const a=ox+(lamp.x[0]*x+lamp.x[2]*z)*scale
    const b=oy-(lamp.y[0]*x+lamp.y[1]*y+lamp.y[2]*z)*scale
    if(a<0||a>=w-1||b<0||b>=h-1)return 0
    const u=Math.floor(a),v=Math.floor(b),i=v*w+u
    const z0=sun[0]*x+sun[1]*y+sun[2]*z
    // Blend light depth at the receiver. Across a silhouette keep the
    // closest covered sample out of the adjacent empty space.
    const d1=depth[i]!-z0,d2=depth[i+1]!-z0,d3=depth[i+w]!-z0,d4=depth[i+w+1]!-z0
    const e=a-u,f=b-v
    return (1-f)*((1-e)*Math.max(0,d1)+e*Math.max(0,d2))+f*((1-e)*Math.max(0,d3)+e*Math.max(0,d4))
  }
  function caster(x:number,y:number,z:number){
    if(!sunMap)return 0
    const {w,ox,oy,scale,ids}=sunMap
    const a=Math.round(ox+(lamp.x[0]*x+lamp.x[2]*z)*scale)
    const b=Math.round(oy-(lamp.y[0]*x+lamp.y[1]*y+lamp.y[2]*z)*scale)
    return ids[b*w+a]??0
  }
  return {camera,shadow,sun,caster}
}
