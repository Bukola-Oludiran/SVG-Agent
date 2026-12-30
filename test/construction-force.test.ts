import { describe,it,expect } from 'vitest'
import { Resvg } from '@resvg/resvg-js'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import {
  example,exercise,forceLessons,searchLessons,forcePose,forceSpec,forceFlow,turnAccents,routes,
  measureMPFB,measureSegments,segmentLengths,segmentSpec,
  performDrawing,performanceSpec,studyView,studyLayers,drawForce,benchMotion,timing,crossing,loadRange,listenMotion,
  animalLeg,wingStroke,drapeAtBend,blockLimb,evenShape,forceRule,contourStops,contourAt,
} from '../src/construction'
import { drawingPractice } from '../src/construction/practice'
import { forceSource } from '../src/tools/force-cli'
import { planSchema } from '../src/construction/source'
import { figureItem,figurePose,balanceOf,sides } from '../src/construction/pose'
import { passes } from '../src/construction/force/pen'
import { perch } from '../src/construction/force/pip'
import { boundaries } from '../src/construction/boundaries'
import { handFrame } from '../src/construction/volume-read'
import { dist,type V,type P,sub,norm,dot } from '../src/construction/space'
import freeze from '../examples/force/freeze.json'
import results from '../examples/force/results.json'
import data from '../examples/force/observations.json'
import holdout from '../examples/force/held-out.json'

const cast=['oru-ready','ama','miro','sena'] as const
const actor=(key:typeof cast[number]='oru-ready')=>figureItem.parse(example(key).plan.items[0])
const stills=['wait','listen','touch','lean','sit','push'] as const
describe('Force | turn an observation into an editable action',()=>{
  it('separates the printed pages from the PDF counter and reaches all six chapters',()=>{
    expect(forceLessons).toHaveLength(39)
    expect(new Set(forceLessons.map(l=>l.area)).size).toEqual(6)
    expect(new Set(forceLessons.map(l=>l.id)).size).toEqual(forceLessons.length)
    for(let p=1;p<=224;p++){
      if(p===54||p===96)continue
      const ids=(q:string)=>searchLessons(q).map(l=>l.id)
      const match=ids('Force p'+p)
      expect(match.length,'print '+p).toBeGreaterThan(0)
      expect(match).toEqual(ids('F'+(p+17)))
    }
    for(const q of ['Force p25','F42','Mattesi page 25'])expect(searchLessons(q)[0]?.id).toBe('force-rhythm')
    for(const l of forceLessons){
      expect(exercise(l).items.length).toBeGreaterThan(0)
      expect(searchLessons(l.id)[0]?.id).toBe(l.id)
    }
  })
  it('keeps the named performer and side when retrieving a natural pose',()=>{
    expect(drawingPractice('Oru sits on the stool')?.example).toBe('oru-ready')
    expect(drawingPractice('Sena listening pose, left hand')?.performance.force).toMatchObject({beat:'listen',side:'left'})
    expect(drawingPractice('Miro leans onto a bench')?.example).toBe('miro')
    expect(drawingPractice('Ama waits on one hip')?.performance.force?.beat).toBe('wait')
  })
  it('sends a strict action request through the normal drawing API and keeps the source',()=>{
    const s=example('oru-ready').plan,stored=JSON.stringify(s)
    expect(JSON.stringify(planSchema('performance'))).toContain('"force"')
    const {plan,report}=performDrawing(s,{force:{beat:'lean'},finish:{mode:'line'}})
    expect(plan.items.length).toBe(s.items.length+3)
    expect(report.force?.support.bearing?.counts).toBe(true)
    expect(JSON.stringify(s)).toEqual(stored)
    expect(()=>performDrawing(plan,{force:{beat:'wait'}})).toThrow()
    for(const q of [{beat:'lunge'},{beat:'sit',travel:0},{beat:'lean',travel:1.1},
      {beat:'push',look:[0,0,70]},{beat:'wait',anchor:[0,0,0]},{beat:'wait',tilt:6}])
      expect(forceSpec.safeParse(q).success).toBe(false)
    expect(performanceSpec.safeParse({force:{beat:'sit'},action:{}}).success).toBe(false)
    expect(()=>forcePose(actor(),{beat:'push',anchor:[0,1,25]})).toThrow(/reach/)
    expect(()=>forcePose({...actor(),rotate:[7,1,0]},{beat:'wait'})).toThrow(/upright/)
  })
  for(const name of cast)it('solves contact on both sides and preserves the build of '+name,()=>{
    const s=actor(name)
    for(const side of sides)for(const beat of stills){
      const r=forcePose(s,{side,beat})
      const yaw=forcePose({...s,at:[4,-1,2],scale:1.3,rotate:[71,0,0]},{side,beat})
      expect(r.error).toBeLessThan(1e-7)
      expect(yaw.error).toBeLessThan(1e-7)
      expect(r.figure.heads).toEqual(s.heads)
      expect(r.figure.build).toEqual(s.build)
      expect(r.figure.hips).toEqual(s.hips)
      expect(r.support.margin).toBeGreaterThan(0)
      expect(yaw.support.margin).toBeCloseTo(r.support.margin!*1.3/s.scale,6)
      const b=r.support.bearing
      if(beat==='wait'||beat==='listen'){
        expect(b).toBeUndefined()
        expect(r.objects.length).toBe(0)
      }else{
        expect(b?.aligned).toBe(true)
        const top=r.objects[0]!
        expect(top.at[1]+top.size[1]*top.scale/2).toBeCloseTo(b!.at[1],7)
        if(beat==='touch'){
          expect(b?.counts).toBe(false)
          expect(b?.share).toBeNull()
          expect(b?.without).toBeCloseTo(r.support.margin!,7)
        }
        if(beat==='lean'||beat==='sit'){
          expect(b?.without).toBeLessThan(0)
          const [lo,hi]=b!.share!
          expect(lo).toBeGreaterThan(0)
          expect(hi).toBeGreaterThanOrEqual(lo)
          expect(hi).toBeLessThan(1)
          expect(yaw.support.bearing!.share![0]).toBeCloseTo(lo,7)
        }
        if(beat==='push')expect(r.figure.phase).toBe('travel')
      }
    }
  })
  it('keeps the pad fixed while the hips move and rejects a stale bearing after an edit',()=>{
    const s=actor()
    const touch=forcePose(s,{beat:'touch'})
    const lean=forcePose(s,{beat:'lean',prop:false})
    expect(lean.objects).toEqual([])
    expect(dist(lean.support.bearing!.at,touch.support.bearing!.at)).toBeLessThan(1e-8)
    expect(dist(lean.figure.at,touch.figure.at)).toBeGreaterThan(.46)
    lean.figure.rightArm.reach!.target[2]-=.16
    const moved=balanceOf(figurePose(lean.figure),'both',lean.space.point)
    expect(moved.bearing?.gap).toBeGreaterThan(.15)
    expect(moved.bearing?.counts).toBe(false)
    expect(moved.bearing?.share).toBeNull()
    expect(moved.margin).toBeCloseTo(moved.bearing!.without!,7)
  })
  it('uses a feasible range for a static hold and treats edges and degenerate inputs separately',()=>{
    expect(loadRange([[0,0],[2,0]],[[0,2]],[.5,.5])).toEqual([.25,.25])
    expect(loadRange([[0,0],[2,0]],[[0,2]],[2,1])).toBeNull()
    expect(loadRange([[0,0],[2,0]],[[1,0]],[1,0])).toBeNull()
    expect(loadRange([[0,0],[2,0]],[[0,2],[2,2]],[1,0])).toEqual([0,0])
    expect(loadRange([[0,0],[2,0],[1,1]],[[1,2]],[1,1])).toEqual([0,.5])
  })
  it('traces four distinct sweeps without moving a single joint',()=>{
    const r=forcePose(actor(),{beat:'lean'})
    const curves=new Set<string>()
    for(const path of routes){
      const g=forceFlow(r.pose,path,'left')
      expect(g.route).toEqual(path)
      expect(g.upper===g.lower).toBe(path.endsWith('bow'))
      expect(g.turns.at(-1)).toEqual(r.pose.joints.leftHeel)
      expect(g.branch.length).toBeGreaterThan(5)
      curves.add(JSON.stringify(g.turns))
      const marks=turnAccents(g.turns)
      expect(marks.at(-1)?.progress).toBeCloseTo(1)
      expect(marks.some(q=>q.turn>.01)).toBe(true)
    }
    expect(curves.size).toBe(4)
    expect(forceFlow(forcePose(actor(),{beat:'sit'}).pose).destination).toBe('seat')
  })
})

describe('Force | follow the action into line, material and timing',()=>{
  it('keeps the bench interior out of the brush rim after a dense group of small details',()=>{
    // Deliberately put small, disconnected marks ahead of a large T junction.
    const mark=(x:number,y:number,w:number,h:number):P[]=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]
    const dense=Array.from({length:196},(_,i)=>mark(.003+(i%14)*.00096,.012+Math.floor(i/14)*.00096,.00032,.00032))
    const bench=[mark(-.9,-.8,.3,.8),mark(-.6,-.8,.4,.49),mark(-.6,-.31,.4,.31)]
    const loops=boundaries([...dense,...bench])
    expect(loops).toHaveLength(dense.length+1)
    const top=loops.find(poly=>poly[0]![0]<0)!
    expect(top.some(([x,y])=>x===-.6&&y===-.31)).toBe(false)
    expect(new Set(top).size).toEqual(top.length)
  })
  it('round trips an illustrated exposure and rejects invalid source controls',()=>{
    const a=actor(),shot=benchMotion(a)(79)
    const file={format:'force-study/v1',actor:a,frame:shot.frame,view:{...shot.view,shape:forceRule},request:shot.request}
    const saved=forceSource.parse(JSON.parse(JSON.stringify(file)))
    expect(drawForce(a,shot.request,shot.view)===drawForce(saved.actor,saved.request,saved.view)).toBe(true)
    expect(forceSource.safeParse({...file,view:{shape:{...forceRule,shin:'invalid'}}}).success).toBe(false)
    expect(forceSource.safeParse({...file,view:{pip:{at:[0,1,Infinity]}}}).success).toBe(false)
    expect(forceSource.safeParse({...file,frame:108}).success).toBe(false)
  })
  it('keeps the wing and shoes on the paper at the two extreme camera positions',()=>{
    for(const [azimuth,elevation] of [[12,-4],[84,24]] as const){
      const a=actor(),shot=benchMotion(a)(97)
      const svg=drawForce(a,shot.request,{...shot.view,azimuth,elevation})
      const b=new Resvg(svg,{font:{loadSystemFonts:false}}).getBBox()!
      expect(Math.min(b.x,b.y,660-b.width-b.x,880-b.height-b.y)).toBeGreaterThan(6)
    }
  })
  it('rebuilds all six drawing passes as standalone editable paths',()=>{
    for(const [i,pass] of passes.entries()){
      const out=drawForce(actor(i%2?'ama':'oru-ready'),{beat:'lean'},{pass,pip:true})
      expect(out.startsWith('<svg xmlns=')).toBe(true)
      expect(out.includes('<path')).toBe(true)
      expect(/undefined|NaN|Infinity|<image|<script|href=/i.test(out)).toBe(false)
      const small=new Resvg(out,{fitTo:{mode:'width',value:165}}).render()
      expect(small.height).toBe(220)
      expect(small.pixels.some(x=>x!==0)).toBe(true)
    }
    const a=actor(),ink=drawForce(a,{beat:'lean'})
    expect(ink===drawForce(a,{beat:'lean'},{shape:'even'})).toBe(false)
    expect(ink===drawForce(a,{beat:'lean'},{material:'leather'})).toBe(false)
  })
  it('keeps both feet and the planted wrist still until the last exposure, and releases the bird in space',()=>{
    for(const [key,side] of [['oru-ready','right'],['ama','left']] as const){
      const s=actor(key),f=benchMotion(s,{side})
      const locks:V[]=[]
      let gap=Infinity
      for(let i=0;i<timing.frames;i++){
        const {request,view,airborne}=f(i)
        const v=studyView(s,request,view)
        const j=v.pose.joints
        const planted=[j.leftHeel!,j.rightHeel!,j[side+'Wrist']!].map(v.space.point)
        if(!i)locks.push(...planted)
        expect(v.r.error).toBeLessThan(1e-6)
        expect(Math.max(...planted.map((p,j)=>dist(p,locks[j]!)))).toBeLessThan(1e-6)
        expect(airborne).toBe(i>=timing.lift)
        const pip=view.pip
        if(pip&&typeof pip==='object'&&pip.at){
          const at=v.space.point(perch(v))
          if(i===timing.lift)expect(dist(pip.at,at)).toBeLessThan(1e-6)
          else gap=Math.min(gap,pip.at[1]-at[1])
        }
      }
      expect(Number.isFinite(gap)&&gap>0).toBe(true)
      expect(()=>f(NaN)).toThrow(/finite/)
    }
  })
  it('preserves the overlap order in the six OpenToonz levels and brings the listening hand forward',()=>{
    const a=actor()
    const layers=(beat:'lean'|'listen')=>studyLayers(studyView(a,{beat},{pip:beat==='lean'}))
      .filter(([,s])=>s.length).map(([n])=>n)
    expect(layers('lean')).toEqual(['FarArm','Body','Bench','NearArm','Head','Pip'])
    expect(layers('listen').slice(-2)).toEqual(['Head','CuppedHand'])
  })
  for(const name of cast)it('leads with the ear and keeps both feet still as '+name+' raises a hand',()=>{
    for(const side of sides){
      const s=actor(name),f=listenMotion(s,{side})
      const at=(t:number)=>forcePose(s,f(t).request)
      const start=at(0),glance=at(18),end=at(61)
      const world=(v:typeof start,k:string)=>v.space.point(v.pose.joints[k]!)
      expect(dist(world(start,'nose'),world(glance,'nose'))).toBeGreaterThan(.016)
      expect(dist(world(start,side+'Wrist'),world(glance,side+'Wrist'))).toBeLessThan(.006)
      expect(dist(world(start,side+'Wrist'),world(end,side+'Wrist'))).toBeGreaterThan(1.14)
      for(const t of [0,12,24,29,34,39,44,49,55,61,77,86,95,107]){
        const result=at(t),v=result.pose
        expect(result.error).toBeLessThan(1e-6)
        expect(result.support.margin).toBeGreaterThan(0)
        for(const k of ['leftHeel','leftBall','rightHeel','rightBall'])
          expect(dist(world(start,k),world(result,k))).toBeLessThan(1e-6)
        const {joint,tip}=v.limbs[side].arm
        const palm=handFrame(result.figure,v,side)
        const bend=dot(norm(sub(palm.point([0,1,0]),tip)),norm(sub(tip,joint)))
        expect(bend).toBeGreaterThan(Math.cos(47*Math.PI/180))
      }
    }
  })
  it('uses a crossover between opposed bows, supports a change of lead, and avoids a rigid midpoint',()=>{
    const a=crossing(.5),b=crossing(.5,'pelvis')
    expect(a.ribs*a.pelvis).toBeLessThan(0)
    expect([a.ribs,a.pelvis]).toEqual([b.pelvis,b.ribs])
    expect(crossing(0)).toEqual({ribs:1,pelvis:1})
    expect(crossing(1)).toEqual({ribs:-1,pelvis:-1})
    expect(()=>crossing(.5,'ribs',1)).toThrow()
  })
  it('uses material stiffness, animal foot contact and a delayed wing tip',()=>{
    expect(drapeAtBend(0,'soft',5,1).folds).toHaveLength(0)
    expect(drapeAtBend(120,'soft',5,1).folds.length).toBeGreaterThan(drapeAtBend(120,'leather',5,1).folds.length)
    const legs=(['whole','toe','hoof'] as const).map(k=>animalLeg(k))
    expect(new Set(legs.map(q=>q[4]![1])).size).toBe(1)
    expect(legs[0]![2]![1]).toBeLessThan(legs[1]![2]![1])
    expect(legs[1]![2]![1]).toBeLessThan(legs[2]![2]![1])
    const w=wingStroke(.14,1),lead=wingStroke(.14,1,0)
    expect(w.wrist).toEqual(lead.wrist)
    expect(w.fingers[0]!.end).not.toEqual(lead.fingers[0]!.end)
    expect(dist(w.wrist,wingStroke(1.14).wrist)).toBeLessThan(1e-6)
  })
  it('matches the frozen policy and reports the losses on separate printed pages',()=>{
    expect(forceRule).toEqual(freeze.policy)
    expect(forceRule).toEqual(results.policy)
    const pages=new Set([...data.train,...data.validation].map(row=>row[0]))
    expect(holdout.test.every(row=>!pages.has(row[0]))).toBe(true)
    expect(data.train.every(row=>!data.validation.some(e=>row[0]===e[0]))).toBe(true)
    for(const [path,sum] of Object.entries(freeze.code)){
      const buf=readFileSync(new URL('../examples/force/'+path,import.meta.url))
      expect(createHash('sha256').update(buf).digest('hex')).toEqual(sum)
    }
    const stats=holdout.test.map(row=>{
      const part=String(row[1]).startsWith('leg')?'shin':'forearm'
      const errors=[evenShape,forceRule].map(rule=>{
        const strokes=contourStops(part,rule)
        const truth=[row[2],row[3]] as number[][]
        return strokes.flatMap((edge,i)=>edge.map((x,j)=>Math.abs(x-truth[i]![j]!))).reduce((a,b)=>a+b,0)/6
      })
      return {before:errors[0]!,after:errors[1]!}
    })
    expect(stats.filter(e=>e.before<e.after).length).toBe(results.test.losses)
    expect(stats.reduce((a,b)=>a+b.before,0)/stats.length).toBeCloseTo(results.test.first.mae,6)
    expect(stats.reduce((a,b)=>a+b.after,0)/stats.length).toBeCloseTo(results.test.selected.mae,6)
    expect(results.test.first.hard).toBe(results.test.selected.hard)
  })
  it('transfers the stronger stroke to either edge while keeping the joint widths and shortening the bow in depth',()=>{
    expect(contourAt('shin',forceRule,.5)[0]).toBeGreaterThan(contourAt('shin',forceRule,.5)[1])
    for(const side of [-1,1] as const){
      const edge=blockLimb([0,0],[0,20],2,1,'shin',side,forceRule)
      const hidden=blockLimb([0,0],[0,20],2,1,'shin',side,forceRule,0)
      expect(edge.bow(0)).toEqual([-side*2,0])
      expect(edge.firm(1)).toEqual([side,20])
      expect(Math.abs(edge.bow(.5)[0])).toBeGreaterThan(Math.abs(edge.firm(.5)[0]))
      expect(Math.abs(hidden.bow(.5)[0])).toBeCloseTo(1.5,7)
    }
  })
})

describe('Force | compare rest proportions while preserving the actor',()=>{
  const ref={forearmShare:.49632114384167814,shinShare:.5082052337851982}
  it('takes distances across each anatomical segment and ignores twist bones',()=>{
    const rig:Record<string,unknown>={}
    for(const side of ['L','R']){
      const m=side==='L'?1:-1
      for(const [name,id,point] of [
          ['upperarm01','shoulder',[m,4,0]],['lowerarm01','elbow',[4*m,4,0]],['wrist','hand',[4*m,4,2]],
          ['upperleg01','upper-leg',[m,3,0]],['lowerleg01','knee',[m,0,0]],['foot','ankle',[m,0,4]],
        ] as const){
        rig[name+'.'+side]={head:{strategy:'CUBE',cube_name:'joint-'+side.toLowerCase()+'-'+id,default_position:point}}
      }
      rig['upperarm02.'+side]={head:{strategy:'MEAN',default_position:[m,45,3]}}
    }
    expect(measureMPFB(rig)).toEqual({forearmShare:2/5,shinShare:4/7})
    delete rig['foot.R']
    expect(()=>measureMPFB(rig)).toThrow(/ankle/)
    expect(()=>measureSegments({shoulder:[0,0,0],elbow:[0,0,0],wrist:[1,0,1],
      hip:[0,0,0],knee:[0,0,1],ankle:[0,0,2]})).toThrow(/coincide/)
  })
  it('retains the original total lengths and rejects unusable fractions',()=>{
    for(const bad of [{},{shinShare:0},{forearmShare:1},{forearmShare:-.3},{upperArm:.44},{forearmShare:NaN}]){
      expect(segmentSpec.safeParse(bad).success).toBe(false)
    }
    for(const id of cast){
      const a=actor(id)
      const old=segmentLengths(a),next=segmentLengths({...a,segments:ref})
      expect(old.upperArm).toBe(a.heads*.178)
      expect(old.forearm).toBe(a.heads*.149)
      expect(old.shin).toBe((a.heads/2-.255*a.footSize)*.49)
      expect(old.upperArm+old.forearm).toBeCloseTo(next.upperArm+next.forearm,12)
      expect(old.thigh+old.shin).toBeCloseTo(next.thigh+next.shin,12)
      expect(segmentLengths({...a,segments:{forearmShare:.49}}).thigh).toBe(old.thigh)
    }
  })
  it('refits the elbow and knee in space and keeps the shared target on both sides',()=>{
    for(const id of cast)for(const side of sides)for(const beat of ['listen','lean','sit'] as const){
      const a=actor(id),b={...a,segments:ref}
      const orig=forcePose(a,{beat,side}),fit=forcePose(b,{beat,side})
      expect(fit.error).toBeLessThan(1e-6)
      const link=fit.pose.limbs[side]
      const f=(chain:typeof link.arm)=>{
        const tail=dist(chain.joint,chain.tip)
        return tail/(tail+dist(chain.root,chain.joint))
      }
      expect(f(link.arm)).toBeCloseTo(ref.forearmShare,10)
      expect(f(link.leg)).toBeCloseTo(ref.shinShare,10)
      expect(dist(link.arm.joint,orig.pose.limbs[side].arm.joint)).toBeGreaterThan(.01)
      if(beat==='lean'){
        expect(fit.support.bearing?.aligned).toBe(true)
        expect(dist(fit.space.point(link.arm.tip),orig.space.point(orig.pose.limbs[side].arm.tip))).toBeLessThan(1e-7)
      }
      expect(a.segments).toBeUndefined()
    }
  })
  it('round trips a measured reference in both the native plan and the drawing source',()=>{
    const source=example('ama').plan,subject={...actor('ama'),segments:ref}
    const result=performDrawing({...source,items:[subject]},{actor:subject.id,force:{beat:'listen'}})
    expect(figureItem.parse(result.plan.items[0]).segments).toEqual(ref)
    const v=forceSource.parse({format:'force-study/v1',actor:subject,request:{beat:'listen'},view:{pass:'ink'}})
    expect(v.actor.segments).toEqual(ref)
    expect(drawForce(v.actor,v.request,v.view)).not.toBe(drawForce(actor('ama'),v.request,v.view))
  })
})
