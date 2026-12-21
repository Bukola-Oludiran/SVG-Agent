/** Build the bridge, its end plane, the lower septum and paired wings.
 * All marks use these volumes. Neither nostril is pasted onto the cheek. */
import {type V,add,clamp,sample,dot,X,O,tau,lerp} from './space'
import type {Part} from './board'
import type {FaceStyle} from './head'
import type {designSurface} from './profile-form'
import {profile} from './sections'
import {palette} from './media'
type Form=ReturnType<typeof designSurface>
const ease=(t:number)=>clamp(t)**2*(3-2*clamp(t))
export function noseModel(f:Form,s:FaceStyle){
  const tip=f.tip, scale=s.planes!.noseWidth
  const width=profile([[-.247,.037],[-.22,.061],[-.195,.078],[tip,.069],[tip+.045,.062],
   [-.055,.067],[.004,.071],[.081,.092]])
  // Use the center profile exactly. A soft break in the cross-section
  // separates the light-catching middle plane from the two side walls.
  const bridge=(y:number,t:number):V=>{
    const b=Math.abs(t)
    const x=width(y)*scale*t
    const peak=f.outline(y)
    const round=ease((-.076-y)/.069)
    const edge=1-Math.pow(b,lerp(1.68,1.93,round))
    const spread=lerp(edge**1.35,edge**2.1,round)
    const support=f.bed(x,y)
    const embed=.011*Math.max(ease((b-.80)/.20),ease((y-.064)/.017),ease((-.224-y)/.023))
    return [x,y,support+(peak-f.bed(0,y))*spread-embed]
  }
  const alar=(sign:number)=>{
    const width=.037*scale,height=.020+.005*s.nose,length=.031+.011*s.nose
    const c:V=[sign*.046*scale,-.196+(tip+.165)*.21,.333+.009*s.nose]
    const place=(a:number,b:number,d:number,lift=0):V=>{
       const [x,y,z]=add(c,[sign*width*a,height*b+.004*a,d*length-.013*a])
       return [x,y,Math.min(z,f.outline(y)-.92*x*x)+lift]
    }
    const at=(t:number,k:number)=>{
       const angle=(k-.5)*Math.PI
       return place(Math.cos(angle)*Math.sin(t*tau),Math.sin(angle),Math.cos(angle)*Math.cos(t*tau))
    }
    const front=(a:number,b:number,lift=.001):V=>place(a,b,Math.sqrt(Math.max(0,1-a*a-b*b)),lift)
    return {at,front,c}
  }
  return {bridge,alar,tip}
}
export function drawNose(p:Part,f:Form,s:FaceStyle,small:boolean){
  const {bridge,alar,tip}=noseModel(f,s)
  const n=small?24:40
  const levels=[...sample(small?29:45,t=>lerp(-.247,.081,t)),tip,tip+.01,tip-.007,-.22,-.202,-.215]
   .sort((a,b)=>a-b).filter((x,i,l)=>!i||x-l[i-1]!>1e-5)
  const nose=levels.map(y=>sample(n,t=>bridge(y,2*t-1)))
  const guides=p.board.options.scaffold==='feature-map'
  p.skin('nose-bridge',nose,{wrap:false,cap:false,color:s.color,weight:1.035,insideWeight:.68,underlying:'cranium'})
  if(guides){
    for(const j of [-.06,-.123,tip,-.204,-.22]){
      p.guide('rough-cap',sample(36,t=>bridge(j,2*t-1)),'forms','bone',1.18)
    }
    for(const t of [-.86,-.38,0,.38,.86])
      p.guide('rough-map',levels.filter(y=>y>=-.221).map(y=>bridge(y,t)),'forms',t?'under':'accent',t?1.15:1.54)
  }
  const near=dot(p.cam.toEye(p.world(O)),p.vector(X))>0?1:-1
  const ink=palette(p.board.options).ink
  for(const sign of [-1,1]){
    const id=sign>0?'left':'right',w=alar(sign)
    const size=small?20:32
    p.skin(id+'-ala',sample(small?10:18,k=>Array.from({length:size},(_,i)=>w.at(i*sign/size,k))),
        {cap:false,pen:false,color:s.color})
    p.pin(id+'-nose-wing',w.front(.999,0))
    p.pin(id+'-nostril',w.front(.046,-.52))
    if(guides){
       for(const k of [.26,.5,.74])p.guide('rough-map',sample(32,t=>w.at(t,k)),'forms','bone',1.17)
       for(const t of [0,.18,.25])p.guide('rough-cap',sample(19,k=>w.at(t,k)),'forms','under',1)
    }
    const notch=sample(24,t=>{
       const u=lerp(-.70,.546,t)
       const v=-.696+.285*Math.sin(t*Math.PI)-.067*t
       const d=.129*Math.pow(Math.sin(t*Math.PI),.76)*(1.22-t*.5)
       return [w.front(u,v+d,.00093),w.front(u,v-d,.00093)]
    })
    p.skin(id+'-nostril',notch,{wrap:false,cap:false,color:'#51252b',inkFill:ink,pen:false})
    if(!small&&p.board.options.spot?.features!=='simple')
      p.line(id+'-wing',sample(14,t=>w.front(.90-.18*(t-.45)**2,-.398+.78*t,.0006)),{
        load:[0,.99,.83,0],weight:.93,lift:.0014})
  }
  const z=bridge(tip,0)
  p.measure('nasal-form',{crest:p.world(bridge(-.084,0)),tip:p.world(z),
    base:p.world(bridge(-.22,0)),wings:[p.world(alar(-1).c),p.world(alar(1).c)]})
  // Two short turns are enough to indicate the tip and the underside.
  p.line('tip-plane',sample(24,t=>bridge(tip+.043-.045*t,-near*(.25+.21*Math.sin(Math.PI*t*.64)))),
    {load:[0,.78,1.05,0],weight:1.06,lift:.0013})
  p.line('septum',sample(20,t=>bridge(-.21+.005*Math.cos(t*Math.PI),near*(.51*t-.16))),
    {load:[.05,.89,1.4,.47,.04],weight:1.02,lift:.0014})
}
