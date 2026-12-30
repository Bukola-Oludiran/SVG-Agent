import {describe,it,expect} from 'vitest'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Resvg} from '@resvg/resvg-js'
import {shot} from '../examples/life/poses.mts'
import {take,study,direction,seconds} from '../examples/life/turn/performance.mts'
import {drawForce,example,lifeHeadPlan,studyView} from '../src/construction'
import {figureItem} from '../src/construction/pose'
import {inHead,jointSurfaces} from '../src/construction/force/neck'
import {passes} from '../src/construction/force/pen'
import {faceStyle,headSurface} from '../src/construction/head'
import {type V,dist,dot} from '../src/construction/space'
import {stage,lifeDrawing} from '../src/construction/life/model'
import {tools} from '../src/construction/life/ink'
import {character} from '../src/construction/life/cast'
import {faceMesh} from '../src/construction/life/face-mesh'
import {lifePortrait} from '../src/construction/life/portrait'
import {renderHead} from '../src/construction/life/head'
import {lifeBust} from '../src/construction/life/bust'
import {lifeSvg} from '../src/construction/life/drawing'
import {lifeCommand} from '../src/tools/life-cli'

const roles=['oru','ama'] as const
const model='data-model="life-head-v1"'
const edge=(svg:string)=>svg.slice(svg.indexOf(model)).match(/<path d="([^"]+)"/)?.[1]
describe.each(roles)('A shared %s head',actor=>{
  it('isolates editable character plans and rig pins between drawings',()=>{
    const job={actor,expression:'happy'} as const
    const model=lifeHeadPlan(job)
    const base=JSON.stringify(model)
    model.mount[0]+=1
    model.plan.items[1]!.id='independent-study'
    const head=model.plan.items[0]!
    if(head.type==='head'&&head.planes)head.planes.jawDepth=.95
    expect(JSON.stringify(lifeHeadPlan(job))===base).toBe(true)
  })

  it('keeps one mount and one outer contour through every finish',()=>{
    const input=study(actor,39,'color','standard',{blink:.38,mouth:.475,gaze:[-.35,.3]})
    const first=character(stage(input),{},true)
    const mesh=faceMesh(first),shape=edge(renderHead(tools(stage(input))).art)
    expect(shape?.length).toBeGreaterThan(100)
    for(const pass of lifeDrawing.shape.pass.removeDefault().options){
      const v=stage({...input,pass}),part=character(v,{},true)
      expect(faceMesh(part)===mesh).toBe(true)
      expect(dist(part.seat.point(part.mount),v.get('head'))).toBeLessThan(1e-7)
      expect(edge(renderHead(tools(v)).art)===shape).toBe(true)
      const svg=lifeSvg(v.job)
      expect(svg.split(model).length).toBe(2)
      expect(svg).not.toMatch(/NaN|Infinity|undefined|<image|<filter/)
    }
    const other=character(stage({...input,quality:'detailed',azimuth:-151}),{},true)
    expect(faceMesh(other)===mesh).toBe(true)
    expect(faceMesh(character(stage({...input,blink:1}),{},true))!==mesh).toBe(true)
    expect(faceMesh(character(stage({...input,mouth:.092}),{},true))!==mesh).toBe(true)
    expect(faceMesh(character(stage({...input,gaze:[.4,-.2]}),{},true))!==mesh).toBe(true)
  },30000)

  it('uses the same actor in the named Force drawings',()=>{
    const s=figureItem.parse(example(actor==='oru'?'oru-ready':'ama').plan.items[0])
    for(const pass of passes){
      const svg=drawForce(s,{beat:'wait'},{pass})
      expect(svg.includes(model),pass).toBe(true)
      expect(svg.includes('data-part="'+actor+'-portrait"'),pass).toBe(true)
      expect(svg.includes('data-part="neck-skin"'),pass).toBe(true)
      expect(svg.includes('data-part="actor-sections"'),pass).toBe(pass==='volume')
    }
    const {mount}=lifeHeadPlan({actor,expression:'listen'})
    for(const side of ['right','left'] as const)for(const beat of ['wait','lean','listen','sit'] as const){
      const v=studyView(s,{beat,side},{})
      const n=v.pose.cervical!
      expect(dist(inHead(v,n.pivot),mount)).toBeLessThan(.0001)
      const joint=jointSurfaces(v)!
      expect(joint.collar?.xyz.length).toBeGreaterThan(64)
      expect(dist(joint.skin.xyz.at(-64)!,inHead(v,n.at(1,0)))).toBeLessThan(1e-7)
    }
  },20000)

  it('does not repeat the mouth bulge on the side of the cheek',()=>{
    // Directional light in local space at the reported 32° view. Inspect
    // the surface itself, with no material, outlines, shadows or gear.
    const key:V=[-.12,.61,.783],h=.0001
    for(const mouth of [0,.154,.52,.9]){
      const v=stage(shot(actor,22,0,{expression:'happy',mouth,azimuth:32,elevation:5}))
      const role=character(v,{},true)
      const f=headSurface(faceStyle.strip().parse(role.plan.items[0])).planes!
      let max=0
      for(let k=0;k<10;k++){
        const x=.186+k*.0059
        let low=Infinity
        for(let i=0;i<60;i++){
          const y=-.151-i*.003
          const dx=(f.bed(x+h,y)-f.bed(x-h,y))/(2*h)
          const dy=(f.bed(x,y+h)-f.bed(x,y-h))/(2*h)
          const light=dot([-dx,-dy,1],key)/Math.hypot(dx,dy,1)
          low=Math.min(low,light)
          max=Math.max(max,light-low)
          if(k===1&&i%12===0)expect(f.bed(-x,y)).toBeCloseTo(f.bed(x,y),6)
        }
      }
      expect(max).toBeLessThan(.08)
    }
  })

  it('hides the pupils under closed lids and keeps the lens in front',()=>{
    for(const quality of ['standard','detailed'] as const){
      const input=study(actor,0,'color',quality,{gaze:[0,.075]})
      const open=lifeBust({...input,blink:0}).svg,closed=lifeBust({...input,blink:1}).svg
      for(const part of ['iris','pupil','flash','egg']){
        expect(open.includes('paint-'+part)).toBe(true)
        expect(closed.includes('paint-'+part)).toBe(false)
      }
      expect(closed.includes('paint-lash')).toBe(true)
      if(actor==='ama')expect(closed.includes('-lens-sky')).toBe(true)
    }
  },30000)

  it('frames the same detailed colour surface in the portrait proof and reports the sides outside the gate',()=>{
    const input=study(actor,35,'color','standard')
    const portrait=lifePortrait(stage(input))
    expect(portrait.report.counts.clipped).toBe(0)
    expect(portrait.art===renderHead(tools(stage({...input,quality:'detailed'}))).art).toBe(true)
    const moved=lifePortrait(stage({...input,anchor:[5,7]}))
    expect(moved.report.counts.clipped).toBe(2)
    expect(moved.warnings.length).toBeGreaterThan(0)
  },25000)

  it('makes one complete turn with a limited neck turn, closing the loop at the same seat',()=>{
    const start=stage(take(actor,0)),end=stage(take(actor,seconds))
    for(const axis of ['x','y','z'] as const)expect(dist(start.head[axis],end.head[axis])).toBeLessThan(1e-5)
    let previous=0,sum=0
    for(let i=0;i<=64;i++){
      const t=i*seconds/64
      const v=stage(take(actor,t))
      const a=Math.atan2(v.head.z[0],v.head.z[2])
      if(i)sum+=Math.atan2(Math.sin(a-previous),Math.cos(a-previous))
      previous=a
      expect(Math.abs(direction(actor,t).head[0])).toBeLessThan(24)
    }
    expect(Math.abs(sum)).toBeCloseTo(2*Math.PI,5)
  },12000)

  it('draws an occluded nape and closes the 180° seam',()=>{
    const a=lifeBust(study(actor,-180,'color','standard'))
    const b=lifeBust(study(actor,180,'color','standard'))
    expect(a.svg.includes('data-part="nape"')).toBe(true)
    expect(a.svg.includes('paint-iris')).toBe(false)
    expect(a.svg===b.svg).toBe(true)
    expect(a.svg.split('data-part="neck-skin"').length).toBe(2)
    expect(new Resvg(a.svg).render().height).toBeGreaterThan(0)
  },12000)
})

it('saves detailed colour as a full figure and a replayable shoulder view',()=>{
  const root=mkdtempSync(join(tmpdir(),'head-'))
  try{
    const out=join(root,'proof')
    lifeCommand('ama',{pose:'tea-break',pass:'color',bust:'true',out,quality:'detailed',blink:'.76',mouth:'.37',strength:'.6'})
    const read=(f:string)=>readFileSync(join(out,f),'utf8')
    const recipe=JSON.parse(read('source.json'))
    expect(recipe).toMatchObject({blink:.76,mouth:.37,strength:.6,quality:'detailed'})
    const bust=lifeBust(recipe)
    expect(read('bust.svg')===bust.svg).toBe(true)
    expect(JSON.parse(read('bust.json'))).toMatchObject({model:'life-head-v1',quality:'detailed'})
    expect(bust.svg.includes(model)&&read('drawing.svg').includes(model)).toBe(true)
  }finally{rmSync(root,{recursive:true,force:true})}
},30000)
