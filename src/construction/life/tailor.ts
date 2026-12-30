/** Make a fitted jacket over the moving reference surface. The sizing
 * field lives in the bind pose, so it cannot slide with a camera turn. */
import {type V,add,sub,dot,mix,clamp,length,lerp} from '../space'
import {move,type Stage} from './model'
import {drivers,topology} from './bind'
import {lifeSurface} from './surface'
import {normals} from './contour'
import type {Suit} from './torso'

function ramp(a:number,b:number,t:number){
  const x=clamp((t-a)/(b-a))
  return x*x*(3-2*x)
}
function axial(p:V,a:V,b:V){
  const d=sub(b,a)
  return dot(sub(p,a),d)/Math.max(1e-7,dot(d,d))
}
type Mark={arm:number,side:number,t:number,lower:number,sin:number,cos:number,level:number,join:number}
const sample=(r:Suit['bust'],sn:number,cs:number,k=1)=>move(r.center,r.b,r.w*sn*k,0,r.d*cs*k)

export function tailor(v:Stage,s:Suit){
  const skin=lifeSurface(v)
  const {points:r,xyz:rest}=skin.rest
  const n=normals(skin,2)
  const bind:Mark[]=[]
  const xyz:V[]=[]
  const faces:number[]=[]
  const data=topology().drivers
  const a=v.ama,lip=a?.253:.329
  const base=r.spine![1],chest=r.chest![1],rise=chest-base
  const plane=base+rise*.385
  const keep:number[]=[]
  const armBones=drivers.map(k=>/^(upperarm|lowerarm|wrist|finger|metacarpal)/.test(k))
  for(let i=0;i<rest.length;i++){
    const p=rest[i]!,t=skin.xyz[i]!,y=p[1],h=(y-base)/rise
    const side=p[0]>0?'left':'right'
    const shoulder=r[side+'Shoulder']!,elbow=r[side+'Elbow']!,wrist=r[side+'Wrist']!
    let arm=0
    for(let j=i*8;j<i*8+4;j++)if(armBones[data[j]!]!)arm+=data[j+4]!/255
    const low=axial(p,elbow,wrist),up=axial(p,shoulder,elbow)
    const limb=arm>.74||arm>.08&&Math.abs(p[0])>Math.abs(shoulder[0])+.175
    // Keep the axilla shared by the body and the arm. Cut the shell
    // only at the inside of the collar, lower ribs and gauntlets.
    const cutoff=r.neck![1]-.035
    const below=(y<plane-.18&&!limb)
    if(below||limb&&low>1.085){
      keep.push(-1)
      continue
    }
    const faceCenter=.12-.116*ramp(.65,1.48,h)
    const theta=Math.atan2(p[0]/s.bust.w,(p[2]-faceCenter)/s.bust.d)
    const sn=Math.sin(theta),cs=Math.cos(theta)
    const weight=ramp(.05,.78,arm)
    const fold=ramp(.57,.97,up)*(1-ramp(.005,lip,low))
    const fore=ramp(lip-.06,lip+.044,low)
    const blouse=a?.096:.051
    const allowance=lerp(blouse+.028*fold,a?.009:.031,fore)
    const torso=(a?.10:.064)+.029*ramp(1.44,1,h)
    let point=add(t,n[i]!,lerp(torso,allowance,weight))
    if(!limb){
      const along=clamp((h-.15)/.45)
      const tap=mix(sample(s.lowrib,sn,cs,.979),sample(s.bust,sn,cs),along)
      const top=mix(sample(s.bust,sn,cs),sample(s.tensor,sn,cs),clamp((h-.60)/.54))
      const target=h<.6?tap:top
      const change=ramp(.54,1.248,h)
      point=mix(target,point,weight+(1-weight)*change)
      // Continue to the inside of the collar. Dropping whole triangles
      // at this level leaves square steps in the neck-to-shoulder line.
      const neck=ramp(cutoff-.052,cutoff+.115,y)
      if(neck>0)point=mix(point,s.throat.center,neck)
    }
    // Material boundaries are continuous fields. The sleeve seam
    // tracks the outer shoulder at the top and turns into the armpit.
    const taper=ramp(shoulder[1]-.35,shoulder[1]+.23,y)
    const outer=Math.abs(p[0])/Math.abs(shoulder[0])
    const join=Math.max(arm-.59,outer-1.097+.467*taper)
    const k=bind.length
    bind.push({arm,side:p[0]>0?1:-1,t:up,lower:low,sin:sn,cos:cs,level:h,join})
    keep.push(k);xyz.push(point)
  }
  for(let i=0;i<skin.faces.length;i+=3){
    const x=keep[skin.faces[i]!]!,y=keep[skin.faces[i+1]!]!,z=keep[skin.faces[i+2]!]!
    if(x>=0&&y>=0&&z>=0)faces.push(x,y,z)
  }
  // Relax small pits and ridges that would be bridged by cloth.
  for(let iter=0;iter<2;iter++){
    const material=new Float64Array(xyz.length)
    const delta=xyz.map(():V=>[0,0,0]),count=new Uint16Array(xyz.length)
    for(let j=0;j<faces.length;j+=3){
      for(let t=0;t<3;t++){
        const idx=faces[j+t]!,v=faces[j+(t+1)%3]!
        const d=sub(xyz[v]!,xyz[idx]!)
        if(length(d)>.365)continue
        material[idx]=material[idx]!+bind[v]!.join
        count[idx]=count[idx]!+1;delta[idx]=add(delta[idx]!,d)
      }
    }
    for(let i=0;i<xyz.length;i++)if(count[i]){
      xyz[i]=add(xyz[i]!,delta[i]!,.352/count[i]!)
      bind[i]!.join=lerp(bind[i]!.join,material[i]!/count[i]!,.72)
    }
  }
  // A second, loose shell hangs from the ribs. It bridges the waist
  // for Ama and stays fitted across Oru's belt. The two shells overlap.
  const rows=[s.hem,s.hipRow,s.middle,s.waistY,s.waist,s.lowrib,s.bust]
  const levels=[-2.4,-1.96,-1.1,-.63,-.373,.15,.60]
  const m=42
  for(let k=0;k<rows.length;k++){
    const start=xyz.length
    for(let j=0;j<m;j++){
      const theta=j*Math.PI*2/m,sn=Math.sin(theta),cs=Math.cos(theta)
      const index=start+j,next=start+(j+1)%m
      xyz.push(sample(rows[k]!,sn,cs,k===rows.length-1?.992:1))
      bind.push({arm:0,side:sn>0?1:-1,t:-1,lower:-1,sin:sn,cos:cs,level:levels[k]!,join:-.5})
      if(k>0)faces.push(index-m,next-m,index,next-m,next,index)
      if(k===0&&j>1)faces.push(start,index,index-1)
    }
  }
  return {xyz,faces,bind,lip}
}
export type Jacket=ReturnType<typeof tailor>
