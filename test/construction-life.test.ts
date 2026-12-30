import {describe,it,expect} from 'vitest'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {Resvg} from '@resvg/resvg-js'
import {lifeSource,lifeCommand,listLife} from '../src/tools/life-cli'
import {
  lifeCues,lifeDrawing,lifeEdges,lifeMarks,lifeStage,lifeSvg,marksSchema,lifeOverlay,
  directLifePose,editLifePose,lifeVolume,lifeCard,type LifeInput,
} from '../src/construction'
import {links} from '../src/construction/life/cues'
import {dist,sub,dot} from '../src/construction/space'
import {shot,photos,keys,sourceKey,type Frame} from '../examples/life/poses.mts'
import {last} from '../src/construction/life/last'
import {estimate} from '../src/construction/life/volume'
import measurements from '../examples/life/measurements.json'
import split from '../examples/life/split.json'
import transfer from '../examples/life/transfer.json'
import scores from '../examples/life/results.json'
import again from '../examples/life/transfer-results.json'
import lock from '../examples/life/freeze.json'
import shapes from '../examples/life/form/locked.json'
import shapeScores from '../examples/life/form/scores.json'
const read=(name:string)=>readFileSync(resolve(name),'utf8')
const hash=(file:string)=>createHash('sha256').update(read(file)).digest('hex')
const average=(xs:number[])=>xs.reduce((x,y)=>x+y,0)/xs.length
const ref=(body:Frame,n:number)=>marksSchema.parse(measurements[sourceKey(body,n) as keyof typeof measurements])
describe('MakeHuman natural pose study',()=>{
  it('keeps the fitted files tied to both SkillOpt selections',()=>{
    expect(hash('src/construction/life/selected.json')).toBe(lock.files['selected.json'])
    expect(hash('src/construction/life/volume.json')).toBe(shapes.files['volume.json'])
    expect(hash('examples/life/selected.md')).toBe(lock.files['run/best_skill.md'])
    expect(hash('examples/life/form/selected.md')).toBe(shapes.files['run/best_skill.md'])
    expect(lock.trainingSteps.length).toBe(95)
    expect(shapes.trials.length).toBe(35)
  })
  it('keeps observations out of the cue schema',()=>{
    const {pose}=shot('oru',1)
    const leak={...pose.points,leftElbow:[1,2,3]}
    expect(lifeCues.safeParse({...pose,points:leak}).success).toBe(false)
    expect(lifeCues.safeParse({...pose,truth:ref('oru',1)}).success).toBe(false)
    const copy=structuredClone(pose)
    copy.points.leftWrist=copy.points.leftShoulder!
    expect(lifeCues.safeParse(copy).success).toBe(false)
    expect(lifeDrawing.safeParse({...shot('ama',4),actor:'<image/>'}).success).toBe(false)
    expect(lifeDrawing.safeParse({...shot('ama',4),azimuth:Infinity}).success).toBe(false)
  })
  it('holds out pose files, body presets and camera headings',()=>{
    expect(keys.length).toBe(64)
    expect(Object.keys(measurements)).toHaveLength(256)
    const {train,validation,test}=split.splits
    for(const a of [test,transfer])for(const b of [train,validation]){
      expect(a.poses.some(k=>b.poses.includes(k))).toBe(false)
      expect(a.bodies.some(k=>b.bodies.includes(k))).toBe(false)
      expect(a.cameras.some(([x])=>b.cameras.some(([y])=>x===y))).toBe(false)
    }
    expect(test.poses.some(k=>transfer.poses.includes(k))).toBe(false)
    expect(new Set([...test.cameras,...transfer.cameras].map(c=>c[0])).size).toBe(14)
  })
  it('changes the bend in 3D while preserving source, targets and framing',()=>{
    const input=shot('oru',1)
    const saved=JSON.stringify(input)
    const seen=['prior','basic','trained'].map(method=>lifeStage({...input,method:method as LifeInput['method']}))
    const v=seen[2]!
    for(const w of seen){
      expect(w.zoom).toBe(v.zoom)
      expect(w.center).toEqual(v.center)
      for(const key of links){
        const q=w.limbs[key]
        expect(q.c).toEqual(v.limbs[key].c)
        expect(dist(q.a,q.b)).toBeCloseTo(q.upper,6)
        expect(dist(q.c,q.b)).toBeCloseTo(q.lower,4)
      }
    }
    expect(dist(seen[0]!.limbs.rightLeg.b,v.limbs.rightLeg.b)).toBeGreaterThan(.24)
    expect(JSON.stringify(input)).toBe(saved)
  })
  it('preserves an anatomical side while the near side and the projected edges change',()=>{
    const input=shot('ama',4)
    const v=lifeStage({...input,azimuth:-55}),b=lifeStage({...input,azimuth:55})
    expect(v.joints).toEqual(b.joints)
    expect(v.measure).toEqual(b.measure)
    expect(v.depth(sub(v.get('leftHip'),v.get('rightHip')))).toBeLessThan(0)
    expect(b.depth(sub(b.get('leftHip'),b.get('rightHip')))).toBeGreaterThan(0)
    expect(lifeEdges(v,'leftArm')(1,.25)).not.toEqual(lifeEdges(b,'leftArm')(1,.25))
    for(const k of links)expect(dot(v.eye,v.limbs[k].section.normal)).toBeCloseTo(0,6)
  })
  it('uses the body, not the costume, to infer rest thickness',()=>{
    const o=shot('oru',2),a=shot('ama',2)
    const tall=shot('oru',2,4,{},'tall')
    expect(lifeStage({...a,actor:'oru'}).measure).toEqual(lifeVolume(a.pose))
    expect(lifeVolume(a.pose).hips.width).toBeGreaterThan(lifeVolume(o.pose).hips.width)
    expect(lifeVolume(tall.pose).thigh).toBeLessThan(lifeVolume(o.pose).thigh)
    expect(estimate(lifeCard(o.pose)).limbs).toHaveLength(4)
    expect(()=>estimate([1,2])).toThrow()
    expect(shapeScores.count).toBe(24)
    expect(shapeScores.summary.all.selected).toBeLessThan(shapeScores.summary.all.lengths)
  })
  it('preserves the contact plane for a supported pair of shoes',()=>{
    const v=lifeStage(shot('oru',2))
    const a=last(v,'left'),b=last(v,'right')
    expect(a.planted&&b.planted).toBe(true)
    expect(a.base[1]).toBeCloseTo(b.base[1],7)
    expect(a.z[1]).toBeCloseTo(0,8)
    expect(last(lifeStage(shot('oru',1)),'right').planted).toBe(false)
  })
  it('creates a new action, keeps held fingers and toes fixed and leaves the original alone',()=>{
    const {pose}=shot('ama',2)
    const prior=JSON.stringify(pose)
    const result=editLifePose(pose,[{part:'body',by:[.04,-.07,.04],hold:['leftFoot','rightFoot','leftHand']},
      {part:'chest',turn:[14,-6,0],hold:['leftHand']},{part:'rightHand',turn:[2,-12,5]}])
    for(const k of ['leftToe','rightBig','leftAnkle','leftLittle','leftF51','leftThumb','leftWrist']){
      expect(result.points[k]).toEqual(pose.points[k])
    }
    expect(result.points.rightShoulder).not.toEqual(pose.points.rightShoulder)
    const span=(p:typeof pose)=>dist(p.points.rightF13!,p.points.rightWrist!)
    expect(span(result)).toBeCloseTo(span(pose),8)
    expect(JSON.stringify(pose)).toEqual(prior)
    expect(()=>editLifePose(pose,[{part:'head',by:[0,1,0]}])).toThrow()
  })
  it('projects the 24 visible guide stations independently of the numerical scorer',()=>{
    for(const [body,n,slot] of [['oru',1,2],['ama',9,4],['compact',24,3],['tall',44,0]] as const){
      const row=(n<17?scores:again).rows.find(x=>x.actor===body&&x.pose===keys[n]&&String(x.camera)===String(photos(keys[n]!)[slot]))!
      const observation=ref(body,n)
      for(const method of ['trained','prior','basic'] as const){
        const v=lifeStage(shot('oru',n,slot,{method},body))
        const measures=links.map(k=>lifeMarks(v,observation,slot,k))
        const field=row.values[method==='trained'?'selected':method]
        expect(average(measures.flatMap(x=>x.compare.map(y=>y.distance)))/7.4).toBeCloseTo(field.edge,6)
        expect(average(measures.map(x=>x.joint))/7.4).toBeCloseTo(field.joint,6)
        expect(lifeOverlay(v,observation,slot)).toContain('measurement-overlay')
      }
    }
  })
  it('reports the limits of the method, including losses against the simpler fit',()=>{
    for(const run of [scores,again]){
      expect(run.rows).toHaveLength(run.summary.count)
      expect(run.rows.filter(r=>r.values.selected.edge<r.values.basic.edge)).toHaveLength(run.summary.betterThanBasic)
      expect(run.rows.filter(r=>r.values.selected.edge<r.values.prior.edge)).toHaveLength(run.summary.better)
      expect(average(run.rows.map(r=>r.values.selected.edge))).toBeCloseTo(run.summary.selected.edge,7)
      expect(run.summary.betterThanBasic).toBeLessThan(run.rows.length)
    }
    expect(scores.summary.selected.elbow).toBeGreaterThan(scores.summary.basic.elbow)
    expect(again.summary.selected.elbow).toBeLessThan(again.summary.basic.elbow)
  })
  it('draws every action, rear angles, both characters and all five passes',()=>{
    for(const [i] of keys.entries())for(const actor of ['ama','oru'] as const){
      const svg=lifeSvg(shot(actor,i,i%7))
      expect(svg).not.toMatch(/NaN|undefined|Infinity|<filter|<image|<script/)
      expect(svg).toContain('data-part="left-hand"')
      expect(svg).toContain('data-part="right-boot"')
    }
    const frames=['structure','lines','ink','color','silhouette'].map(pass=>{
      const svg=lifeSvg(shot('oru',1,2,{pass:pass as AimPass}))
      const pic=new Resvg(svg,{fitTo:{mode:'width',value:150},font:{loadSystemFonts:false}}).render()
      expect(pic.width).toBe(150)
      return createHash('sha256').update(pic.pixels).digest('hex')
    })
    expect(new Set(frames).size).toBe(5)
    expect(lifeSvg(shot('ama',2,0))).toContain('data-part="nape"')
  },20000)
  it('fits new targets in 3D and retains both planted feet during a weight shift',()=>{
    const base=shot('ama',2,4),{pose}=base
    const edits={body:{by:[.22,-.18,.047]},head:{turn:[-14,2,0]},leftHand:{by:[6,4,1]}} as const
    const directed=directLifePose(pose,JSON.parse(JSON.stringify(edits)))
    expect(directed.limited).toContain('leftHand')
    expect(directed.pose).toEqual(editLifePose(pose,directed.moves))
    const v=lifeStage({...base,pose:directed.pose})
    expect(v.limbs.leftArm.chain.residual).toBeLessThan(.0001)
    for(const s of ['left','right']){
      for(const key of ['Ankle','Toe','Big','Little']){
        expect(dist(directed.pose.points[s+key]!,pose.points[s+key]!)).toBeLessThan(.00001)
      }
    }
    const locked=directLifePose(pose,{body:{by:[0,5,0]}})
    expect(locked.limited).toContain('body')
    const lifted=lifeStage({...base,pose:locked.pose})
    for(const q of ['leftLeg','rightLeg'] as const)expect(lifted.limbs[q].chain.residual)
      .toBeLessThan(lifeStage(base).limbs[q].chain.residual+1e-6)
    const cmd=lifeSource('ama',{out:'example',pose:'standing04',view:'5',direct:JSON.stringify(edits)})
    expect(cmd.input.pose).toEqual(directed.pose)
    expect(cmd.index).toEqual(-1)
    expect(()=>lifeSource('ama',{out:'example',move:'[]',direct:'{}'})).toThrow()
  })
  it('places the chair back and scarf on the visible side on a reverse angle',()=>{
    for(const i of [0,4]){
      const chair=lifeSvg(shot('ama',9,i)),runner=lifeSvg(shot('oru',1,i))
      for(const [svg,part] of [[chair,'backrest'],[runner,'ribbons']] as const){
        const z=svg.indexOf('data-part="'+part+'"'),j=svg.indexOf('data-part="jacket"')
        expect(z).toBeGreaterThan(0)
        expect(j).toBeGreaterThan(0)
        expect(z>j).toBe(i===0)
      }
    }
  })
  it('keeps the chair, bench, stool, pelvis, knot and scarf in the frame at steep angles',()=>{
    for(const [actor,body,id,azimuth,elevation] of [
      ['oru','tall',5,-1,-45],['ama','ama',7,163,33],['oru','tall',1,13,33],
      ['ama','ama',51,-147.66,13],['ama','ama',46,-20.76,-60],['ama','ama',8,178,60],['ama','ama',63,88,60],['ama','oru',4,-166,49],['ama','tall',9,-168,23]
    ] as const){
      const job=shot(actor,id,0,{azimuth,elevation,...([8,46,51].includes(id)?{width:1112,height:602}:{})},body)
      const view=lifeStage(job)
      for(const method of ['trained','prior','basic'] as const){
        const q={...job,method},v=lifeStage(q)
        expect([v.center,v.zoom]).toEqual([view.center,view.zoom])
        const {x,y,width,height}=new Resvg(lifeSvg(q),{font:{loadSystemFonts:false}}).getBBox()!
        expect(Math.min(x,y,v.job.width-x-width,v.job.height-y-height)).toBeGreaterThan(2)
      }
    }
  })
  it('replays portable recipes and only scores measured catalog views',()=>{
    const parent=mkdtempSync(resolve(tmpdir(),'life-study-'))
    try{
      const out=resolve(parent,'first')
      expect(listLife().length).toBe(64)
      lifeCommand('ama',{out,pose:'Tea break',view:'5',compare:'true'})
      const file=(n:string)=>read(resolve(out,n))
      expect(file('drawing.svg')).toBe(file('trained.svg'))
      expect(JSON.parse(file('report.json')).scores.trained.edge).toBeCloseTo(.629868,5)
      expect(()=>lifeCommand('ama',{out})).toThrow(/new folder/)
      const source=resolve(out,'source.json')
      const again=resolve(parent,'second')
      lifeCommand('',{source,out:again})
      expect(read(resolve(again,'drawing.svg'))).toBe(file('drawing.svg'))
      const input=lifeSource('ama',{out,pose:'Tea break',azimuth:'123'})
      expect(input.index).toBe(-1)
      const custom=lifeSource('oru',{out,cues:resolve(out,'pose.json')})
      expect(custom.id).toBeUndefined()
      expect(lifeSource('ama',{out,move:'[{"part":"head","turn":[13,0,0]}]'}).index).toBe(-1)
      expect(lifeSource('ama',{out,poles:'{"leftArm":[1,0,1]}'}).index).toBe(-1)
      expect(()=>lifeSource('oru',{out,view:'8'})).toThrow()
      expect(()=>lifeSource('ama',{out,view:'2',azimuth:'1'})).toThrow()
    }finally{rmSync(parent,{recursive:true,force:true})}
  })
})
type AimPass=NonNullable<LifeInput['pass']>
