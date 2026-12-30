/** The escapement, enamel primaries and two legs use the same hinges
 * for a loose drawing, a finished frame or a camera revision. */
import {type Camera,type V,Y,add,mul,turn,xy,group,stroke,oval,round,arc,shove,rotate,
  plane,repeat,star,ink,sun,milk} from '../wind/ink.mts'
import {dist,mix,sub,norm,cross,clamp} from '../../../src/construction/space.ts'
import {jewel,pin,gold,wheel} from '../wind/metal.mts'
import {birdHead,breast,blade} from '../wind/bird.mts'
import type {Bird} from './flight.mts'
import {land} from './timeline.mts'
const navy='#101732',pale='#bffff0'

/** The distal contact is the datum. Fold both knuckles upstream of it.
 * Each toe curls independently when the leg is tucked. */
export function legs(q:Bird){
  return q.toes.map((toe,i)=>{
    const d=i?1:-1
    const hip=q.pos(d*7.9,-14,d*3.6)
    const axis=sub(toe,hip)
    const bend=norm(cross(q.normal,axis))
    const length=dist(hip,toe)
    const ankle=add(toe,Y,.041)
    const knee=add(mix(hip,ankle,.595),bend,Math.sqrt(Math.max(.00025,.173**2-.25*length**2)))
    const a=turn(q.axis,q.normal,(-q.lean+40*q.tuck))
    const digit=(x:number,y:number,z=0)=>add(add(add(toe,a,x*.01),Y,y*.01),q.normal,z*.01)
    return {hip,knee,ankle,toe,digit}
  })
}
function feet(v:Camera,q:Bird){
  const roost=q.t>600?1-q.tuck:clamp(1-(land-q.t)*.133)
  return legs(q).map(({hip,knee,ankle,toe,digit},i)=>{
    const line=(points:V[],w:number,c:string)=>stroke('M'+points.map(p=>xy(v.pt(p))).join('L'),c,w)
    const limb=[hip,knee,ankle,toe]
    const claw=(d:number,a:number)=>{
      const root=digit(-1,2,d*1.5)
      const knuckle=digit(-5.8*a,3.6,d*3)
      const claw=digit(-9.5*a,1.8-d*.376,d*3)
      const nail=digit(-11*a,.42-q.tuck,d*2)
      const pts=[root,knuckle,claw,nail]
      return line(pts,3.41,ink)+line(pts,1.633,d===1?milk:gold)
    }
    return shove(...v.pt(toe),oval(-.58,1.2,12.75,2.614,'#220e21',.69*roost))
      +line(limb,6.418,ink)+line(limb,4.42,i?'#e79733':'#ad5232')+line(limb,1.451,milk)
      +pin(...v.pt(knee),4.261,false,q.lean+45)
      +claw(-1,-.717)+claw(-1,.871)+claw(1,1.081)+round(...v.pt(ankle),2.303,sun,ink,.664)
  }).join('')
}
// Resolve enamel and brass to a single print vocabulary for line,
// shadow and flat studies. Keep the very same paths and occlusion order.
const enamel:Record<string,string>={marine:'#1d4665',quill:'#007790',gem:'#51d4d1',
  gold:'#edab46',edge:'#ffe795',king:'#116987',downy:'#f49b3b',collar:'#12385c',
  ice:'#97eeee',fire:'#ed762e',glass:'#295075'}
export function printPass(art:string,pass:string){
  if(pass==='color')return art
  return art.replace(/\b(fill|stroke)="([^"]+)"/g,(tag,k:string,c:string)=>{
    if(c==='none')return tag
    const solid=enamel[c.slice(5,-1)]??c
    const dark=['#101732','#091b3a','#1c1632','#071023','#391a3c','#220e21'].includes(solid)
    const edge=k==='stroke',pupil=solid==='#071023'
    const light=['#bffff0','#ffffed','#fff1b2','#fff0a4','#e1fff8','#87fbee','#ffe795'].includes(solid)
    const shade=dark?'#857b90':light?'#ffffff':['#116987','#12385c','#1d4665'].includes(solid)?'#bcb5c4':'#dedbe4'
    const pigment=pass==='silhouette'?ink:pass==='flat'?solid:pupil?ink:
      pass==='shadows'?(edge&&!light?ink:shade):edge&&!light?ink:dark?'#272236':'#ffffff'
    return k+'="'+pigment+'"'
  })
}
export function visitor(v:Camera,q:Bird,pass='color'){
  const wing=(far:boolean)=>group(far?'port':'starboard',repeat(8,j=>{
    const i=far?7-j:j,{root,chord,width}=q.feather(i,far)
    return plane(v,root,chord,width,blade(i,far))
  }))
  const tail=repeat(4,i=>{
    const a=15+8*i+q.lean*.51+q.tail
    return plane(v,q.pos(12,-8,i),mul(turn(q.axis,q.normal,-a),.737),mul(turn(q.up,q.normal,-a),.598),blade(i,true))
  })
  const head=plane(v,q.hinge,q.hx,q.hy,birdHead(q,q.t,q.shut),'beak')
  const pulse=Math.max(0,Math.sin((q.t-18)*Math.PI/33))**9
  const brooch=round(0,0,20,'@king',ink,1.028)+wheel(17.4,18,6,(539+q.t)*1.683,gold,ink,.816)
    +round(0,0,12.57,navy,milk,.61)+repeat(12,i=>rotate(i*30,stroke('M0 -11V-9.42',milk,.641)))
    +jewel(0,0,7.36,.97)+star(-2,-3,6.79+pulse*6,'#ffffed')
    +stroke(arc(18.4,-73,18),pale,.789,.78)
  return printPass(group('hourbird',tail+wing(true)+feet(v,q)+plane(v,q.here,q.axis,q.up,breast())
    +wing(false)+plane(v,q.brooch,q.axis,q.up,brooch)+head),pass)
}
