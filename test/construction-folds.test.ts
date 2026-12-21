import { describe, expect, it } from 'vitest'
import { example, foldSections, prepareDrawing, type ConstructionPlan } from '../src/construction'
import { type V, add, sub, dot, cross, dist, rotate } from '../src/construction/space'
import type { MeshRecord } from '../src/construction/surface-ink'

type Side = 'left'|'right'
const lift = (elevation:number,side:Side='left',edits={}) => ({
  type:'figure' as const,id:'study',heads:7.72,shoulders:1.68,hips:1.316,physique:{template:'female' as const},
  [side+'Arm']:{raise:{elevation,plane:8},bend:13,swivel:6,pronation:52},...edits
})
const plan = (e:number,side:Side='left',edits={}):ConstructionPlan => ({items:[lift(e,side,edits)]})

// Independent ray/triangle intersection. Only use the world coordinates and
// the local section frame returned by the production code.
function alongRay(m:MeshRecord,origin:V,axis:V) {
  let best=-Infinity
  const vertices=m.vertices.map(m.part.world)
  for(const [i,j,k] of m.triangles) {
    const a=vertices[i!]!, u=sub(vertices[j!]!,a), v=sub(vertices[k!]!,a)
    const c=cross(axis,v),det=dot(u,c)
    if(Math.abs(det)<1e-12) continue
    const diff=sub(origin,a), s=dot(diff,c)/det
    if(s < -1e-8 || s > 1+1e-8) continue
    const q=cross(diff,u), t=dot(axis,q)/det
    if(t < -1e-8 || s+t > 1+1e-8) continue
    best=Math.max(best,dot(v,q)/det)
  }
  return best
}

describe('Sections across the armpit',()=>{
  it('distinguishes a lowered arm, a smooth surface and two raised folds',()=>{
    expect(foldSections(plan(18))).toMatchObject({state:'closed',cuts:[]})
    expect(foldSections(plan(52)).cuts[1]).toMatchObject({state:'smooth'})
    const level=foldSections(plan(90)), high=foldSections(plan(168))
    expect(level.cuts.map(c=>c.at)).toEqual([.34,.5,.67])
    expect(level.cuts[1]!.folds!.depth).toBeGreaterThan(.033)
    expect(high.cuts[1]!.folds!.depth).toBeGreaterThan(level.cuts[1]!.folds!.depth)
    for(const c of [...level.cuts,...high.cuts]) {
      expect(c.state).toBe('open')
      const {front,hollow,back,depth,span}=c.folds!
      expect(front).toBeLessThan(hollow)
      expect(back).toBeGreaterThan(hollow)
      expect(span).toBeGreaterThan(.12)
      expect(depth).toBeGreaterThan(0)
      for(const p of c.samples) {
        const point=add(add(c.origin,c.across,p.x),c.outside,p.y)
        expect(dist(p.world,point)).toBeLessThan(1e-8)
        expect(dot(c.axis,sub(p.world,c.origin))).toBeCloseTo(0,8)
      }
    }
  })
  it('takes the exposed surface from actual triangles, including the joint over the web',()=>{
    const input=plan(168,'left',{at:[1,1.05,.27],rotate:[27,-8,7],scale:1.26})
    const meshes:MeshRecord[]=[]
    prepareDrawing(input,undefined,undefined,m=>{
      if(/^study-(trunk|left-girdle|left-arm-(capsule|deltoid|limb|axilla))$/.test(m.key))meshes.push(m)
    })
    expect(meshes).toHaveLength(6)
    const section=foldSections(input,'left',[.5]).cuts[0]!
    const {front,hollow,back}=section.folds!
    for(const i of [front,front+5,hollow,48,back-4,back]) {
      const p=section.samples[i]!, origin=add(section.origin,section.across,p.x)
      const hits=meshes.map(m=>alongRay(m,origin,section.outside))
      expect(p.y).toBeCloseTo(Math.max(...hits),7)
      if(p.beneath!==undefined)expect(p.beneath).toBeCloseTo(hits[meshes.findIndex(m=>m.key.endsWith('-axilla'))]!,7)
    }
    expect(section.samples[48]!.host).toBe('capsule')
    expect(section.samples[48]!.beneath).toBeLessThan(section.samples[48]!.y)
  })
  it('keeps anatomical sides on camera turns and follows actor placement and size',()=>{
    const base=plan(119)
    const a=foldSections(base,'left',[.5]).cuts[0]!
    const camera={azimuth:154,elevation:-13,projection:'perspective' as const,distance:14}
    const rear=foldSections({...base,camera},'left',[.5]).cuts[0]!
    expect(rear).toEqual(a)
    const b=foldSections(plan(119,'right'),'right',[.5]).cuts[0]!
    expect(b.state).toBe('open')
    expect(b.origin[0]).toBeLessThan(0)
    expect(a.origin[0]).toBeGreaterThan(0)
    expect(b.samples[b.folds!.front]!.world[2]).toBeGreaterThan(b.samples[b.folds!.back]!.world[2])
    const offset:V=[.6,-.4,.28],angles:V=[17,-23,2], scale=1.64
    const c=foldSections(plan(119,'left',{at:offset,rotate:angles,scale}),'left',[.5]).cuts[0]!
    expect(c.folds!.depth).toBeCloseTo(a.folds!.depth*scale,8)
    for(const [i,p] of a.samples.entries())
      expect(dist(add(offset,rotate(p.world,angles),scale), c.samples[i]!.world)).toBeLessThan(1e-8)
  })
  it('uses the fitted sleeve when one spans the arm opening',()=>{
    const p=plan(146,'left',{garment:'unitard'})
    const skin=foldSections(p)
    expect(skin.sleeve).toBe(false)
    p.items.push({type:'drape',id:'sleeve',fold:'pinch',crown:.242,radius:.258,endRadius:.143,fullness:1.025,
      bind:{figure:'study',a:'leftShoulder',elbow:'leftElbow',b:'leftWrist'}})
    const seams=foldSections(p)
    expect(seams.sleeve).toBe(true)
    for (const [i,c] of seams.cuts.entries()) {
      const body=skin.cuts[i]!
      expect(c.origin).toEqual(body.origin)
      expect(c.axis).toEqual(body.axis)
      expect(c.across).toEqual(body.across)
      expect(c.outside).toEqual(body.outside)
    }
    expect(seams.cuts[1]!.samples).not.toEqual(skin.cuts[1]!.samples)
  })
  it('keeps the fitted sleeve outside both ridges on the same planes as the bare figure',()=>{
    const bare=example('key-flight').plan
    const item=bare.items.find(q=>q.id==='oru')
    if(item?.type!=='figure')throw Error('Expected the reaching figure')
    const body:ConstructionPlan={items:[{...item,garment:'study',face:{...item.face,lookAt:undefined},
      belt:undefined,tunic:undefined,facings:undefined,shoes:undefined}]}
    const ref=foldSections(body)
    expect(ref.cuts.map(c=>c.state)).toEqual(['open','open','open'])
    const shirt={...body,items:[{...body.items[0]!,garment:'unitard' as const},{
      type:'drape' as const,id:'sleeve',fold:'pinch' as const,crown:.242,radius:.258,endRadius:.143,fullness:1.025,
      bind:{figure:'oru',a:'leftShoulder',elbow:'leftElbow',b:'leftWrist'}}]}
    const meshes:MeshRecord[]=[]
    prepareDrawing(shirt,undefined,undefined,m=>{
      if(m.key==='oru-left-arm-axilla')meshes.push(m)
    })
    expect(meshes).toHaveLength(1)
    for(const c of ref.cuts) {
      const {front,hollow,back}=c.folds!
      for(const i of [front,front+2,hollow,back-2,back]) {
        const hit=c.samples[i]!
        const y=alongRay(meshes[0]!,add(c.origin,c.across,hit.x),c.outside)
        expect(y-hit.y).toBeGreaterThan(.002)
        if(c.at===.5 && i===hollow)expect(y-hit.y).toBeGreaterThan(.07)
      }
    }
  })
  it('selects a single actor and validates the side, range and request size',()=>{
    const p=plan(110)
    p.items.push({...lift(90),id:'second'})
    expect(()=>foldSections(p)).toThrow(/actor/)
    expect(foldSections(p,'left',[.5],'second').elevation).toBeCloseTo(90,7)
    expect(()=>foldSections(p,'right',[.5],'missing')).toThrow(/actor/)
    const model=example('raised-arm').plan
    for(const v of [[],[NaN],[0],[1],Array(25).fill(.5)])
      expect(()=>foldSections(model,'left',v)).toThrow(/stations/)
    expect(()=>foldSections(model,'near' as Side)).toThrow(/left or right/)
    expect(()=>foldSections({items:[{type:'figure',id:'legacy'}]})).toThrow(/neck/)
  })
})
