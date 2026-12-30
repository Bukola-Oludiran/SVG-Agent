import {torsoModel} from '../torso'
import type {Study} from './view'
import {type P,span,shift,diff,unit,perp,dp,between,group} from './pen'
import {collarPoint} from './neck'
import {clamp,lerp,range} from '../space'

/** Dress the visible envelopes of the projected trunk. Find the turning
 * meridians again at each section. A belt follows the near half of the
 * body even when the hips and shoulders face different directions. */
export function coat(v:Study){
  const {pt,pose,joint,mirror,c,pen,J,side,far,body,zoom:z,ama,seat}=v
  const {ink,detail}=c,{contour,dot,brush,draw}=pen
  const model=torsoModel(pose)
  const normal=perp(unit(diff(body(.835),body(.115))))
  const point=(t:number,u:number,r=1.142)=>pt(model.at(t,u*mirror,r))
  const level=(t:number,extra=0)=>{
    const r=(ama?1.2:1.143)+extra+(ama?.11*Math.max(0,1-2*Math.abs(t-.38)):0)
    const step=(u:number)=>point(t,u,r)
    const ends=range(52,i=>i/52-.5).map(u=>({u,x:dp(step(u),normal)})).sort((a,b)=>a.x-b.x)
    const a=ends[0]!.u,b=ends.at(-1)!.u
    let to=b
    while(to<a)to++
    const at=(u:number)=>step(lerp(a,to,u))
    return {at,near:at(0),far:at(1),band:()=>span(13,at),u:a,to}
  }
  const near=J(side,'Shoulder'),back=J(far,'Shoulder')
  const waist=level(.188)
  const base=level(-.137,.087)
  const levels=[-.096,.028,.17,.255,.36,.49,.61,.715,.786,.837,.918,.959].map(t=>level(t))
  const left=levels.map(x=>x.near)
  const right=levels.map(x=>x.far)
  const openNeck=joint('c7')
  const sides=[...left,between(near,openNeck,.4),openNeck,between(openNeck,back,.596),back,...right.reverse(),...base.band().reverse().map((p,i)=>shift(p,0,Math.sin(i/13*Math.PI)*5-5.5*clamp(i-10)))]
  const outline=(points:P[],color:string,w=2.14)=>contour(points,color,ink,w,.708)
  let a=outline(sides,ama?c.shirt:c.coat)
  // Waist band and yoke. A long seam acts as a surface line.
  if(detail){
    const rib=level(.59)
    const ax=level(.878)
    a+=brush([ax.at(.183),rib.at(.16),waist.at(.19),base.at(.241)],1.451,ink)
    a+=brush([level(.697).at(.088),rib.at(.069),level(.446).at(.09)],.661,ink)
    const pulled=pose.joints[side+'CostalArch']!
    const low=pt(pulled)
    a+=brush([level(.54).at(.37),level(.475).at(.307),low],1.635,ink)
    a+=brush([level(.362).at(.08),level(.296).at(.274),level(.234).at(.388)],1.505,ink)
    a+=brush([level(.326).at(.144),level(.281).at(.245),level(.254).at(.437)],.855,ink)
    if(!ama){
      for(const i of [0,1]){
        a+=brush(span(18,t=>point(.996-t*1.049,-.027-i*.019,1.16)),i===0?2.119:1.02,ink,undefined,false)
      }
      for(let i=0;i<4;i++)a+=dot(point(.819-.146*i,-.0575),2.701,c.gold,2.876,0,1.074,ink)
      const A=level(.252,.05),D=level(.149,.05)
      a+=outline([...A.band(),...D.band().reverse()],c.boot,1.767)
      a+=brush(level(.193,.046).band(),1.059,ink)
      const belt=point(.191,-.083,1.263)
      a+=dot(belt,10.73,c.gold,12.2,-9,1.78,ink)+dot(belt,6.11,c.dark,7.55,-9,1.14,ink)
      a+=draw([shift(belt,-3.65,-1.7),shift(belt,2.53,.335),shift(belt,-2,3.9)],1.142,c.gold)
    }
  }
  if(v.profile==='neutral'||!pose.cervical){
    const root=body(.941),head=pt(pose.head.point([0,-.117,-.074]))
    const N=v.along(root,head)
    const neck=(u:number,d:number)=>N.at(u,d*z*(ama?.231:.199))
    a+=outline([neck(.07,-1.218),neck(.49,-.91),neck(.969,-1.18),neck(1.07,.888),neck(.476,.963),neck(.106,1.235),
      neck(-.14,.245)],c.skin,1.912)
    if(detail)a+=brush([neck(.808,-.738),neck(.487,-.208),neck(.147,.929)],1.063,ink)
  }
  const collarRow=(height:number,depth:number)=>{
    const at=(u:number)=>pt(collarPoint(v,height,depth,u))
    const a=range(44,i=>i/44-.5).map(u=>({u,p:dp(at(u),normal)})).sort((x,y)=>x.p-y.p)
    const start=a[0]!.u
    let end=a.at(-1)!.u
    while(end<start)end++
    return span(13,t=>at(lerp(start,end,t)))
  }
  const high=collarRow(.233,.275),low=collarRow(-.017,.358)
  // The inside facing closes the opening visible above the forward rim
  // in high and inclined views. The projected neck covers the middle.
  const facing=v.profile!=='neutral'&&pose.cervical?
    outline(range(44,i=>pt(collarPoint(v,.233,.275,i/44))),c.boot,1.476):''
  const collar=facing+outline([...high,...low.reverse()],ama?c.shirt:c.edge,1.842)+
    (detail?brush(collarRow(.138,.282),3.52,c.flat?c.gold:ink):'')
  if(!ama)a+=collar
  if(ama){
    // Follow the turning meridians of the belly. The bib ends at a
    // narrow band. The skirt hangs freely until it meets the knees.
    const W=level(.125,.045),bottom=level(.034,.056)
    const T=level(.732,.054)
    const top=(t:number)=>shift(T.at(.343+.592*t),0,4.24*Math.sin(t*Math.PI))
    const K0=top(.01),K1=top(.979)
    const rail=(t:number)=>bottom.at(.149+.842*t)
    const hang=(k:typeof side)=>between(J(k,'Hip'),J(k,'Knee'),seat?.655:.437)
    const inside=hang(side),outside=hang(far)
    const H=(t:number,h=0)=>{
      const bend=Math.sin(t*Math.PI),knee=between(inside,outside,t)
      if(seat)return shift(knee,(t-.5)*41,-19+20*bend+h)
      const w=rail(t)
      return [lerp(w[0],knee[0],.16),lerp(knee[1],w[1]+.81*z,.439)+14*bend+h] as P
    }
    const patch=(u:number,d:number)=>between(rail(u),H(u),d)
    const hem=span(15,t=>H(t))
    a+=outline([...span(12,rail),patch(1,.511),...hem.reverse(),patch(0,.413)],c.dark,1.93)
    for(const toward of [true,false]){
      const A=between(toward?near:back,openNeck,toward?.345:.366)
      const B=top(toward?.046:.938)
      const strap=v.along(A,B)
      const w=toward?9.6:6.28
      const along=(sign:number)=>span(9,t=>strap.at(t*1.141-.033,sign*w+Math.sin(t*Math.PI)*3.73))
      a+=outline([...along(1),...along(-1).reverse()],c.dark,1.573)
      if(detail)a+=brush(along(.57),1.05,ink)
    }
    a+=collar
    const section=(t:number,u:number)=>level(t,.045).at(u)
    a+=outline([...span(10,top),section(.507,.922),section(.28,.968),W.at(.99),
      ...span(12,t=>rail(1-t)),W.at(.149),section(.26,.217),section(.457,.312)],c.dark,2.09)
    if(detail){
      for(const p of [K0,K1])a+=dot(shift(p,1,3.56),3.082,c.gold,3.233,0,1.03,ink)
      a+=brush(span(14,t=>H(t,-5.257)),1.09,ink)
      const cinch=level(.117,.038),tab=level(.062,.042)
      const band=(s:typeof tab)=>span(17,t=>s.at(.136+.856*t))
      a+=outline([...band(cinch),...band(tab).reverse()],c.boot,1.611)
      const buckle=between(cinch.at(.661),tab.at(.661))
      a+=dot(buckle,7.71,c.gold,6.368,-9,1.343,ink)+dot(buckle,3.65,c.boot,2.803)
      const chain=top(.514),watch=shift(chain,.762,10.545)
      const clock=(x:number,y:number)=>shift(watch,x,y)
      a+=brush([K0,clock(-7,-7),watch,clock(5,-8),K1],2.392,c.flat?c.gold:ink)
      a+=dot(clock(0,-15),3.18,c.gold,3.18,0,1.013,ink)
      a+=dot(watch,13.334,c.gold,13.58,0,1.81,ink)+dot(watch,9.915,c.shirt,10.27,0,1.34,ink)
      a+=draw([clock(-4,-4),watch,clock(4,-2)],1.68,ink)
      const trunk=between(W.at(.236),K0,.576)
      a+=brush([shift(K0,6,6),trunk,shift(W.at(.217),7,-5)],1.189,ink)
      if(!seat){
        // Pocket and winding keys move with the cloth rather than the
        // sternum. Their upper edge repeats the foreshortened band.
        const pocket=(x:number,y:number)=>patch(.287+.606*x,.326+y*.452)
        for(const [i,t] of [.127,.257,.461].entries()){
          const n=pocket(t,.04),q=shift(n,(i-1)*3.612,-11-i*2.5)
          a+=draw([q,n],4.538,ink)+draw([q,n],1.917,c.flat?c.gold:c.paper)
          if(i!==2)a+=dot(q,4.358,c.gold,4.01,0,1.419,ink)+dot(q,1.614,ink)
        }
        a+=outline([...span(10,t=>pocket(t,0)),pocket(1,.666),pocket(.89,.936),pocket(.52,1.024),
          pocket(.173,.964),pocket(.017,.719)],c.dark2,1.776)
        a+=brush(span(9,t=>pocket(t,.132)),1.176,ink)
      }
    }
  }
  return group('costume',a)
}
