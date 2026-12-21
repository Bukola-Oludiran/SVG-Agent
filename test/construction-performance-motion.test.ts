import {describe,expect,it} from 'vitest'
import {poseBeat,beats} from '../src/construction/dynamics'
import {performBeat} from '../src/construction/flight'
import {figureItem,figurePose,balanceOf,sides} from '../src/construction/pose'
import {add,dist,dot,frame,rotate,sub,Y} from '../src/construction/space'
import {torsoModel} from '../src/construction/torso'
import {bootLast,bootShaft} from '../src/construction/boot'
import {limbSection} from '../src/construction/limb-section'
import {suitSurface} from '../src/construction/hip-seam'
import {oruBody} from '../examples/construction/figure/poses'
const model=()=>figureItem.parse({...oruBody(),physique:{template:'female'},garment:'unitard',shoes:{},at:[2,-.3,1],rotate:[21,0,0],scale:.84})
describe('Drawing lessons | Moving figures',()=>{
 it('keeps builds, identities, spans and supports through every beat on both sides',()=>{
   const before=model(),same=structuredClone(before),world=frame(before.at,before.rotate,before.scale)
   const floor=balanceOf(figurePose(before),'both',world.point).floor
   for(const beat of beats)for(const lead of sides)for(const strength of [0,.53,1]){
      const input=performBeat(before,{beat,lead,strength})
      const actor=figureItem.parse(input)
      expect(actor).toEqual(input)
      expect(actor.face).toEqual(before.face)
      expect(actor.physique).toEqual(before.physique)
      const p=figurePose(actor)
      const at=frame(actor.at,actor.rotate,actor.scale)
      for(const k of sides){
         const {arm,leg}=p.limbs[k]
         expect(dist(arm.joint,arm.tip)).toBeCloseTo(.149*actor.heads,10)
         expect(dist(arm.root,arm.joint)).toBeCloseTo(.178*actor.heads,10)
         expect(dist(leg.root,leg.joint)+dist(leg.joint,leg.tip)).toBeCloseTo(actor.heads/2-.255*actor.footSize,10)
         expect(arm.residual).toBeLessThan(.001)
      }
      if(actor.phase==='held'){
         const support=balanceOf(p,actor.support,at.point)
         expect(support.state).toBe('within')
         expect(support.floor).toBeCloseTo(floor,8)
         expect(p.joints.leftHeel![1]).toBeCloseTo(p.joints.rightHeel![1],9)
      }else expect(actor.support).toBe('none')
      if(!strength)expect(actor).toEqual(poseBeat(before,{beat,lead,strength:0}))
   }
   expect(before).toEqual(same)
 })
 it('rejects a re-pose that would discard an authored attachment',()=>{
   for(const reserve of [
     {rightArm:{reach:{target:[1,2,3],pole:[1,1,1]}}},
     {leftLeg:{plant:{at:[1,2,1],pole:[0,1,1]}}},
     {leftArm:{hand:{grasp:{radius:.1}}}},
     {rightArm:{hand:{touch:{index:[1,2,3]}}}},
     {mount:{item:'raft',pin:'seat'}}]){
        const f=figureItem.parse({...model(),...reserve})
        expect(()=>performBeat(f,{beat:'sprint'})).toThrow(/free figure/)
   }
 })
 it('preserves the lumbar arc and section order in forward and backward bends',()=>{
    for(const beat of ['sprint','recoil'] as const){
       const actor=performBeat(model(),{beat})
       const p=figurePose(actor),s=torsoModel(p)
       expect(p.arc?.weight).toBe(1)
       let run=0
       for(let i=0;i<80;i++){
          const a=i*.008,b=a+.008
          const axis=rotate(Y,s.posture(a+.004).orientation)
          run+=dist(s.posture(a).center,s.posture(b).center)
          for(let j=0;j<32;j++)expect(dot(sub(s.at(b,j/32),s.at(a,j/32)),axis)).toBeGreaterThan(0)
       }
       expect(Math.abs(run/(.64*p.upperHeight)-1)).toBeLessThan(.001)
       expect(dist(s.posture(1).center,p.girdle.at)).toBeLessThan(1e-8)
    }
 })
 it('joins both legs into one surface with only the open collar as a boundary',()=>{
    const p=figurePose(performBeat(model(),{beat:'sprint'}))
    const {indices,vertices}=suitSurface(p,torsoModel(p).at,[])
    const edges=new Map<string,number[]>()
    for(const face of indices)for(let i=0;i<face.length;i++){
       const a=face[i]!,b=face[(i+1)%face.length]!
       const key=[Math.min(a,b),Math.max(a,b)].join('/')
       if(!edges.has(key))edges.set(key,[])
       edges.get(key)!.push(Math.sign(a-b))
    }
    const adjacent=[...edges.values()]
    expect(adjacent.filter(v=>v.length===1)).toHaveLength(48)
    expect(adjacent.filter(v=>v.length>1&&!(v.length===2&&v[0]===-v[1]!))).toHaveLength(0)
    expect(vertices.flat().every(Number.isFinite)).toBe(true)
    expect(vertices.length-edges.size+indices.length).toBe(1)
 })
 it('gives the boot volume independent of the shin and keeps both contacts on the floor',()=>{
   for(const d of [1,-1]){
      const s=bootLast(d),back=s.tread(-.159,0,0),front=s.tread(.55,0,0)
      expect(back[1]).toBeCloseTo(front[1],9)
      expect(s.tread(.13,0,0)[1]).toBeGreaterThan(back[1]+.04)
      expect(s.tread(.92,0,0)[1]).toBeGreaterThan(front[1]+.03)
      expect(s.upper(.7,.25)[1]-front[1]).toBeGreaterThan(.25)
   }
   const f=performBeat(model(),{beat:'sprint'}),p=figurePose(f)
   for(const k of sides){
     const limb=limbSection(p,k,false)
     const boots=[0,1].map(ease=>bootShaft(limb,{...f.shoes!,ease},1))
     const girth=boots.map(s=>dist(s.at(1,.25),s.at(1,.75)))
     expect(girth[1]!).toBeGreaterThan(girth[0]!+.03)
     expect(girth[0]!).toBeGreaterThan(limb.low(1-f.shoes!.height).width*2+.04)
     expect(dist(boots[0]!.top,boots[1]!.top)).toBe(0)
     expect(dist(boots[0]!.at(0,.25),add(limb.tip,rotate([.192,-.067,-.02],limb.shin.foot)))).toBeLessThan(.008)
   }
 })
})
