/** A planted left hand. Work backwards from a plane through the heel
 * of the thumb. A finger flexes at its own root until a lofted pad
 * reaches that same plane. Nothing is stretched to meet the surface. */
import {type V,add,mul,lerp,X,Y,Z,O} from '../space'
import {articulate,type HandSpec} from '../handoff/hand'
import {type Surface} from '../handoff/geometry'
const lowest=(s:Surface)=>s.rows.flat().reduce((a,b)=>a[1]<b[1]?a:b)
export function fitBrace(){
  const s:HandSpec={side:'left',size:.875,cup:.18,wrist:O,
    basis:{x:mul(Z,-1),y:X,z:mul(Y,-1)},
    thumb:[9,38,8,8],fingers:[[7,2,14,6],[2,2,13,5],[-4,1,12,6],[-11,1,10,5]]}
  const height=()=>-lowest(articulate('ama',s).heel)[1]
  for(let i=0;i<5;i++){
    const finger=!i?s.thumb:s.fingers[i-1]!,j=i===0?0:1
    let a=-8,b=20
    const gap=()=>{
      const h=articulate('ama',s)
      return lowest(h.digits[i]!.pad)[1]-lowest(h.heel)[1]
    }
    finger[j]=a
    if(gap()<0)throw Error('Raise the hand before bracing')
    finger[j]=b
    if(gap()>0)throw Error('Finger cannot reach the support')
    for(let k=0;k<41;k++){
      finger[j]=(a+b)/2
      if(gap()>0)a=finger[j]!
      else b=finger[j]!
    }
    finger[j]=a
  }
  return {spec:s,height:height()}
}
let cache:ReturnType<typeof fitBrace>|undefined
/** Center marks the underside of the wrist, projected onto the shelf. */
export function plantedPalm(center:V){
  const {spec,height}=cache??=fitBrace()
  const wrist=add(center,Y,height)
  return {wrist,basis:spec.basis,spec:{...structuredClone(spec),wrist}}
}
export function spreadHand(from:HandSpec,to:HandSpec,t:number):HandSpec{
  if(from.side!==to.side||from.size!==to.size)throw Error('Keep the same hand')
  const q=structuredClone(from)
  q.cup=lerp(from.cup,to.cup,t)
  for(const [j,d] of [q.thumb,...q.fingers].entries()){
    const e=j===0?to.thumb:to.fingers[j-1]!
    for(let k=0;k<4;k++)d[k]=lerp(d[k]!,e[k]!,t)
  }
  return q
}
