import type {Study} from './view'
import {type Side} from '../pose'
import {add,rotate,clamp,lerp} from '../space'
import {type P,plus,diff,shift,dp,between,group} from './pen'
import {blockLimb} from './shape'

function boot(v:Study,k:Side){
  const {s,j,c,pen,pt,J,along,ama,zoom:z}=v
  const {dot,brush,contour}=pen
  const {ink,detail}=c
  const style=s[`${k}Leg`]
  const ankle=j[k+'Ankle']!
  const foot=(x:number,y:number,z:number)=>pt(add(ankle,rotate([x*v.mirror,y,z],style.foot),s.footSize))
  const shin=along(J(k,'Knee'),J(k,'Ankle'))
  const t=ama?.747:.614
  const r=(ama?.229:.197)*z
  const R=(a:number,h:number)=>shin.at(a,r*h)
  const tip=foot(0,-.235,.926)
  const heel=foot(0,-.244,-.229)
  // A heel block and a stiff toe cap keep the boot clear of the foot.
  const floor=along(heel,tip)
  const Q=(u:number,h:number)=>floor.at(u,h*z)
  const breadth=clamp(floor.length/(1.08*z),.297,1)
  const toeRoom=lerp(.155,.044,breadth)*z
  const ox=(u:number,h:number,drift:number=0)=>shift(Q(u,h),drift*toeRoom,0)
  const near=k===v.side
  const w=near?2.33:1.932
  const edge=(p:P[],color:string,weight=w)=>contour(p,color,ink,weight,.643)
  const toeFront=ox(1,.073,.87)
  const under=[ox(-.043,.059,-1),ox(.146,.08,-.53),ox(.281,.072,-.43),
    ox(.398,.003,-.227),ox(.579,.077),ox(.821,.088,.381),toeFront]
  let a=edge([...under,ox(1.04,-.027,.952),ox(.813,-.099,.587),ox(.283,-.156,-.236),ox(-.053,-.123,-1)],c.sole,1.881)
  // The broad cuff has a ledge. A material fold can only turn on
  // the compressed side of the ankle.
  const upper=[R(t-.062,.975),R(t-.02,1.089),R(t+.067,1.128),R(.885,.842),
     R(.937,.97),R(.965,.895),R(1.012,1.07),ox(-.074,-.102,-.97),
     ox(.04,-.027,-.822),ox(.355,-.027,-.153),ox(.579,-.011,.19),
     ox(.884,-.001,.654),ox(1.026,-.022,.925),ox(.99,-.119,.816),
     ox(.91,-.184,.447),ox(.73,-.209,.205),ox(.622,-.214,.166),R(1.024,-.807),
     R(.98,-.974),R(.951,-.836),R(.866,-.868),R(t+.064,-1.081),R(t-.042,-1.027)]
  a+=edge(upper,c.boot)
  const rim=[R(t-.061,1.216),R(t-.044,.27),R(t-.081,-1.188),
    R(t+.029,-1.246),R(t+.066,-.46),R(t+.059,1.13)]
  a+=edge(rim,ama?c.boot:c.sole,w*.785)
  if(detail){
    a+=brush([R(t+.021,1.151),R(t+.018,.08),R(t+.002,-1.197)],1.223,ink)
    a+=brush([R(t+.092,.809),R(.897,.559),R(.954,.624),R(.997,.496)],1.19,ink)
    a+=brush([R(.92,-.775),R(.95,-.324),R(.958,.215)],1.27,ink)
    a+=brush([R(.972,-.704),R(.992,-.287),R(1.038,-.458)],.825,ink)
    const tipCap=[ox(.665,-.223,.172),ox(.619,-.156,.12),ox(.642,-.067,.217),ox(.734,-.005,.311)]
    a+=brush(tipCap,1.472,ink)
    a+=brush(under.slice(2),1.477,ink)
    a+=edge([R(.813,.978),R(.845,-.232),R(.828,-.955),R(.89,-.91),R(.901,-.133),R(.87,.862)],c.sole,1.172)
    a+=dot(R(.863,.122),5.944,c.gold,5.944,0,1.292,ink)+dot(R(.863,.122),2.31,c.boot,2.31,0,.825,ink)
    for(const f of [.425,.497,.569])a+=brush([ox(f,-.215),ox(f-.02,-.182),ox(f-.039,-.133)],1.482,ink)
  }
  return group('boot-'+k,a)
}

export function leg(v:Study,k:Side){
  const {s,pen,c,ama,side,J,along,seat,zoom:z,pose,shape}=v
  const {brush,contour}=pen
  const {ink,detail}=c
  const A=J(k,'Hip'),B=J(k,'Knee'),C=J(k,'Ankle'),u=along(A,B),l=along(B,C)
  const near=side===k,facing=near?1:-1
  const bootAt=ama?.747:.613
  const knee=z*(ama?.254:.183),ankle=z*(ama?.155:.104)
  const load=near?2.269:1.847
  const hip=(ama?.417:.335)*z
  // The shin is the harder side. The calf bows behind it.
  const front=dp(l.across,diff(J(k,'Foot'),C))>0?1:-1
  const curve=blockLimb(B,C,knee*.897,ankle,'shin',front===1?-1:1,shape,l.length/(s.heads*24))
  const U=(t:number,d:number)=>u.at(t,hip*d)
  const L=(t:number,d:number)=>l.at(t,knee*d)
  const edge=(sign:-1|1)=>{
    const out: P[]=[]
    const swell=ama?.31:.101
    const scale=(q:P,a=0)=>plus(q,l.across,sign*knee*(swell+a))
    for(const t of [.075,.145,.25,.375,bootAt-.142,bootAt-.082])out.push(scale(curve.edge(sign,t)))
    out.push(scale(curve.edge(sign,bootAt-.039),.119),scale(curve.edge(sign,bootAt+.021),-.056),
      L(bootAt+.078,sign*.883))
    if(ama){
      out[2]=scale(curve.edge(sign,.239),.039)
      out.splice(4,1,scale(curve.edge(sign,.539),.093),scale(curve.edge(sign,.594),.167))
    }
    return out
  }
  const skirt=seat?1.1:1
  const inner=[U(-.033,-.785),U(.144,-.954),U(.397,-.951),U(.691,-.745),U(.848,-.612),
    U(.93,-.565),between(U(.999,-.56),L(.027,-.907),.54)]
  const outer=[U(-.083,.831*skirt),U(.154,1.044*skirt),U(.448,.983),U(.611,.852),
    U(.774,.629),U(.87,.508),between(U(.944,.512),L(-.024,.954),.62)]
  const softer=edge(1),harder=edge(-1)
  if(seat){
    // Convex knee, compact inside when the thigh becomes horizontal.
    inner.splice(-2,2,U(.952,-.563),U(1.082,-.401),L(-.022,-1.066))
    outer.splice(-2,2,U(.707,.671),U(.768,.541),L(.161,1.18))
    softer.splice(0,2)
  }
  const border=[...outer,...softer,...harder.reverse(),...inner.reverse()]
  let art=contour(border,ama?c.boot:c.dark,ink,load,.803)
  if(detail){
    const angle=pose.limbs[k].leg.bend
    art+=brush([U(.267,.764*facing),U(.59,.576*facing),U(.792,.289*facing)],1.114,ink)
    if(angle>16){
      art+=brush([U(.836,.536),U(.866,.233),U(.903,.076)],1.365,ink)
      art+=brush([U(.912,.328),U(.935,.129),U(.921,-.188)],1.071,ink)
    }
    art+=brush([L(.11,-.842),L(.052,-.523),L(.051,-.122)],1.474,ink)
    art+=brush([L(bootAt-.102,1.012),L(bootAt-.064,.364),L(bootAt-.032,.103)],1.202,ink)
    art+=brush([L(.23,-.922),L(.421,-.766),L(bootAt-.085,-.51)],.968,ink)
  }
  return group('leg-'+k,art+boot(v,k))
}
