/** Pad constraints are solved on the lofted skin, in the prop's frame.
 * Distances use the same unit as the skeleton (head heights). */
import {type V,add,sub,dot,clamp,dist,norm,lerp} from '../space'
import {handSize} from '../life/company'
import {padGap,type Pad} from '../grasp'
import {articulate,handPose,type WorkingHand,type HandSpec,type Character} from './hand'
import type {Surface} from './geometry'

export const spindle={center:[0,0,0] as V,radius:.042}
export const bow={center:-.425,radius:.152,thickness:.03}
const contact=(q:Surface)=>padGap(spindle,q.rows,!q.open)
export function planeContact(s:Surface,side:number):Pad{
  const pad=s.rows.flat().filter(p=>Math.hypot(p[0]-bow.center,p[1])<.180)
  const point=(pad.length?pad:s.rows.at(-1)!).reduce((a,b)=>a[2]*side<b[2]*side?a:b)
  return {point,clearance:point[2]*side-bow.thickness}
}
export type SurfaceName='palm'|'index'|'thumb'|'middle'|'ring'|'little'
export const holding:SurfaceName[]=['index','thumb']
export const receiving:SurfaceName[]=['palm','index','middle','ring','little','thumb']
export const seatedAt:Record<SurfaceName,number>={palm:0,index:.61,middle:.72,ring:.46,little:.34,thumb:1}
export function gap(h:WorkingHand,name:SurfaceName){
  const part=h.drawing.surfaces.find(s=>s.name===name)!
  return h.spec.side==='left'?contact(part):planeContact(part,name==='thumb'?-1:1)
}
function root(f:(x:number)=>number,a:number,b:number){
  let x=f(a),y=f(b)
  if(x*y>0)throw Error('Pad outside adjustment range '+[x,y])
  if(x<0)[a,b]=[b,a]
  for(let k=0;k<25;k++){
    const c=(a+b)*.5
    if(f(c)>0)a=c
    else b=c
  }
  return a
}
function seat(actor:Character,shaft=false){
  const s=handPose(shaft?'ama':actor)
  if(shaft&&actor!=='ama'){
    // Keep the barrel rigid. Resize the reach from the palm to the
    // shaft, then seat each phalanx against the same radius.
    const ratio=handSize(actor)/s.size
    s.size=handSize(actor)
    s.wrist=[.19+(.514-.19)*ratio,.01*ratio,-.41*ratio]
  }
  const read=(part:SurfaceName)=>gap(articulate(actor,s),part)
  if(!shaft&&actor==='oru'){
    s.wrist[2]-=read('index').clearance
    const x=s.thumb[1]
    s.thumb[1]=root(a=>{s.thumb[1]=a;return read('thumb').clearance},x-6,x+6)
  }else{
    // Set the palm heel first. Its skin, not the wrist pin, is the
    // receiving surface. Solve each flexion independently around it.
    // The alternate glove has a tangent edge almost parallel to
    // the shaft. Reserve roundoff when composing two actor frames.
    const q=read('palm'),p=norm([0,q.point[1],q.point[2]])
    s.wrist=add(s.wrist,p,-q.clearance+(shaft?5e-10:0))
    for(const [i,n] of (['index','middle','ring','little','thumb'] as const).entries()){
      const finger=i===4?s.thumb:s.fingers[i]!
      const x=finger[1]
      finger[1]=root(a=>{finger[1]=a;return read(n).clearance},x-(shaft?14:7),x+(shaft?14:6))
    }
  }
  return s
}
const grips=new Map<Character,HandSpec>()
export function held(actor:Character):HandSpec{
  if(actor==='sena')return onShaft(actor)
  if(!grips.has(actor))grips.set(actor,seat(actor))
  return structuredClone(grips.get(actor)!)
}

const gloves=new Map<Character,HandSpec>()
export function onShaft(actor:Character):HandSpec{
  if(actor==='ama')return held(actor)
  if(!gloves.has(actor))gloves.set(actor,seat(actor,true))
  return structuredClone(gloves.get(actor)!)
}

/** Flatten a patch at its measured tangent. Keep the support point,
 * every joint and the tangent plane fixed as pressure changes. Small
 * lateral spread gives a leather glove less yield than bare skin. */
export function press(h:WorkingHand,name:SurfaceName,load:number,seat?:Pad & {normal:V}){
  const {point:q,clearance}=seat??gap(h,name)
  if(load<0||load>1||!Number.isFinite(load))throw Error('Use a load in the interval 0 to 1')
  if(Math.abs(clearance)>.000012&&load>0)throw Error('Set contact before pressure on '+h.actor+' '+name)
  const n:V=seat?.normal??(h.spec.side==='left'?norm([0,q[1],q[2]]):[0,0,Math.sign(q[2])])
  const softness=(h.actor==='ama'?.0084:.0054)*load
  const s=h.drawing.surfaces.find(s=>s.name===name)!
  let flatten=0,patch=0
  for(const row of s.rows)for(let i=0;i<row.length;i++){
    const p=row[i]!,delta=sub(p,q),d=dot(n,delta)
    if(d< -1e-7||dist(p,q)>.048)continue
    const lateral=add(delta,n,-d)
    const spread=clamp(1-dot(lateral,lateral)/.002016)
    const change=Math.min(d,softness*spread*spread)
    if(load>0)row[i]=add(add(p,n,-change),lateral,.138*load*spread*spread*clamp(d/.002))
    flatten=Math.max(flatten,change)
    if(d-change<.000012)patch++
  }
  return {owner:h.actor,part:name,point:q,normal:n,load,flatten,patch}
}
export type Bearing=ReturnType<typeof press>
/** Progress of a gesture. 0 = unclasped, 1 = pad touching. Closure
 * travels from the palm across the fingers. The thumb comes last. */
export function receivingPose(closure:number,rest=0,actor:Character='ama'){
  const s=onShaft(actor)
  const f=clamp(closure)
  const progress=(start:number,end:number)=>{
    const x=clamp((f-start)/(end-start))
    return x*x*(3-2*x)
  }
  const free:V[]=[[4,15,9],[2,17,13],[4,17,8],[4,21,13]]
  for(let k=0;k<4;k++){
    const angle=s.fingers[k]!
    const t=progress([.07,.14,.026,0][k]!,seatedAt[receiving[k+1]!])
    for(let j=1;j<4;j++)angle[j]=lerp(free[k]![j-1]!,angle[j]!,t)
    if(rest>0){
      const relax=clamp(rest)*(1-t)*(.67+.11*k)
      angle[1]+=12*relax;angle[2]+=21*relax;angle[3]+=9*relax
    }
  }
  const thumb=[113-22*rest,55-11*rest,28-10*rest,15+4*rest]
  for(let i=0;i<4;i++)s.thumb[i]=lerp(thumb[i]!,s.thumb[i]!,progress(.29,seatedAt.thumb))
  return s
}
export function givingPose(open:number,effort=1){
  const f=clamp(open),s=held('oru')
  const change=(start:number,d:number)=>clamp((f-start)/(1-start))*d
  s.thumb[1]+=change(0,16)
  s.thumb[0]+=change(0,8)
  for(const [i,d] of s.fingers.entries()){
    const c=change([0,.11,.24,.33][i]!,1)
    // The three free fingers relax as the opposing pads unload.
    // Vary the timing from little finger to middle finger.
    const slack=clamp(1-effort)**[1,1.72,1.15,.76][i]!
    d[1]-=slack*[0,4,7,8][i]!
    d[2]-=slack*[0,6,9,11][i]!
    d[3]-=slack*[0,4,6,7][i]!
    d[1]-=c*[21,28,21,18][i]!
    d[2]-=c*[41,33,29,20][i]!
    d[3]-=c*[7,21,17,10][i]!
  }
  return s
}
