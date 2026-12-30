/** From behind the ribbed back, the vanes on the crown and both
 * wing roots replace the profile. Their pivots stay on the same rig. */
import {type V,add,mul,Y,turn,cross,sub,norm,dot} from '../../../src/construction/space.ts'
import {shove,repeat,rim,round,oval,rotate,star,path,plane,stroke,ink,milk,sun,group} from '../wind/ink.mts'
import {blade} from '../wind/bird.mts'
import {jewel,wheel,pin,gold} from '../wind/metal.mts'
import {visitor,printPass} from '../answer/pip.mts'
import type {Race} from './score.mts'
const light='#aafff4'
export function flyingBird(s:Race,pass='color'){
  const {q,plate}=s.bird
  const v=plate.view,behind=s.frame.id==='ascent'||s.frame.id==='gate'
  if(!behind)return visitor(v,q,pass)
  const {axis,up,normal,pos}=q
  const toCamera=norm(sub(v.eye,mul(q.normal,dot(v.eye,q.normal))))
  const between=norm(cross(normal,toCamera))
  const plume=(far:boolean,i:number)=>{
    const f=q.feather(i,far)
    const s=far?-1:1
    const chord=norm(f.chord),wingWidth=norm(cross(chord,toCamera))
    const width=norm(add(wingWidth,mul(Y,s*.21)))
    const root=add(f.root,axis,.06)
    const rib=plane(v,root,f.chord,mul(width,.796),blade(i,false))
    const boss=pin(...v.pt(add(root,f.chord,.273)),3.412,false,q.tail*i)
    return rib+boss
  }
  const wings=repeat(2,j=>repeat(8,i=>plume(j===0,7-i)))
  const pivot=pos(0,0)
  const tail=repeat(5,i=>{
    const direction=turn(axis,up,15*(i-2))
    const u=turn(direction,normal,-27-q.tail)
    const root=pos(6,-8,2*(i-2))
    return plane(v,root,mul(u,1.024),mul(normal,.511),blade(i,Math.abs(i-2)!==1))
  })
  const cap=path('M-25 4 Q-28 -21 -7 -26 L-1 -34 L4 -29 L10 -31 L13 -24 Q30 -17 25 6L20 21 Q0 34 -20 21Z','@king',ink,1.44)
    +path('M-23 -8 Q0 -33 24 -8 Q4 -19 1 -7 Q-8 -18 -23 -8Z',light)
    +path('M-22 3 Q3 22 22 3Q10 23 7 20L0 28L-7 19 Q-17 20 -22 3Z','#113255',ink,.716)
    +repeat(2,j=>shove(j?21:-21,-2,oval(0,0,4.714,9.06,'#13203d',1,sun,1.74)+star(0,-4,2.95,milk)))
    +repeat(7,i=>round((i-3)*5,-2-.8*Math.abs(i-3),1.11,sun))
    +path('M-19 11 L0 17 L19 11 Q9 23 1 23 Q-12 21 -19 11Z','@fire',ink,.692)
  const body=oval(0,0,27,33,'@marine',1,ink,1.656)
    +path('M-25 -14 L-9 2 L0 -17 L12 1 L24 -14 Q21 22 0 31 Q-19 19 -25 -14Z','@king',ink,.95)
    +oval(0,0,23,27,'none',1,sun,1.047)
    +wheel(16.683,15,5,q.t*2.45,gold,ink,.892)
    +round(0,0,11,'@king',milk,.984)+jewel(0,0,7.568)+rim(8.2,light,.807)
    +repeat(4,i=>rotate(90*i,stroke('M0 -9L0 -14',milk,.712)))+star(0,0,6,light)
  const head=add(q.hinge,normal,-.12)
  const back=(p:V,art:string)=>plane(v,p,normal,between,art)
  const patch=back(head,cap)+wings+tail+back(pivot,body)
  return printPass(group('kingfisher-back',patch),pass)
}
