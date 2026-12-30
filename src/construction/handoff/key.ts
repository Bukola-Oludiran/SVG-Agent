/** Pip's three-loop bow, blue enamel and two-cut bit. All ornament and
 * contact surfaces live in the same rigid key frame. X runs down the stem. */
import {type V,type P,range,add,tau,Z} from '../space'
import {Pigment as D,type Surface,type Drawing,loop,pipe} from './geometry'
import {articulate,type Character} from './hand'
import {spindle,bow,onShaft,gap,receiving} from './grip'
type Station=[number,number,D?]
export const keyTip=.658
// Put a column at each measured pad angle. An ordinary polygon would
// leave a gap between a round analytical handle and the visible metal.
const sectionsByHand=new Map<Character,number[]>()
function sections(actor:Character){
  const found=sectionsByHand.get(actor)
  if(found)return found
  const hand=articulate(actor,onShaft(actor))
  const extra=receiving.map(part=>{
    const [,y,z]=gap(hand,part).point
    return (Math.atan2(z,y)+tau)%tau
  })
  const angles=range(84,i=>tau*i/84).concat(extra).sort((a,b)=>a-b)
  sectionsByHand.set(actor,angles)
  return angles
}
export function clockKey(shaft:Character='ama'):Drawing{
  const surfaces:Surface[]=[]
  const spin=(name:string,stations:Station[],at:V,axial=false,cycle=false,n=48)=>{
    const rows=stations.map(([r,h])=>name==='barrel'
      ?sections(shaft).map(t=>add(at,[h,r*Math.cos(t),r*Math.sin(t)]))
      :loop(r,h,n).map(([x,y,z])=>add(at,axial?[z,x,y]:[x,y,z])))
    surfaces.push({owner:'key',name,material:D.Gold,rows,bands:stations.map(q=>q[2]??D.Gold),cycle})
  }
  const detail=(name:string,pts:V[],color:D,d:number,close=false)=>{
    surfaces.push({owner:'key',name,material:color,rows:pipe(pts,d,Z,9,close),cycle:close})
  }
  const ring=(x:number,y:number,r:number,w:number,z:number,label:string)=>{
    const a=r-w,b=r+w,e=.008
    spin(label,[[a,-z+e,D.Patina],[a+e,-z],[b-e,-z],[b,-z+e],[b,z-e,D.GoldLight],[b-e,z],[a+e,z,D.GoldLight],[a,z-e,D.Patina]],[x,y,0],false,true,80)
  }
  ring(bow.center,0,bow.radius,.032,bow.thickness,'bow')
  for(const d of [-1,1]){
    ring(-.287,d*.126,.087,.022,.023,d<0?'lower-loop':'upper-loop')
    const step=(t:number)=>Math.PI*(d<0?-.7:.7)+t
    const arc=(r:number,t:number):V=>[bow.center+r*Math.cos(step(t)),r*Math.sin(step(t)),.0303]
    detail('bow-line-'+d,range(18,j=>arc(.15,(j/17-.5)*.75)),D.Patina,.0034)
    detail('bow-rim-'+d,range(14,j=>arc(.157,(j/13-.5)*.69)),D.GoldLight,.0023)
    for(const t of [-.438,.438])spin('stud'+d+t,[[.006,0],[.007,.003,D.GoldLight],[.004,.008],[.002,.008]],arc(.152,t),false,false,12)
  }
  const r=spindle.radius
  spin('barrel',[[r,-.296],[r,keyTip-.006,D.GoldLight],[r-.006,keyTip,D.Patina],[.02,keyTip,D.Patina],[.02,keyTip-.041]], [0,0,0],true,false,72)
  spin('ferrule',[[.038,-.302],[.044,-.232,D.Patina],[.045,-.214,D.GoldLight],[.049,-.202],[.055,-.188,D.Patina],
    [.055,-.162,D.GoldLight],[.067,-.153],[.067,-.13,D.GoldLight],[.054,-.123],[.052,-.114],[.06,-.11],
    [.06,-.1,D.Patina],[.042,-.094]], [0,0,0],true)
  for(const d of [-1,1]){
    const origin:V=[-.285,0,.009*d]
    spin('clock-'+d,[[.059,0],[.089,.024*d],[.099,.032*d,D.Patina],[.098,.048*d],[.089,.061*d,D.GoldLight],
      [.079,.061*d,D.Dark],[.078,.055*d],[.071,.054*d,D.Gem],[.057,.061*d,D.Gem],[.02,.066*d,D.Gem],[.001,.066*d]],origin)
    for(let i=0;i<12;i++){
      const a=tau*i/12
      const p=(q:number):V=>add(origin,[Math.cos(a)*q,Math.sin(a)*q,.068*d])
      detail('dial-'+d+'-'+i,[p(.067),p(i%3?.058:.046)],i%3?D.GoldLight:D.Milk,i%3?.00202:.0033)
    }
    detail('needle-long-'+d,[[-.299,-.006,.081*d],[-.236,.023,.081*d]],D.Milk,.0042)
    detail('needle-short-'+d,[[-.285,0,.081*d],[-.313,.028,.081*d]],D.GoldLight,.0059)
    spin('rivet'+d,[[.011,.066*d,D.Gold],[.009,.080*d,D.Milk],[.002,.081*d]],origin,false,false,20)
  }
  // Raised double tooth on the free end. Symmetric bevels reveal its
  // thickness in the reverse view. The underside is a clear bearing.
  function block(x:number,y:number,w:number,h:number,name:string){
    const section=(r:number,z:number)=>{
      const a=w*.5-r,b=h*.5-r,c=.004
      const pts:P[]=[[-a,-b+c],[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c]]
      return pts.map(([u,v]):V=>[x+u,y+v,z])
    }
    const rows=[section(.006,-.031),section(0,-.024),section(0,.024),section(.006,.031)]
    surfaces.push({owner:'key',name,rows,material:D.Gold,bands:[D.Patina,D.Gold,D.GoldLight,D.Gold]})
  }
  block(.490,.076,.072,.111,'small-bit')
  block(.613,.093,.082,.152,'large-bit')
  block(.557,.047,.061,.031,'bridge')
  detail('bit-cut',[[.59,.124,.032],[.609,.124,.032],[.609,.17,.032]],D.Patina,.004)
  detail('bit-cut-2',[[.47,.098,.032],[.49,.098,.032],[.49,.13,.032]],D.Patina,.004)
  return {surfaces,lines:[]}
}

/** Exposed centres of the two trailing studs. Derive the target from
 * the metal, including its raised cap, before fitting the skin. */
export function trailingStuds(key=clockKey()){
  const centers=key.surfaces.filter(s=>s.name.startsWith('stud')).map(s=>{
    const rim=s.rows.at(-1)!
    const center=rim.reduce((p,v)=>add(p,v,1/rim.length),[0,0,0] as V)
    return {name:s.name,center}
  })
  function on(side:number){
    const stud=centers.find(k=>k.center[0]<bow.center-.1&&k.center[1]*side>0)
    if(!stud)throw Error('Missing stud on the bow')
    return stud
  }
  return {index:on(1),middle:on(-1),thumb:{name:'bow',center:[bow.center-bow.radius,0,-bow.thickness] as V}}
}
