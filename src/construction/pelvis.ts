/** Hollow tapered basin in the pelvic frame. Keep the brim, iliac
 * crest, sacrum, pubic arch and two hip sockets distinct. Turning the
 * entire volume preserves the inlet in plan and changes its projection. */
import {type Frame,type V,add,mix,lerp,tau,rad,sample,cubic,clamp} from './space'
import type {Measures} from './proportions'
export function pelvicBasin(b:Frame,breadth:number,build:number,m:Measures){
 const p=b.point,h=m.pelvicHeight,d=m.pelvicDepth*build
 const front:V=[0,-.208*h,.318*d],prom:V=[0,.203*h,-.155*d]
 const apex:V=[0,-.245*h,.281*d],sit=-.403*h
 const archHalf=(apex[1]-sit)*Math.tan(m.pubicArch*.5*rad)
 const sacrum=p([0,.189*h,-.336*d])
 const tip=p([0,-.245*h,-.246*d])
 // The promontory indents the rear of the inlet. The two oblique
 // side walls pass inside the iliac wings, not over their crests.
 const inlet=(t:number):V=>{
    const x=Math.sin(t*tau),z=Math.cos(t*tau)
    const snub=clamp(1-(m.inlet-.84)*2.55)
    const back=.205*d*(1+.076*m.inlet)
    const recess=back*(.075+.291*snub)*Math.exp(-((x/.48)**2))*Math.max(0,-z)**2
    const u=x*breadth*.235*m.inlet*(1-(.047+snub*.135)*z)
    const depth=lerp(-back,front[2],(z+1)*.5)+recess
    return p([u,lerp(prom[1],front[1],(z+1)*.5),depth])
 }
 const side=(sign:number)=>{
    const seatLocal:V=[sign*breadth*.298*m.socketSpan,0,0]
    const socket=p(seatLocal)
    const asis=p([sign*.329*breadth,.237*h,.27*d])
    const crest=p([sign*.439*breadth,.382*h,.023*d])
    const psis=p([sign*.146*breadth*m.sacrum,.247*h,-.279*d])
    const corner=p([sign*archHalf,sit,.137*d])
    const bottom=p([sign*Math.max(archHalf,.104*breadth),sit,-.127*d])
    const wing=(t:number)=>t<.46?cubic(asis,p([sign*.368*breadth,.343*h,.248*d]),
      p([sign*.432*breadth,.382*h,.158*d]),crest,t/.46):
      cubic(crest,p([sign*.446*breadth,.387*h,-.102*d]),p([sign*.289*breadth,.309*h,-.237*d]),psis,(t-.46)/.54)
    const arch=(t:number)=>mix(p(apex),corner,t)
    const upper=p([sign*.125*breadth*m.sacrum,.259*h,-.256*d])
    const outer=p([sign*.046*breadth*m.sacrum,-.193*h,-.265*d])
    const lower=p([sign*.254*breadth,.044*h,-.191*d])
    const fan=(t:number,u:number)=>mix(mix(socket,lower,t),wing(t),u)
    const lip=sample(24,t=>add(socket,b.vector([sign*.054,Math.sin(t*tau)*.101,.095*Math.cos(t*tau)])))
    const brace=[p(front),p(apex),corner,bottom,lower,psis]
    const rail=(t:number)=>cubic(p(front),p([sign*.159*breadth,-.204*h,.32*d]),
         p([sign*.249*breadth,-.023*h,.154*d]),socket,t)
    const seat=(t:number)=>cubic(corner,p([sign*Math.max(.164*breadth,archHalf),-.418*h,.081*d]),
         p([sign*.301*breadth,-.248*h,-.085*d]),socket,t)
    const channel=sample(22,rail)
    const opening=sample(38,t=>{
       const u=.49+.369*Math.cos(t*tau),v=.512+.306*Math.sin(t*tau)
       return mix(rail(u),seat(u),v)
    })

    return {opening,seat,asis,crest,psis,corner,bottom,arch,wing,socket,fan,lip,upper,outer,lower,brace,channel}
 }
 const left=side(1),right=side(-1)
 const plate=[right.upper,left.upper,left.outer,tip,right.outer,right.upper]
 const arch=[right.corner,p(apex),left.corner]
 const rim=[...sample(28,t=>right.wing(1-t)),...sample(28,t=>left.wing(t))]
 return {left,right,inlet,sacrum,tip,front:p(front),promontory:inlet(.5),apex:p(apex),arch,plate,rim,frame:b}
}
export type PelvicBasin=ReturnType<typeof pelvicBasin>
