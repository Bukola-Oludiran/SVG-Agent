/** Resolve a two-handed transfer at one instant. Load is measured in
 * fractions of one key at rest. These are static support and wrist
 * moment cues for posing, not measured muscle forces. */
import {type V,add,sub,mul,dot,cross,dist,O,Y} from '../space'
import {loft,apply,reverse,spin,change,type Drawing} from './geometry'
import {articulate,type Character} from './hand'
import {press,receivingPose,givingPose,holding,receiving,seatedAt,gap,type Bearing} from './grip'
import {clockKey} from './key'

/** Volume weighted centre of the component solids. Treat ornamental
 * pieces as individual castings. The units are relative to one head. */
export function balancePoint(parts:Drawing){
  let weight=0,center=O
  for(const piece of parts.surfaces){
    const {xyz,faces}=loft(piece)
    let moment=O,mass=0
    for(let i=0;i<faces.length;i+=3){
      const a=xyz[faces[i]!]!,b=xyz[faces[i+1]!]!,c=xyz[faces[i+2]!]!
      const v=dot(a,cross(b,c))/6
      mass+=v;moment=add(moment,add(add(a,b),c),v/4)
    }
    if(Math.abs(mass)>1.e-12){
      weight+=Math.abs(mass);center=add(center,moment,Math.sign(mass))
    }
  }
  if(weight<1.e-10)throw Error('The prop needs solid geometry.')
  return mul(center,1/weight)
}
export const keyBalance=balancePoint(clockKey())
const center=keyBalance
export type Hold={
  center:V,turn:V,share:number,
  release:number,closure:number,relax?:number,
  // Separate free travel from flexion. Offsets and rotations are in
  // key space. Once a hand carries a load, both must be zero.
  giveOffset:V,takeOffset:V,giveTurn?:V,takeTurn?:V
}
export function support(hold:Hold){
  const {turn,share,release,closure,giveOffset,takeOffset}=hold
  for(const v of [share,release,closure,hold.relax??0])if(!Number.isFinite(v)||v<0||v>1)throw Error('Use 0 to 1 for transfer, release and closure.')
  const basis=spin(turn)
  const at=(p:V)=>add(hold.center,apply(basis,p))
  const local=(p:V)=>reverse(basis,sub(p,hold.center))
  const mass=at(center)
  function seat(actor:Character,load:number){
    const giving=actor==='oru'
    const offset=giving?giveOffset:takeOffset,orient=(giving?hold.giveTurn:hold.takeTurn)??O
    const attached=dist(offset,O)<1e-9&&dist(orient,O)<1e-9
    if(load>0&&(!attached||(giving?release>0:closure<1)))throw Error('Settle '+actor+' before taking weight.')
    if(!giving&&hold.relax&&(attached||closure))throw Error('Open the palm before contact.')
    const spec=giving?givingPose(release,load):receivingPose(closure,hold.relax)
    const r=spin(orient)
    spec.basis=change(spec.basis,p=>apply(r,p))
    spec.wrist=add(spec.wrist,offset)
    const hand=articulate(actor,spec)
    const names=giving?holding:receiving
    const contacts:Bearing[]=[]
    const close=attached&&(giving?release===0:true)
    for(const part of names){
      // Proximity during approach is not yet a load-bearing contact.
      if(!close||!giving&&closure<seatedAt[part])continue
      if(Math.abs(gap(hand,part).clearance)>2e-8)throw Error('Unseated pad '+actor+' '+part)
      const pressure=giving?.24+.76*load:part==='thumb'?.12+.88*load:
        load*({palm:.62,index:.56,middle:.53,ring:.91,little:.76} as Record<string,number>)[part]!
      contacts.push(press(hand,part,pressure))
    }
    const wrist=at(spec.wrist)
    // The force needed at each wrist depends on the horizontal
    // lever, even while both hands touch a stationary object.
    const force=mul(Y,load)
    const torque=cross(sub(mass,wrist),force)
    const joints=hand.digits.map(d=>({id:d.id,points:d.joints.map(at)}))
    return {actor,hand,contacts,wrist,force,torque,joints,load,frame:change(spec.basis,p=>apply(basis,p))}
  }
  const give=seat('oru',1-share),take=seat('ama',share)
  return {at,local,basis,give,take,center,mass}
}
export type Support=ReturnType<typeof support>
export type ArmSeat=Support['take']
