import {seat,shove,stroke,group,path,xy,repeat,ease,stream,ink,round,gold,pearl,sun,star,pin,milk,rect} from './paper.mts'
import {observatory,lamp,tower} from './spire.mts'
import {type Whale} from './hull.mts'
type Lighting=(facade:number,delay:number)=>number
export function town(w:Whale,beacon=1,lighting?:Lighting){
 const {v,t}=w
 const r=stream(959)
 const on=lighting??((x:number,q:number)=>ease(t,786+q+.084*Math.abs(x-50),792+q+.084*Math.abs(x-50)))
 const facade=(x:number,y:number,z:number,s:number,i:number,j:number,h=132)=>seat(v,[x,y,z],
   shove(0,0,tower(t,i,on(x,16+r()*16),j,h),0,s))
 const skyline=repeat(28,i=>{
   const x=-236+i*17.9+5*r(),y=-199+63*(x/245)**2-89*r()
   return facade(x,y,-89,.325+.368*r(),i,i%3,452)
 })
 const groupA=facade(-185,-246,-61,.76,2,2,255)+facade(121,-296,-36,.857,0,3,251)
   +facade(219,-189,-67,.743,1,1,174)+facade(-98,-223,-41,1.18,0,1)
   +facade(-39,-247,32,1,3,0)+facade(-129,-284,30,.636,1,2,305)
 const skyline2=repeat(15,i=>{
    const x=-277+37*i+9*r()
    return facade(x,-215+96*(x/344)**2-29*r(),65,.68+r()*.358,i+1,i%4,155)
 })
 const bridge=(side:number)=>{
    const a=repeat(6,i=>{
       const x=-112+i*41
       return shove(x,0,path('M-20 64V-6H20V65L14 63V24Q0 -1 -14 24V64Z','@bricks',ink,2.18)
         +stroke('M-16 42V23Q0 -4 16 23V46',gold,1.62)+pin(-19,8,3.67,true)
         +lamp(0,-4,6,9,on(x,32)))
    })+rect(-134,-9,252,6,gold,ink,1.32)
    return seat(v,[side*145,-171,82],shove(0,0,a,side*9.2,.914))
 }
 const centre=seat(v,[12,-292,65],observatory(t,on(3,57),beacon),'sun-tower')
 const row=facade(-250,-158,80,.674,2,3)+facade(-162,-186,100,1.067,0,0)
  +facade(-68,-240,99,.69,2,3,184)+facade(95,-231,86,.841,1,1)
  +facade(183,-211,77,.765,2,3)+facade(236,-155,61,.69,0,0)
 const service=repeat(2,i=>{
   const d=i===1?1:-1
   const [a,b]=v.pt([12,-419,65]),[c,f]=v.pt([d*214,-223,86])
   const e=(a+c)*.5,g=(b+f)*.5+96

   return stroke('M'+xy([a,b])+'Q'+xy([e,g])+' '+xy([c,f]),gold,1.3)
      +repeat(13,j=>{
       const k=(j+1)/14,x=(1-k)**2*a+2*k*(1-k)*e+k*k*c,y=(1-k)**2*b+2*k*(1-k)*g+k*k*f
       const o=on(x,51+k*27)
       return round(x,y,2.1,o>.556?pearl:sun)+round(x,y,13,'@bloom',undefined,0,o)+star(x,y,5.6,milk,o*.886)
      })
 })
 return group('sleeping-city',skyline+groupA+skyline2+centre+bridge(-1)+bridge(1)+row+service)
}
