import {describe,expect,it} from 'vitest'
import {createHash} from 'node:crypto'
import {compileToSvg} from '../src/compile/resolve'
import {xmlToDocument} from '../src/ir/xml'
import {makeTools} from '../src/agent/tools'
import {DesignStore} from '../src/agent/store'
import {studySource,planSchema} from '../src/construction/source'
import {figureItem} from '../src/construction/pose'
import {dist,frame} from '../src/construction/space'
import {
  example,constructDrawing,studyAction,studyGesture,camera,figurePose,lessons,lesson,locator,exercise,
  findDrawingMethods,drawingStage,drawingStages,loadedStrokes,inkPolicy,spotInk,prepareDrawing,actionPolicy,
  rankVolumes,actionRequest,type ConstructionPlan,
} from '../src/construction'

const plan:ConstructionPlan={items:[{type:'figure',id:'ace',phase:'airborne',support:'none',forward:19,twist:5,
   leftArm:{spread:29,swing:48,bend:38},rightArm:{swing:-22,spread:34,bend:56},leftLeg:{swing:-12,bend:31},
   rightLeg:{swing:45,bend:41},face:{hair:'crop'}}],camera:{azimuth:45,elevation:12,distance:20}}
const sha=(s:string)=>createHash('sha256').update(s).digest('hex')
describe('Construction | drawing direction',()=>{
 it('keeps the sources separate and exercises specific stages',()=>{
    const cards=lessons.filter(l=>l.book==='M')
    expect(cards).toHaveLength(52)
    expect(locator(lesson('push-run')).printed).toBe('64')
    for(const card of cards){
        for(const id of card.buildsOn!)expect(lesson(id).book).not.toBe('M')
        if(card.stage)expect(exercise(card).layers).toBeDefined()
    }
    for(const [q,id] of [['M61','push-run'],['M page 147','reduction-proof'],['spot the blacks','spot-blacks'],
       ['my fingers overlap a boot','air-gaps'],['line of action','central-sweep'],['5 eye widths','eye-units']] as const)
        expect(findDrawingMethods(q)[0]?.id,q).toBe(id)
    expect(findDrawingMethods('M: pose').every(m=>m.book==='M')).toBe(true)
    expect(findDrawingMethods('M158')).toEqual([])
    expect(planSchema('action')).toHaveProperty('properties.intent')
    expect(planSchema('spot')).toHaveProperty('properties.pass')
 })
 it('chooses complete three-dimensional alternatives without stretching, shearing, moving the camera or mutating the input',()=>{
    const before=JSON.stringify(plan)
    const q=studyAction(plan,{intent:'drive',lead:'left'})
    expect(JSON.stringify(plan)).toBe(before)
    expect(q.policy).toEqual(actionPolicy)
    expect(q.alternatives).toHaveLength(13)
    expect(q.after.angle).toBeGreaterThan(q.before.angle+10)
    expect(q.plan.camera).toEqual(plan.camera)
    const after=studyAction(plan,{intent:'drive',take:q.selected,lead:'left'})
    expect(after.plan).toEqual(q.plan)
    for(const [i,s] of q.after.segments.entries())expect(s.world).toBeCloseTo(q.before.segments[i]!.world,9)
    const frozen=studyAction(plan,{intent:'drive',strength:0})
    expect(frozen.selected).toBe('original')
    expect(frozen.plan).toEqual(plan)
    const a=figureItem.parse(plan.items[0]),rolled=studyGesture(a,camera({...plan.camera,roll:41}))
    expect(rolled.angle).toBeCloseTo(q.before.angle,9)
    expect(q.alternatives.flatMap(a=>[...a.visibility,...a.open]).every(v=>v>=0&&v<=1)).toBe(true)
    expect(rankVolumes([])).toEqual([])
 })
 it('keeps the authored shoe plant and preserves all four costume checks when a wrist is freed',()=>{
    const run=example('run').plan
    const before=figurePose(figureItem.parse(run.items[0]))
    const locked=studyAction(run,{intent:'drive'})
    expect(locked.selected).toBe('original')
    expect(locked.skipped.length).toBe(12)
    const q=studyAction(run,{intent:'drive',carryWrist:'both'})
    expect(q.selected).not.toBe('original')
    const f=figureItem.parse(q.plan.items[0]),p=figurePose(f)
    expect(dist(before.joints.leftBall!,p.joints.leftBall!)).toBeLessThan(1e-7)
    const checks=prepareDrawing(q.plan).board.report.checks
    expect(checks).toHaveLength(4)
    expect(checks.every(c=>c.within)).toBe(true)
 },30000)
 it('honors explicit checks, finger holds and ambiguous actors',()=>{
    const checked:ConstructionPlan={...plan,checks:[{id:'nose-height',kind:'offset',from:'ace/pelvis',to:'ace/skull',axis:[0,1,0],min:2.99}]}
    const source=figurePose(figureItem.parse(checked.items[0]))
    checked.checks![0]!.min=source.joints.skull![1]-.0001
    expect(studyAction(checked,{intent:'drive'}).selected).toBe('original')
    const held:ConstructionPlan={...plan,items:[{...figureItem.parse(plan.items[0]),leftArm:{hand:{grasp:{radius:.12}}}}]}
    const h=studyAction(held,{intent:'drive',carryWrist:'both'})
    expect(h.skipped.some(s=>s.why==='touch')).toBe(true)
    expect(h.selected).toBe('original')
    expect(()=>studyAction(example('stature').plan,{intent:'drive'})).toThrow(/one figure/)
    expect(()=>studyAction(plan,{intent:'drive',take:'other'})).toThrow(/unavailable/)
    expect(()=>actionRequest.parse({intent:'drive',strength:2})).toThrow()
 })
 it('lowers the basin of a wider stance and keeps both heels at their original world heights',()=>{
   const a:ConstructionPlan={items:[{type:'figure',id:'steady',support:'both',scale:1.35,at:[0,3,0],phase:'held'}],camera:{azimuth:27,distance:25}}
   const q=studyAction(a,{intent:'brace'})
   expect(q.after.spread).toBeGreaterThan(q.before.spread)
   function heel(input:ConstructionPlan,key:string){
     const f=figureItem.parse(input.items[0])
     return frame(f.at,f.rotate,f.scale).point(figurePose(f).joints[key]!)[1]
   }
   for(const k of ['leftHeel','rightHeel'])expect(heel(q.plan,k)).toBeCloseTo(heel(a,k),6)
 })
 it('lets the artist compare the true length with the projected length and see unequal eye intervals',()=>{
   const q=drawingStage(plan,'depth')
   const {board}=prepareDrawing(q)
   const c=board.report.controls.ace!
   expect(c['depth-study']).toHaveLength(8)
   const face=drawingStage(example('face').plan,'face-map')
   const part=prepareDrawing(face).board.report.controls[face.items[0]!.id]!
   const ruler=part['face-ruler'] as {intervals:number[];triangle:number[][]}
   expect(ruler.intervals).toHaveLength(5)
   expect(Math.max(...ruler.intervals)-Math.min(...ruler.intervals)).toBeGreaterThan(.003)
   expect(ruler.triangle).toHaveLength(3)
   expect(()=>drawingStage(example('wheel').plan,'sweep')).toThrow(/figure/)
 })
 it('does not restart the taper after a foreground interruption',()=>{
   const a=loadedStrokes([[0,0],[1,0]],[[[0,0],[.25,0]],[[.75,0],[1,0]]],2,[0,1])
   expect(a[0]![1]![1]).toBeCloseTo(.25,10)
   expect(a[1]![0]![1]).toBeCloseTo(.75,10)
   const full=loadedStrokes([[0,0],[1,0]],[[[0,0],[1,0]]],2,[0,1,0])
   expect(full[0]).toHaveLength(6)
   expect(full[0]![1]).toEqual([.5,1])
   expect(()=>loadedStrokes([[0,0],[1,0]],[],1,[0,0])).toThrow()
   expect(()=>constructDrawing({items:[{type:'stroke',id:'s',points:[[0,0,0],[1,1,0]],load:[0,1],closed:true}]})).toThrow(/open/)
 })
 it('keeps every step editable and gives distinct ink outputs without image slots',()=>{
   const first=JSON.stringify(plan),hashes=new Set<string>()
   for(const step of drawingStages){
      const built=drawingStage(plan,step)
      const xml=studySource(built,'sketch').xml
      const doc=xmlToDocument(xml)
      const {svg,warnings}=compileToSvg(doc)
      expect(warnings,step).toEqual([])
      expect(svg).toMatch(/<path/)
      expect(svg).not.toMatch(/NaN|Infinity|<filter|<image|<script|foreignObject/i)
      hashes.add(sha(svg))
   }
   expect(hashes.size).toBe(drawingStages.length)
   expect(JSON.stringify(plan)).toEqual(first)
   expect(spotInk()).toMatchObject(inkPolicy)
   expect(()=>spotInk({key:[0,0,0]})).toThrow()
   expect(()=>spotInk({assign:[{id:'*',tone:'paper'}]})).toThrow()
   expect(()=>spotInk({feather:'smear' as never})).toThrow()
 },40000)
 it('can prepare a selected draft through the agent and reopen its exact stage',async()=>{
   const store=new DesignStore()
   const tool=makeTools(store,{vision:true,mode:'illustration'}).find(t=>t.name==='drawing_method')!
   const {content}=await tool.execute('proof',{action:'prepare',plan:JSON.stringify(plan),elementId:'proof',
     pose:'{"intent":"drive","lead":"left"}',step:'depth',framing:'fit'},undefined,undefined,{} as never)
   const block=content[0]!
   if(block.type!=='text')throw Error('No drawing result')
   const data=JSON.parse(block.text)
   expect(data.element).toContain('<Study ')
   expect(data.element).toContain('depth')
   expect(data.pose.selected).toBe(studyAction(plan,{intent:'drive',lead:'left'}).selected)
   expect(data.step).toBe('depth')
   expect(store.current).toBeUndefined()
 })
})
