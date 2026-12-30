import type {Study} from './view'
import type {Side} from '../pose'
import {handFrame} from '../volume-read'
import {handSkeleton} from '../extremities'
import {type P,unit,plus,diff,gap,shift,dp,perp,between,group,span,sweep} from './pen'
import {clamp,range} from '../space'
import {segmentLengths} from './segments'
import {blockLimb} from './shape'
import {drapeAtBend} from './cloth'

function hand(v:Study,k:Side){
  const {s,pose,pt,depth,pen,c,ama,zoom:z,bench,side}=v
  const {brush,dot,fill,contour}=pen
  const {point,arm}=handFrame(s,pose,k)
  const palm=handSkeleton({...arm.hand,side:k,color:arm.hand.color??s.color})
  const {ink,detail}=c
  const pressure=bench&&k===side
  const scale=z*s.handSize,color=ama?c.skin:c.boot
  const to=(x:number,y:number,Z=0)=>pt(point([x,y,Z]))
  const wrist=to(0,0),center=to(0,.32)
  const digits=[...palm.fingers,{id:'thumb',joints:[palm.thumb.root,...palm.thumb.joints],r:.066}]
    .sort((a,b)=>depth(point(b.joints[1]!))-depth(point(a.joints[1]!)))
  const drawFinger=(digit:typeof digits[number])=>{
    const {r}=digit
    const j=digit.joints.map(q=>pt(point(q)))
    const [m,p,d,t]=j as [P,P,P,P]
    const axis=unit(diff(t,m))
    const normal=perp(axis)
    const radius=r*scale
    const knuckle=plus(m,axis,-.86*radius)
    const mid=between(p,d,.58)
    const half=(sign:number)=>{
      const edge=(q:P,w:number)=>plus(q,normal,w*radius*sign)
      return [edge(knuckle,.46),edge(m,.878),edge(p,.928),edge(mid,.839),edge(d,.757),edge(t,.624)]
    }
    const h=[...half(-1),plus(t,axis,.635*radius),...half(1).reverse()]
    let finger=contour(h,color,ink,pressure?1.203:1.067,.842)
    if(detail&&gap(t,m)>radius*2.29){
      finger+=brush([plus(d,normal,-radius*.616),plus(d,axis,-radius*.233),plus(d,normal,radius*.426)],.81,ink)
      if(!ama)finger+=brush([plus(p,normal,-radius*.926),plus(p,axis,radius*.266),plus(p,normal,radius*.669)],.858,ink)
    }
    return finger
  }
  const top=digitTop()
  function digitTop(){
    const sticks=palm.fingers.map(f=>pt(point(f.joints[0]!)))
    // The thickness of the side plane matters when the palm turns flat.
    const at=(p:P,h:number)=>shift(p,0,h)
    if(pressure){
      const a=sticks[0]!,b=sticks[3]!
      return [shift(wrist,-9,-6),shift(wrist,3,-6),shift(between(wrist,a),3,-7),at(a,-4.4),
        at(a,1.3),at(b,3.18),shift(wrist,1,6),shift(wrist,-9,5)]
    }
    const axis=unit(diff(center,wrist)),normal=perp(axis)
    const proj=(q:P)=>dp(diff(q,center),normal)
    const list=sticks.sort((a,b)=>proj(a)-proj(b))
    const base=plus(wrist,axis,-8.44)
    const half=(d:number)=>plus(wrist,normal,d*scale*.121)
    const a=list[0]!,b=list[3]!
    return [plus(base,normal,-scale*.084),half(-1),plus(between(half(-1),a,.626),normal,-4.14),
      plus(a,normal,-3.6),...list.slice(1,3).map(q=>plus(q,axis,-1.1)),plus(b,normal,3.6),
      plus(between(half(1),b,.56),normal,4.134),half(1),plus(base,normal,scale*.084)]
  }
  const thumb=digits.find(f=>f.id==='thumb')!
  const front=depth(point(thumb.joints[1]!))<depth(point([0,.326,0]))
  let out=digits.filter(d=>d.id!=='thumb'||!front).map(drawFinger).join('')
  out+=fill(sweep(top,true,.824),color)
  out+=brush(top.slice(0,4),1.679,ink,[.43,1,1,.716])
  out+=brush(top.slice(pressure?5:6),1.916,ink,[.774,1,.901,.294])
  if(front)out+=drawFinger(thumb)
  if(detail){
    if(pressure)out+=brush([shift(wrist,3,-2),shift(center,3,-3.55),shift(top[3]!,1,3.6)],1.028,ink)
    else {
      const a=unit(diff(center,wrist)),b=perp(a)
      out+=brush([plus(wrist,b,-4),plus(center,b,-3.4),plus(center,a,4)],1.008,ink)
      if(!ama)out+=dot(plus(between(wrist,center),b,2.37),2.97,c.gold,2.97,0,.963,ink)
    }
  }
  return group('hand-'+k,out)
}

export function arm(v:Study,k:Side){
  const {ama,J,s,c,pen,zoom:z,shape,pose,side,along}=v
  const {ink,detail}=c
  const {brush,dot,contour,fill}=pen
  const near=side===k

  const a=J(k,'Shoulder'),b=J(k,'Elbow'),t=J(k,'Wrist')
  const u=along(a,b),l=along(b,t)
  const inside=dp(u.across,l.axis)>=0?1:-1
  const outside=inside===1?-1:1
  const thickness=(near?2.189:1.764)
  const R=(ama?.31:.225)*z,H=(ama?.191:.145)*z,W=(ama?.122:.096)*z
  const proportion=clamp(l.length/(z*segmentLengths(s).forearm))
  const fore=blockLimb(b,t,H,W,'forearm',outside,shape,proportion)
  const U=(n:number,h:number)=>u.at(n,h*R)
  const L=(n:number,h:number)=>l.at(n,h*H)
  const angle=pose.limbs[k].arm.bend
  const {flex,folds}=drapeAtBend(angle,v.material,u.length,H)
  const color=ama?c.shirt:c.coat
  const P=(marks:P[],color:string,w=thickness,tension=.812)=>contour(marks,color,ink,w,tension)
  const tube=(sign:-1|1)=>{
    const out=[U(.027,sign*.983),U(.258,sign*(sign===outside?.991:.882)),U(.57,sign*.767)]
    if(sign===outside){
      out.push(U(.802,sign*.694),U(.944,sign*.683))
      const outward=unit(plus(u.across,l.across))
      out.push(plus(b,outward,sign*H*1.094),L(.083,sign*1.054))
    }else{
      for(const fold of folds.slice().reverse()){
        const start=1.007-(H*.724*flex+fold.before)/Math.max(1,u.length)
        if(start>.636&&start+.08<1-H*.96/u.length)out.push(U(start,sign*.634),U(start+fold.depth*.57/u.length,sign*.703))
      }
      const offset=H*clamp(.55+flex,0,1.282)
      out.push(u.at(1-offset/u.length,H*sign*.781),l.at(clamp(offset/l.length,0,.38),H*sign*.823))
    }
    out.push(plus(fore.edge(sign,.279),l.across,sign*(ama?5.483:2.921)))
    return out
  }
  const extra=ama?.63:1
  const cap=[U(-.096*extra,-.811),U(-.161*extra,-.402),U(-.166*extra,-.103),U(-.136*extra,.511),U(-.071*extra,.813)]
  const sleeve=[...cap,...tube(1),...tube(-1).reverse()]
  let cloth=P(sleeve,color)
  if(detail){
    cloth+=brush([U(.161,.828),U(.283,.7),U(.452,.455),U(.71,.291)],1.165,ink)
    cloth+=brush([U(.332,-.797),U(.464,-.701),U(.546,-.253)],1.571,ink)
    const n=inside
    for(const [i,f] of folds.entries()){
      const start=.974-(H*.734*flex+f.before)/Math.max(1,u.length)
      cloth+=brush([u.at(start,H*n*.915),u.at(start+f.depth/u.length,H*n*.372),
        u.at(start-.04,n*(H*.894-f.reach))],i===0?1.593:1.139,ink,[.11,1,.096])
    }
    cloth+=brush([U(.46,outside*.843),U(.78,outside*.578),U(.88,outside*.473)],1.035,ink)
  }
  const capEnd=(n:number,h:number)=>L(n,h*1.182)
  const start=ama?.211:.294
  const lowerEdge=(k:-1|1)=>[capEnd(start-.087,k*.788),
    ...[start,.413,.553,.711,.861,1].map(f=>fore.edge(k,f))]
  const cuff=P([...lowerEdge(1),l.at(1.045,0),...lowerEdge(-1).reverse()],
    ama?c.skin:c.boot,thickness*.958)
  let forearm=cuff
  const strap=(at:number,h:number,r:number,color:string)=>{
    const offset=dp(l.axis,[0,1])*.04+.046
    const arc=(n:number,d=0)=>span(7,x=>{
      const f=x*2-1
      return l.at(n+offset*(1-f*f),r*f*(1+d))
    })
    let path=P([...arc(at-h*.5),...arc(at+h*.5,.034).reverse()],color,thickness*.758,.47)
    if(detail&&h>.096)path+=brush(arc(at-h*.12),1.164,ink)
    return path
  }
  forearm+=strap(start-.061,ama?.189:.144,H*(ama?1.432:1.28),ama?c.shirt:c.sole)
  if(detail){
    forearm+=brush([L(.393,-.637),L(.548,-.536),L(.822,-.492)],.98,ink)
    if(!ama){
      forearm+=strap(.819,.104,W*1.389,c.sole)
      const p=L(.846,.119)
      forearm+=dot(p,4.79,c.gold,5.353,0,1.285,ink)+dot(p,2.06,ink)
    }
  }
  if(!ama&&near){
    // Shoulder badge sits on the cap. It turns with the upper arm.
    const center=U(.091,.11)
    const r=R*(near?.879:.709)
    cloth+=dot(center,r,c.edge,r*1.05,0,1.922,ink)
    if(detail){
      cloth+=dot(center,r*.814,c.gold,r*.824,0,1.183,ink)+dot(center,r*.629,c.dark,r*.629,0,1.213,ink)
      const star=range(8,i=>shift(center,Math.sin(i*Math.PI/4)*r*(i%2?.198:.547),Math.cos(i*Math.PI/4)*r*(i%2?.173:.508)))
      cloth+=fill(star,c.gold,1.287,ink)+dot(center,2.796,c.aqua,2.796,0,1,ink)
    }
  }

  return {high:group('sleeve-'+k,cloth),low:group('lower-'+k,hand(v,k)+forearm)}
}
