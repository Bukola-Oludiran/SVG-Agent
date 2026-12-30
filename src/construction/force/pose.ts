/** A family of linked actions from a free, full figure. The hand and feet
 * are placed in the original stage frame BEFORE the body is shifted. */
import {z} from 'zod'
import {figureItem,figurePose,signOf,sides,balanceOf,type Figure,type Side} from '../pose'
import {type V,add,sub,frame,rotate,num,clamp,X,Y,Z,rad,dot,norm,lerp,mix,cross,turn as roll} from '../space'
import {handFrame} from '../volume-read'
import {footSkeleton,footStyle} from '../extremities'
import {solidItem} from '../drafting'
import {segmentLengths} from './segments'
import {attention} from './attention'
import {routeSchema} from './flow'
import {palmOffset,seatOffset} from './support'

export const forceSpec=z.object({
  path:routeSchema.default('auto'),
  // Extra yaw, downward pitch and tilt for a look before the body follows.
  look:z.tuple([num.min(-45).max(45),num.min(-35).max(35),num.min(-24).max(24)]).optional(),
  beat:z.enum(['wait','listen','touch','lean','push','sit']),
  side:z.enum(['left','right']).default('right'),
  // Touch to lean, lean to push, or wait to listen. Each uses fixed feet.
  travel:num.min(0).max(1).optional(),
  // Specify a different hand pad in the starting pelvis frame in head units.
  anchor:z.tuple([num,num,num]).optional(),
  freeHand:z.enum(['offer','drop']).default('offer'),
  prop:z.boolean().default(true),
  view:z.enum(['action','keep']).default('action'),
}).strict().superRefine((q,c)=>{
  if(q.travel!==undefined&&q.beat!=='lean'&&q.beat!=='push'&&q.beat!=='listen')
    c.addIssue({code:'custom',message:'Travel needs lean, push or listen.'})
  if(q.anchor&&!['touch','lean','push'].includes(q.beat))
    c.addIssue({code:'custom',message:'Only the bench actions accept a palm anchor.'})
})
export type ForceRequest=z.input<typeof forceSpec>
export type ForceSpec=z.output<typeof forceSpec>
const other=(k:Side)=>k==='left'?'right':'left'
const open:Partial<Figure['leftArm']['hand']>={
  bends:[[3,2,0],[5,2,0],[4,2,0],[1,1,0]],thumb:[1,38,2,1],cup:0,spread:.84,
}
const action={
  wait:'Wait with one hand at the hip. Let the unloaded knee turn away.',
  listen:'Turn the nearer ear first. Cup a hand beside it and let the other arm trail.',
  touch:'Find the bench with the heel of the hand. The feet still carry the figure.',
  lean:'Give weight to the bench. Let the loaded elbow fold and the far hip follow.',
  push:'Drive through the planted palm. Lead away with the crown, then let the hips follow.',
  sit:'Listen from the stool. Support the pelvis and leave the nearer knee free.',
}
/** Convert a desired palm orientation to the movable forearm frame,
 * using the same order as the ordinary wrist control (Y, X, Z). */
function offer(s:Figure,side:Side,yaw:number,lift:number){
  const a=s[`${side}Arm`]
  a.wrist=[0,0,0]
  a.pronation=-21
  Object.assign(a.hand,{cup:.19,thumb:[17,26,16,7],bends:[[5,10,6],[9,11,8],[14,17,11],[17,24,16]]})
  orient(s,side,axis=>rotate(axis,[180+yaw,-90+lift,0]))
}
function orient(s:Figure,side:Side,direction:(axis:V)=>V,soften=false){
  const a=s[`${side}Arm`]
  a.wrist=[0,0,0]
  const pose=figurePose(s),arm=handFrame(s,pose,side)
  // Keep a supple connection through a turn. Let the forearm carry
  // part of a very sharp change, while preserving the twist of the palm.
  const chain=pose.limbs[side].arm,lower=norm(sub(chain.tip,chain.joint)),along=direction(Y)
  const bend=Math.acos(clamp(dot(along,lower),-1,1))/rad
  const turn=cross(along,lower)
  const excess=soften&&bend>32?bend-32-14*Math.tanh((bend-32)/14):0
  const o=arm.point([0,0,0])
  const axes=[X,Y,Z].map(p=>norm(sub(arm.point(p),o)))
  const component=(axis:V)=>{
    const v=excess>0&&dot(turn,turn)>1e-12?roll(direction(axis),turn,excess):direction(axis)
    return axes.map(q=>dot(q,v)) as V
  }
  const [x,y,z]=[component(X),component(Y),component(Z)]
  a.wrist=[Math.atan2(z![0],z![2])/rad,Math.asin(clamp(-z![1],-1,1))/rad,Math.atan2(x![1],y![1])/rad]
}
export function forcePose(input:z.input<typeof figureItem>,request:ForceRequest){
  const original=figureItem.parse(input)
  const q=forceSpec.parse(request)
  const {beat,side}=q,away=other(side),k=signOf(side)
  if(original.mount||original.bearing||sides.some(key=>{
    const a=original[`${key}Arm`],l=original[`${key}Leg`]
    return a.reach||l.reach||l.plant||a.hand.touch||a.hand.grasp
  }))throw Error('Start each force study from a free figure. Preserve mounted parts and existing contacts.')
  if(Math.abs(original.rotate[1])>1e-6||Math.abs(original.rotate[2])>1e-6)
    throw Error('Use an upright starting plane. Turn the figure in yaw or roll the camera instead.')
  const s=figureItem.parse(original)
  const H=s.heads,unit=H/7.24,stage=frame(s.at,s.rotate,s.scale),floor=-H/2
  const bench=['touch','lean','push'].includes(beat),stool=beat==='sit',alert=beat==='listen'
  const time=q.travel??1,load=beat==='lean'?time:beat==='push'?1-time:0
  const drive=beat==='push'?time:0
  const {ear,ribs,hips,arm:lift,wrist,fingers,trail}=attention(alert?time:0)
  const tilt=lerp(10.3,8,hips)
  const x=k*unit*(bench?.155+.31*load-.082*drive:stool?-.11:lerp(.49,.38,hips))
  const z=unit*(bench?.008+.498*load-.082*drive:stool?-.17:lerp(-.034,.038,hips))
  s.forward=bench?18+20*load+2*drive:stool?23:lerp(3,15,ribs)
  s.pelvicPitch=bench?7+13*load:stool?-12:lerp(3,8,hips)
  s.hipTilt=k*(bench?4.7-8*load+1.4*drive:stool?-3.3:tilt)
  s.twist=k*(bench?-18+24*load+1*drive:stool?22:lerp(-11,19,ribs))
  s.lean=k*(bench?-1.6-1.9*load+5.9*drive:stool?6:lerp(4,-6,ribs))
  s.ribTilt=k*(bench?-1.6+2*load-2*drive:stool?4:-3)
  s.head=bench?[k*(32-24*load+10*drive),-2-35*load-24*drive,k*(-4+6*drive)]:
    stool?[k*-14,-18,-8*k]:mix([k*6,4,k*6],[k*-1,-19,k*-8],ear)
  if(q.look)s.head=add(s.head,q.look)
  s.phase=drive>0?'travel':'held'
  s.support='both'
  s.rhythm={path:q.path,leg:bench?away:side}
  s.story=action[beat]
  // The hanging hand starts at the scapula. A relaxed forearm trails
  // the ribs. Preserve gloves and other character design information.
  const arm=(key:Side,spread:number,swing:number,bend:number,swivel:number)=>{
    const a=s[`${key}Arm`]
    delete a.raise
    Object.assign(a,{spread,swing,bend,swivel,pronation:58,shrug:0,wrist:[0,-8,3*signOf(key)]})
    Object.assign(a.hand,{cup:.35,spread:.49,thumb:[21,21,11,14],
      bends:[[12,25,10],[17,32,12],[22,37,14],[26,41,17]]})
  }
  if(bench){
    arm(side,9,2,14,0)
    arm(away,15+10*load,-4-5*load,17+12*drive,-13)
  }else if(stool){
    arm(side,15,26,49,19)
    arm(away,25,32,90,27)
  }else{
    arm(side,14+4*lift,-13-7*lift,26+46*lift,-7+33*lift)
    arm(away,15+4*trail,9-3*trail,16-6*trail,14)
  }
  const ref=figurePose(s)
  if(beat==='wait'||alert){
    const w=ref.dimensions.hips
    const a=s[`${side}Arm`]
    const low=ref.basin.point([k*(w*.544+.161),.29*unit,.163])
    const high=ref.head.point([k*.746,-.472,.254])
    const arc=Math.sin(Math.PI*lift)
    const target=add(mix(low,high,lift),[k*.146,-.124,1.093],arc*unit)
    const highPole=add(ref.limbs[side].arm.root,[k*1.433,-1.592,-.327])
    a.reach={target,pole:mix([k*1.837,1.12,-.99],highPole,lift)}
    a.pronation=lerp(66,35,lift)
    a.hand.cup=lerp(.35,.248,fingers)
    a.hand.spread=lerp(.49,.74,fingers)
    a.hand.bends=[
      mix([3,8,2],[3,9,5],fingers),mix([4,10,3],[9,14,4],fingers),
      mix([7,13,5],[10,14,8],fingers),mix([12,17,8],[11,21,8],fingers)]
    const turn=mix([-k*99,-19,-146*k],[-k*76,-4,17*k],wrist)
    const anchor=mix(ref.angles.pelvis,ref.angles.head,wrist)
    orient(s,side,axis=>rotate(rotate(axis,turn),anchor),true)
  }
  const length=H/2-.255*s.footSize
  let height=Infinity
  for(const key of sides){
    const leading=key===side,d=signOf(key),leg=s[`${key}Leg`]
    leg.foot=[d*(leading?8:23),0,0]
    const width=Math.max(.61*unit,.48*ref.dimensions.hips)
    const inset=!bench&&!stool&&!leading?.259*unit:0
    const heel:V=[d*(width+(stool?.114:0)-inset),floor,
      unit*(stool?(leading?1.64:.94):bench?(leading?-.251:.234):leading?-.17:.13)]
    const pad=footSkeleton(footStyle.parse({side:key,load:1})).heel
    const ankle=add(heel,rotate(pad,leg.foot),-s.footSize)
    const hip=ref.limbs[key].leg.root
    const reach=length**2-(hip[0]+x-ankle[0])**2-(hip[2]+z-ankle[2])**2
    if(reach<=0)throw Error('This stance exceeds the available leg length.')
    height=Math.min(height,ankle[1]+Math.sqrt(reach)-hip[1])
    leg.plant={at:heel,pad:'heel',pole:add(ankle,[d*(leading?.39:1.05),.38,2.2])}
  }
  const y=stool?floor+segmentLengths(s).shin+.255*s.footSize+.065:height-unit*(bench?.061+.031*load-.048*drive:lerp(.012,.044,hips))
  const shift:V=[x,y,z]
  s.at=stage.point(shift)
  for(const key of sides){
    const plant=s[`${key}Leg`].plant!
    plant.at=sub(plant.at,shift)
    plant.pole=sub(plant.pole,shift)
  }
  const objects:z.output<typeof solidItem>[]=[]
  const prop=(part:string,center:V,size:V,shape:'box'|'cylinder'='box')=>{
    if(q.prop)objects.push(solidItem.parse({id:s.id.slice(0,20)+'-'+part,type:'solid',at:stage.point(center),
      rotate:s.rotate,scale:s.scale,shape,size,color:'#c59a6b'}))
  }
  if(bench){
    const point:V=q.anchor??[k*1.22*unit,.103*unit+.273*(H-7.24),2.36*unit]
    const [a,h,c]=point
    if(h-floor<.3)throw Error('The bench top must clear the floor.')
    const at=sub(point,shift),yaw=k*12,hand=s[`${side}Arm`]
    Object.assign(hand.hand,open)
    hand.wrist=[0,0,0]
    hand.pronation=83
    hand.shrug=.07*load-.08*drive
    hand.reach={target:sub(at,palmOffset(yaw,s.handSize)),
      pole:add(ref.limbs[side].arm.root,[k*(.88+.22*load),-1.19+.79*load,-1.59])}
    s.bearing={kind:'palm',side,use:drive>0?'drive':load>0?'support':'touch',at,yaw}
    const center:V=[a-.53*k,h-.077,c+.211]
    prop('bench',center,[2.96,.154,1.42])
    for(const i of [-1,1])prop('trestle'+(i<0?1:2),[center[0]+i*.989,(floor+h-.154)*.5,center[2]+.295],[.214,h-floor-.154,.524])
  }else if(stool){
    const at=seatOffset(s),c=add(at,shift)
    s.bearing={kind:'seat',use:'support',at}
    prop('stool',add(c,[0,-.088,0]),[2.07,.176,1.42])
    for(const i of [-1,1])prop('leg'+(i<0?1:2),[c[0]+i*.78,(floor+c[1]-.176)*.5,c[2]],[.207,c[1]-floor-.176,.702])
  }
  if((bench||stool)&&q.freeHand==='offer'){
    const a=ref.limbs[away].arm.root
    const delta:V=[k*(stool?-.142:-.031),stool?-.734:-1.042+.712*load+.59*drive,stool?1.694:1.771-.227*load]
    const free=away==='left'?s.leftArm:s.rightArm
    free.reach={target:add(a,delta,unit),pole:add(a,[-k*.197,-1.64,.054],unit)}
    offer(s,away,k*(stool?7:5),stool?9:5+10*drive)
  }
  const pose=figurePose(s)
  const error=Math.max(...sides.flatMap(key=>[pose.limbs[key].leg.residual,pose.limbs[key].arm.residual]))
  if(error>.0001)throw Error(`This contact is beyond reach by ${error.toFixed(3)} head units. Move the prop or the body.`)
  const space=frame(s.at,s.rotate,s.scale)
  const support=balanceOf(pose,s.support,space.point)
  const checks:string[]=[]
  if(s.phase==='held'&&support.state!=='within')checks.push('The center falls outside support. Shift the hips before holding this pose.')
  if(beat==='lean'&&load===1&&(support.bearing?.without??-1)>=0)
    checks.push('The feet still suffice. Push the ribs past the base if the hand must carry weight.')
  if(beat==='push')checks.push('Check the return of the weight to the feet in motion. A static margin cannot measure a push.')
  const view=q.view==='keep'?undefined:{
    azimuth:s.rotate[0]+k*(bench?58:stool?48:31),
    elevation:bench?12:stool?9:5,roll:0}
  return {figure:s,objects,checks,support,pose,space,error,view}
}
export type ForceResult=ReturnType<typeof forcePose>
