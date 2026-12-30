/** Test the actual articulated geometry. Work in key coordinates for
 * the grip, set coordinates for the planted hand, and floor coordinates
 * for each boot. A camera cut must not change any of these readings. */
import {type V,add,sub,mul,dist,dot,length,cross,O,Y} from '../space'
import {clockKey,trailingStuds} from '../handoff/key'
import {gap,receiving,held} from '../handoff/grip'
import {articulate} from '../handoff/hand'
import {type Surface,travel} from '../handoff/geometry'
import {collider,clash,distanceTo} from '../handoff/collisions'
import {workingHands} from './print'
import type {WorkingPose} from './reach'
import {fitSocket,type Socket,type Drive} from './spring'
import {plantedPalm} from './brace'
import {type Legs} from './step'
import type {supportCues} from './balance'

export type Mechanism={
  socket:Socket,perch:V,
  /** Conservative volumes in heads. The top of the shelf is perch.y. */
  shelf?:{x:[number,number],z:[number,number],thickness:number},
  case?:{start:number,stop:number,radius:number}
}
export type Exposure=WorkingPose&{
  drive:Drive,stance:{feet:Legs},support:ReturnType<typeof supportCues>,
  brace?:{height:number,load:number}
}
const kit=()=>{
  const key=clockKey(),sites=trailingStuds(key)
  const right=new Map<string,{name:string,center:V}>(Object.entries(sites))
  const hand=articulate('ama',held('ama'))
  const left=new Map<string,{name:string,center:V}>()
  for(const part of receiving)left.set(part,{name:'barrel',center:gap(hand,part).point})
  return {right,left,metal:key.surfaces.map(collider)}
}
let tools:ReturnType<typeof kit>|undefined
function lowest(s:Surface){return s.rows.flat().reduce((a,b)=>a[1]<b[1]?a:b)}
function reference(perch:V){
  const q=plantedPalm(perch)
  const hand=articulate('ama',q.spec)
  const fixed=new Map<string,V>(hand.digits.map(d=>[d.id,lowest(d.pad)]))
  fixed.set('thenar',lowest(hand.heel))
  return fixed
}
export function inspectWinding(q:Exposure,plate:Mechanism,deep=false){
  const {grip:g,drive:d,stance,support,brace}=q
  const w=tools??=kit()
  const fixed=brace?reference(plate.perch):undefined
  const fit=fitSocket(g,plate.socket,d.angle)
  const errors:string[]=[]
  const fail=(k:string)=>{if(!errors.includes(k))errors.push(k)}
  const hits:ReturnType<typeof clash>=[]
  const full=deep?workingHands(q,0).surfaces:[]
  const parts=full.filter(s=>s.owner!=='key')
  const split=parts.findIndex((p,i)=>i>0&&p.name==='palm')
  const surfaces={left:parts.slice(0,split),right:parts.slice(split)}
  const depthError=Math.abs(Math.max(0,fit.depth)-d.depth)
  const turning=Math.abs(d.angle)>1e-8||d.resistance>0
  if(depthError>1e-7||d.depth>0&&fit.clearance<0)fail('socket alignment')
  if(turning&&(!fit.cleared||d.bearing<1||g.right.contacts.length!==3))fail('turn before engagement')
  if(d.bearing!==g.bearing||g.resistance!==d.resistance)fail('drive mismatch')
  if(Math.abs(support.total-1)>1e-9)fail('body support')
  const force=dist(add(add(g.right.force,g.left.force),Y,d.bearing),Y)
  let moment=mul(g.basis.x,-d.resistance)
  if(force>1e-9)fail('key support')
  let maxGap=0,maxSlip=0,maxReach=0
  const inspect=(side:'left'|'right')=>{
    const hand=g[side],arm=q[side],leg=q.v.limb(side,'Leg'),foot=stance.feet[side]
    const shelf=side==='left'&&brace!==undefined
    const under=foot.ground
    const load=support[side]
    if((under==='air'&&load.weight!==0)||(under==='toe'&&load.heel!==0)||(under==='heel'&&load.toe!==0))fail('unsupported boot')
    if(Math.min(foot.heel[1],foot.toe[1])< -1e-7||under!=='air'&&Math.min(foot.heel[1],foot.toe[1])>1e-7)fail('floor contact')
    if((hand.load>0||side==='right'&&turning)&&hand.contacts.length!==(side==='left'?6:3))fail(side+' support')
    if(shelf&&hand.contacts.length!==5)fail('palm support')
    const reach=Math.max(arm.report.error,dist(arm.chain.c,hand.wrist),leg.chain.residual,dist(leg.c,foot.ankle))
    maxReach=Math.max(reach,maxReach)
    moment=add(moment,add(cross(sub(hand.wrist,g.mass),hand.force),hand.torque))
    const skin=deep?travel({surfaces:surfaces[side],lines:[]},g.local).surfaces:hand.hand.drawing.surfaces
    if(deep){
      // The five pads already live in the key frame. Reuse those exact
      // coordinates after checking the round trip from the printed skin.
      // Otherwise a coplanar patch can straddle the rim by one ulp.
      for(const {pad} of hand.hand.digits){
        const i=skin.findIndex(s=>s.name===pad.name)
        const printed=skin[i]
        if(!printed||printed.rows.length!==pad.rows.length||
          printed.rows.some((row,j)=>row.length!==pad.rows[j]!.length||
            row.some((p,k)=>dist(p,pad.rows[j]![k]!)>1e-12))){
          fail(side+' finger changed in projection')
          continue
        }
        skin[i]=pad
      }
    }
    const contacts=hand.contacts.map(c=>{
      const world=g.at(c.point)
      const site=shelf?undefined:w[side].get(c.part)
      const actual=shelf?world:c.point
      const target=shelf?fixed!.get(c.part):site?.center
      if(!target)throw Error('Unknown contact on '+side+' '+c.part)
      const touch=shelf?g.local(target):target
      const pad=deep?distanceTo(touch,collider(skin.find(s=>s.name===c.part)!)):0
      const object=shelf?Math.abs(world[1]-plate.perch[1]):
        deep?distanceTo(target,w.metal.find(o=>o.name===site!.name)!):0
      const slip=dist(actual,target)
      maxGap=Math.max(maxGap,pad,object)
      maxSlip=Math.max(maxSlip,slip)
      return {part:c.part,on:site?.name??'ledge',world,slip,pad,object,pressure:c.load,patch:c.patch}
    })
    if(shelf){
      const world=g.at(hand.hand.spec.wrist)
      const p=lowest(travel({surfaces:[hand.hand.heel],lines:[]},g.at).surfaces[0]!)
      maxSlip=Math.max(maxSlip,dist(fixed!.get('thenar')!,p),dist(world,plantedPalm(plate.perch).wrist))
      maxGap=Math.max(maxGap,Math.abs(p[1]-plate.perch[1]))
    }
    if(deep){
      hits.push(...clash(skin,w.metal))
      const base=skin.slice(0,3).map(collider)
      const groups=hand.hand.digits.map(d=>skin.filter(s=>s.name===d.id||s.name===d.id+'-nail'))
      const trees=groups.map(a=>a.map(collider))
      for(const [i,a] of groups.entries()){
        hits.push(...clash(a,trees.slice(i+1).flat()))
        const [digit,nail]=a
        hits.push(...clash([nail!],base))
        if(i>0)hits.push(...clash([{...digit!,rows:digit!.rows.slice(12)}],base))
      }
    }
    const digits=hand.joints.flatMap(d=>d.points.slice(1).map((p,i)=>dist(p,d.points[i]!)))
    return {reach,contacts,weight:hand.load,wrist:arm.report.wristAngle,elbow:arm.report.elbowBend,
      knee:leg.chain.bend,ground:foot.ground,heel:load.heel,toe:load.toe,digits}
  }
  const left=inspect('left'),right=inspect('right')
  if(deep){
    hits.push(...clash(surfaces.left,surfaces.right.map(collider)))
    const a=plate.shelf,b=plate.case
    for(const s of full)for(const row of s.rows)for(const p of row){
      const [x,y,z]=p
      if(a&&Math.min(x-a.x[0],a.x[1]-x,z-a.z[0],a.z[1]-z,plate.perch[1]-y,y-plate.perch[1]+a.thickness)>1e-7)
        fail(s.name+' crosses shelf')
      if(b&&s.owner!=='key'){
        const v=sub(p,plate.socket.face),u=dot(v,plate.socket.axis)
        if(u>b.start&&u<b.stop&&length(add(v,plate.socket.axis,-u))<b.radius-1e-7)fail(s.name+' crosses housing')
      }
    }
  }
  if(hits.length)fail('surface crossing')
  if(maxReach>1e-6)fail('reach')
  if(maxSlip>1e-6||maxGap>1e-6)fail('contact gap or slip')
  if(dist(moment,O)>1e-8)fail('wrist moment')
  return {ok:!errors.length,errors,hits,deep,fit,depthError,force,moment:length(moment),
    maxReach,maxSlip,maxGap,left,right,seat:support.sit,brace:support.rest,offset:support.offset}
}
export type WindingCheck=ReturnType<typeof inspectWinding>
