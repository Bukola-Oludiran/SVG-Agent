import {describe,expect,it} from 'vitest'
import {compileToSvg} from '../src/compile/resolve'
import {constructDrawing,finishDrawing,finishSpec,prepareDrawing,weightPolicy,tonePolicy,strongCast,
  type ConstructionPlan,type FinishRequest} from '../src/construction'
import {loadedStrokes} from '../src/construction/brush'
import {outlineLoad} from '../src/construction/line-weight'
import {renderBoard} from '../src/construction/render'
import {type P,type V} from '../src/construction/space'
import {handPressure} from '../src/construction/hand-lines'
import {guard} from '../src/construction/shadow-rule'

function sample(projection:'orthographic'|'perspective'='orthographic'):ConstructionPlan {
  return {camera:{projection,span:5,distance:8,fov:38,elevation:0,azimuth:0},
    ink:'#191724',paper:'#ffffff',items:[
      {type:'solid',id:'screen',shape:'box',size:[4,3,.08]},
      {type:'solid',id:'tile',shape:'box',size:[.32,.32,.096],at:[0,0,1.04]},
    ]}
}
const svg=(plan:ConstructionPlan,finish:FinishRequest)=>
  compileToSvg(constructDrawing(finishDrawing(plan,finish)).document).svg

describe('Construction | pressure and shadow projection',()=>{
  it('keeps the pen loaded through an interruption',()=>{
    const runs:P[][]=[[[-1,0],[-.1,0]],[[.1,0],[1,0]]]
    const [a,b]=loadedStrokes([[-1,0],[1,0]],runs,.01,[.07,1,.07])
    const radius=(q:P[],edge:number)=>Math.max(...q.filter(p=>Math.abs(p[0]-edge)<1e-6).map(p=>Math.abs(p[1])))
    expect(radius(a!,-.1)).toBeGreaterThan(radius(a!,-1)*5)
    expect(radius(a!,-.1)).toBeCloseTo(radius(b!,.1),7)
    expect(radius(b!,.1)).toBeGreaterThan(radius(b!,1)*5)
    expect(outlineLoad(weightPolicy.outside,1,0,-1,0)).toBeGreaterThan(outlineLoad(weightPolicy.outside,1,0,1,0))
  })
  for(const lens of ['orthographic','perspective'] as const)for(const side of [-1,1] as const){
    it('moves the occluder across the screen in '+lens+' light '+side,()=>{
      const {board}=prepareDrawing(finishDrawing(sample(lens),{key:[side,0,1],mode:'cast'}))
      const pts:V[]=[]
      const depth=board.cam.depth([0,0,.04])
      renderBoard(board,'',undefined,r=>{
        if(r.face.owner==='screen')for(const q of r.cast)for(const p of q)pts.push(board.cam.atDepth(p,depth))
      })
      // A tile 0.32 wide, 0.096 deep, one unit off the face of the
      // receiver. With a 45 degree key its cast span is 0.416.
      expect(pts.length).toBeGreaterThan(3)
      const x=pts.map(v=>v[0]*-side),y=pts.map(v=>v[1])
      expect(Math.min(...x)).toBeCloseTo(.792,6)
      expect(Math.max(...x)).toBeCloseTo(1.208,6)
      expect(Math.min(...y)).toBeCloseTo(-.16,6)
      expect(Math.max(...y)).toBeCloseTo(.16,6)
    })
  }
  it('separates form, cast and line, and preserves each paper white',()=>{
    const model=sample()
    const box=model.items[1]!
    if(box.type!=='solid')throw Error()
    box.shape='sphere';box.size=[.73,.73,.73]
    const variants=(['line','form','cast','both'] as const).map(mode=>svg(model,{mode,key:[.94,.19,1]}))
    expect(new Set(variants).size).toBe(4)
    for(const result of variants){
      expect(result).not.toMatch(/NaN|Infinity|<filter|<image|Gradient|<script|foreignObject/)
      expect(result).toContain('outer-brush')
    }
    expect(guard('oru-left-eye-globe')).toBe(true)
    expect(guard('ama-teeth-lower')).toBe(true)
    expect(guard('ama-eyelid')).toBe(false)
    expect(svg(model,{amount:0})).toEqual(svg(model,{mode:'line'}))
  })
  it('can deepen a cast shadow without changing the pen or form tones',()=>{
    const model=sample('perspective')
    const box=model.items[1]!
    if(box.type!=='solid')throw Error()
    box.shape='sphere';box.size=[.76,.76,.76]
    const key:V=[.86,.2,1]
    for(const mode of ['line','form'] as const){
      expect(svg(model,{key,mode,recipe:strongCast})).toEqual(svg(model,{key,mode}))
    }
    const soft=svg(model,{key,mode:'both'}),dark=svg(model,{key,mode:'both',recipe:strongCast})
    expect(dark).not.toEqual(soft)
    expect(strongCast).toEqual({...tonePolicy,cast:'dark'})
    const pen=(s:string)=>s.match(/<path [^>]*fill="#191724"[^>]*>/g)
    expect(pen(soft)?.length).toBeGreaterThan(0)
    expect(pen(dark)).toEqual(pen(soft))
  })
  it('reserves paper over the floor shadow and rejects lights below the floor',()=>{
    const s=sample()
    s.camera={...s.camera,elevation:19}
    const out=svg(s,{mode:'both',key:[-.35,1,.71],floor:'auto'})
    expect(out).toContain('ground-shadow')
    expect(out.indexOf('ground-reserve')).toBeGreaterThan(out.indexOf('ground-shadow'))
    expect(svg(s,{mode:'form'})).not.toContain('ground-shadow')
    expect(()=>svg(s,{key:[0,-1,0],floor:-2})).toThrow(/light above/)
    expect(()=>finishSpec.parse({mode:'line',floor:0})).toThrow(/floor/)
    expect(()=>finishSpec.parse({key:[0,0,0]})).toThrow(/direction/)
  })
  it('lets nail marks return in a close view without changing finger geometry',()=>{
    const pressure=(span:number)=>{
      const {board}=prepareDrawing(finishDrawing({
        camera:{projection:'orthographic',span,azimuth:-10,elevation:3},
        items:[{id:'palm',type:'hand',side:'right'}]},{mode:'line'}))
      const nail=board.marks.find(q=>q.id==='index-nail')!
      const edge=board.marks.find(q=>q.id==='index-edge')!
      expect(handPressure(board,edge)).toBe(1)
      return {nail:handPressure(board,nail),tip:board.attachments.get('palm')!.get('index-3')!.at}
    }
    const far=pressure(12),near=pressure(1.4)
    expect(far.tip).toEqual(near.tip)
    expect(far.nail).toBe(0)
    expect(near.nail).toBe(1)
  })
  it('uses the selected rules and leaves the source and other spot settings intact',()=>{
    const p:ConstructionPlan={...sample(),spot:{assign:[{id:'tile',tone:'paper'}]}}
    const before=JSON.stringify(p)
    const next=finishDrawing(p)
    expect(next.spot).toMatchObject({pass:'finish',features:'portrait',line:'brush',
      weights:weightPolicy,feather:'none',shadows:{recipe:tonePolicy},assign:p.spot!.assign})
    expect(JSON.stringify(p)).toBe(before)
  })
})
