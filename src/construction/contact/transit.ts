/** Swept spheres catch a fast pass through a solid even with two clear
 * endpoints. This is exact on linearly moving constant-radius spheres.
 * Sample the true rig between keys as a separate test for curved paths. */
import {type V,add,clamp,dot,sub,norm} from '../space'
import {apply} from '../handoff/geometry'
import type {WorkingPose} from '../winding/reach'
import {type Probe,handProbes,limbProbes,envelope} from './envelope'
import {metalProbes} from './route'
import {suit} from '../life/torso'
import {certifyArms,type ArmPose} from './chord'
import type {Legs} from '../winding/step'
import type {Costume} from '../winding/tailor'
import {sole} from '../winding/step'
import {cutsWall,separation,assertWall,type Barrier} from './scenery'

export function closestSweep(a:Probe,b:Probe,c:Probe,d:Probe){
  const u=sub(a.at,c.at),h=sub(sub(b.at,d.at),u)
  const k=dot(h,h)
  const t=k>0?clamp(-dot(u,h)/k):0
  const v=add(u,h,t)
  const r=Math.max(a.r,b.r)+Math.max(c.r,d.r)
  const gap=Math.sqrt(dot(v,v))-r
  if(!Number.isFinite(t+gap)||Math.min(a.r,b.r,c.r,d.r)<0)throw Error('Invalid sweep')
  return {t,gap}
}

export type FittedMotion={center:V,feet:Legs,lower:Costume}
export function trace(actor:WorkingPose,carryKey:boolean,world:(p:V)=>V=p=>p,fit?:FittedMotion){
  const {v}=actor,origin=suit(v).waist.center
  const move=(p:Probe)=>({...p,at:world(p.at)})
  function arm(side:'left'|'right'){
    const {chain,seat}=actor[side]
    const span={wrist:chain.c,basis:seat.frame,pole:chain.b}
    return limbProbes(v.ama,span,handProbes(seat.hand.spec),v.job.actor==='sena').map(move)
  }
  // Inscribed guards for deep transits. The separate fitted panel
  // checks retain the full width of the apron and belt at each pose.
  const core=envelope(v).levels.map(({center,w,d},i)=>({
    part:'torso-'+i,at:world(add(origin,apply(v.chest,center))),r:Math.min(w,d)*.68
  }))
  const key=carryKey?metalProbes(p=>world(actor.grip.at(p))):[]
  const head:Probe[]=fit?[{part:'skull',at:world(fit.center),r:.20}]:[]
  function boot(side:'left'|'right'):Probe[]{
    if(!fit)return []
    const foot=fit.feet[side],up=norm(sub(v.limb(side,'Leg').b,foot.ankle))
    const ball=(part:string,at:V,r:number)=>({part,at:world(at),r})
    const shaft=(h:number)=>add(foot.ankle,up,h-sole.ankle)
    return [
      ball('heel',foot.at(0,.133,-.067),.113),
      ball('instep',foot.at(0,.249,.092),.129),
      ball('ball',foot.at(0,.151,.331),.131),
      ball('toe',foot.at(0,.137,.581),.116),
      ball('ankle',foot.ankle,.151),
      ball('shaft',shaft(.642),.195),
      ball('cuff',shaft(.889),.204)
    ]
  }
  // Keep the vertex identity along each free edge. A moving maximum
  // of the silhouette could jump between unrelated points of cloth.
  const cloth:Probe[]=[]
  if(fit)for(const {part:{name,rows}} of fit.lower.surfaces){
    const put=(at:V)=>cloth.push({part:name,at:world(at),r:0})
    if(name.startsWith('ribbon-')){
      for(const k of [0,Math.floor(rows.length/2),rows.length-1]){
        const row=rows[k]!
        for(const t of [.27,.54,.79,1])put(row[Math.round(t*(row.length-1))]!)
      }
    }
    if(name==='coat-skirt'||name==='apron'){
      const hem=rows[rows.length-1]!
      for(let i=0;i<hem.length;i+=4)put(hem[i]!)
    }
  }
  return {left:arm('left'),right:arm('right'),key,core,head,cloth,leftBoot:boot('left'),rightBoot:boot('right')}
}
export type Trace=ReturnType<typeof trace>
const groups=['left','right','key','core','head','cloth','leftBoot','rightBoot'] as const
function compatible(a:Trace,b:Trace){
  for(const g of groups)if(a[g].length!==b[g].length||a[g].some((v,i)=>v.part!==b[g][i]!.part))
    throw Error('Start a new sweep when a load or topology changes')
}
export function transit(a:Trace,b:Trace){
  compatible(a,b)
  let min=Infinity,at=0,pair='',pairs=0
  function test(x:keyof Trace,y:keyof Trace){
    for(let i=0;i<a[x].length;i++)for(let j=0;j<a[y].length;j++){
      const p=a[x][i]!,q=a[y][j]!
      const hit=closestSweep(p,b[x][i]!,q,b[y][j]!)
      pairs++
      if(hit.gap<min){min=hit.gap;at=hit.t;pair=x+' '+p.part+' / '+y+' '+q.part}
    }
  }
  test('left','core');test('right','core');test('key','core')
  test('left','key')
  test('leftBoot','rightBoot')
  for(const group of ['head','leftBoot','rightBoot','cloth'] as const){
    for(const other of ['left','right','key','core'] as const)test(group,other)
    if(group!=='head')test(group,'head')
  }
  test('cloth','leftBoot');test('cloth','rightBoot')
  // Adjacent probes on the same limb and the fitted right grip are
  // intentionally excluded. Verify support on the actual skin and metal.
  return {ok:min>=0,at,pair,min,pairs}
}

/** Use one time parameter for both performers. Screen overlap and the
 * camera's choice of near and far have no effect on this check. */
export function castTransit(a:Trace,b:Trace,c:Trace,d:Trace,detail?:[ArmPose,ArmPose,ArmPose,ArmPose]){
  compatible(a,b);compatible(c,d)
  let min=Infinity,at=0,pair='',pairs=0,armGap=Infinity,near='',time=0
  const arm=(k:keyof Trace)=>k==='left'||k==='right'||k==='key'
  for(const x of groups)for(const y of groups){
    for(let i=0;i<a[x].length;i++)for(let j=0;j<c[y].length;j++){
      const p=a[x][i]!,q=c[y][j]!,hit=closestSweep(p,b[x][i]!,q,d[y][j]!)
      pairs++
      if(arm(x)&&arm(y)){
        if(hit.gap<armGap){armGap=hit.gap;time=hit.t;near=x+' '+p.part+' / partner '+y+' '+q.part}
      }else if(hit.gap<min){min=hit.gap;at=hit.t;pair=x+' '+p.part+' / partner '+y+' '+q.part}
    }
  }
  // The puffed sleeves have a deliberately generous routing radius.
  // A warning can only be cleared by proving separation during motion.
  const detailCheck=armGap<0&&detail?certifyArms(...detail):undefined
  const result=detailCheck?.ok?detailCheck.bound:armGap
  if(result<min){min=result;at=time;pair=near}
  return {ok:min>=0,at,pair,min,pairs,armGap,detailCheck}
}
/** Sweep the centers through a conservative expansion of each fixed
 * wall. Box corners and the lip of the arch have squared margins. A
 * possible strike stops the check for review. Deck contacts are
 * evaluated on the posed soles at the actual sample times. */
export function wallTransit(a:Trace,b:Trace,walls:Barrier[]){
  compatible(a,b)
  const risks:{part:string,wall:string,p:V}[]=[]
  let pairs=0
  for(const w of walls){
    assertWall(w)
    for(const x of groups)for(const [i,p] of a[x].entries()){
      const q=b[x][i]!,r=Math.max(p.r,q.r)
      pairs++
      const u=w.frame.local(p.at),v=w.frame.local(q.at)
      const lo:V=[0,0,0],hi:V=[0,0,0]
      for(let j=0;j<3;j++){
        lo[j]=Math.min(u[j]!,v[j]!)-r
        hi[j]=Math.max(u[j]!,v[j]!)+r
      }
      if(separation(w,{lo,hi})>=0)continue
      const expanded:Barrier=w.kind==='box'?{...w,size:w.size.map(s=>s+2*r) as V}:
        {...w,inner:Math.max(1e-9,w.inner-r),outer:w.outer+r,half:w.half+r}
      const hit=cutsWall(expanded,[u,v,u])
      if(hit)risks.push({part:x+' '+p.part,wall:w.name,p:w.frame.world(hit)})
      else if(w.kind==='arch'&&r>=w.inner&&lo[2]<w.half&&hi[2]>-w.half)
        risks.push({part:x+' '+p.part,wall:w.name,p:p.at})
    }
  }
  return {ok:!risks.length,pairs,risks}
}
