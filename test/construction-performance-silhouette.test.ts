import {describe,expect,it} from 'vitest'
import {player} from '../examples/construction/performance/players.mts'
import {dress} from '../examples/construction/performance/wardrobe.mts'
import {type ConstructionPlan,prepareDrawing} from '../src/construction'
import {figureItem,figurePose} from '../src/construction/pose'
import {outlineFigure,shapeBody,outlines} from '../src/construction/silhouette'
import {torsoModel} from '../src/construction/torso'
import {dist,rad,type V} from '../src/construction/space'
import {caughtAt} from '../src/construction/tuck'
import {drapeItem,clothSurface} from '../src/construction/drape'
describe('Drawing lessons | Character silhouette',()=>{
 it('keeps the lower ribs and middle on a continuous pear shape underneath the apron',()=>{
    const f=player('ama',false),p=figurePose(f),b=torsoModel(p)
    for (const deg of [0,-27,42,-53]){
      const width=(t:number)=>{
        const r=b.section(t).map(a=>a[0]*Math.cos(deg*rad)-a[2]*Math.sin(deg*rad))
        return Math.max(...r)-Math.min(...r)
      }
      const sizes=[.831,.712,.574,.445,.316,.226,.045].map(width)
      const largest=Math.max(...sizes)
      expect(sizes[0]!/largest).toBeLessThan(.779)
      for(let i=1;i<sizes.length;i++)expect(sizes[i]!).toBeGreaterThanOrEqual(sizes[i-1]!-.028)
    }
    expect(dist(p.joints.leftAnkle!,p.joints.rightAnkle!)).toBeLessThan(dist(b.at(.045,.25),b.at(.045,.75))*.72)
    expect(player('ama',true).physique).toEqual(f.physique)
 })
 it('fits each mass to all templates, preserving the face, joints in motion and zero strength',()=>{
   for(const template of ['neutral','male','female'] as const){
     const base=figureItem.parse({type:'figure',id:'case',physique:{template},neck:{},heads:6.714,
        rightArm:{raise:{elevation:121}},leftLeg:{swing:32,bend:72}})
     const start=structuredClone(base)
     const widths=outlines.map(shape=>{
        const g=outlineFigure(base,{shape})
        expect(g.rightArm).toEqual(base.rightArm)
        expect(g.leftLeg).toEqual(base.leftLeg)
        expect(g.face).toEqual(base.face)
        expect(outlineFigure(base,{shape,strength:0})).toEqual(base)
        const model=torsoModel(figurePose(g))
        const width=(t:number)=>dist(model.at(t,.25),model.at(t,.75))
        return width(.831)/width(.045)
     })
     expect(widths[0]).toBeLessThan(.79)
     expect(widths[1]).toBeCloseTo(1,1)
     expect(widths[2]).toBeGreaterThan(1.26)
     expect(base).toEqual(start)
   }
   const a=player('ama'),b=player('miro')
   expect(()=>shapeBody({items:[a,b]},{shape:'column'})).toThrow(/single/)
   expect(shapeBody({items:[a,b]},{shape:'column'},b.id).items[0]).toEqual(a)
 })
 it('catches both trouser hems on their own boot tops, with the leg bent and the actor turned',()=>{
    const f=player('ama')
    const g=figureItem.parse({...f,leftLeg:{swing:27,bend:63,foot:[17,-22,-9]},rotate:[39,4,-5],scale:.862,at:[.2,.4,-.4]})
    const items:ConstructionPlan['items']=[g,...dress(g).filter(q=>q.id.endsWith('-trouser'))]
    const {board}=prepareDrawing({layers:['values'],items},[])
    for (const side of ['left','right']){
       const c=board.report.controls[g.id]!
       const w=(k:string)=>(c[side+k] as {world:V}).world
       const stop=caughtAt(w('-leg-boot-top'),w('Knee'),w('Ankle'))
       const report=board.report.controls[side+'-trouser']!.construction as {fittedSections:number,tuck:{at:number}}
       expect(report.tuck.at).toBeCloseTo(stop,7)
       expect(report.fittedSections).toBeGreaterThan(30)
       expect(stop).toBeCloseTo(1-.5*g.shoes!.height,2)
    }
 })
 it('continues the apron band around the waist and keeps both trouser legs free of a transverse seam',()=>{
    const f=player('ama')
    const coat=dress(f)
    const band=coat.find(x=>x.id==='waist-strap')
    if(band?.type!=='patch')throw Error('Missing waistband')
    for(const rail of band.rails){
       expect(dist(rail[0]!,rail.at(-1)!)).toBeLessThan(1e-5)
       expect(rail[0]![2]).toBeLessThan(-.29)
       expect(rail[Math.floor(rail.length/2)]![2]).toBeGreaterThan(.51)
    }
    const slacks=coat.filter(x=>x.id.endsWith('-trouser'))
    const {board}=prepareDrawing({items:[f,...slacks],layers:['ink']})
    for(const item of slacks){
       const cloth=board.faces.filter(x=>x.owner===item.id)
       expect(cloth.length).toBeGreaterThan(900)
       expect(cloth.some(x=>x.contact)).toBe(false)
       expect(cloth.every(x=>x.paint===f.fabric)).toBe(true)
    }
 })
 it('rejects a mismatched cuff, a flat drape or a missing anchor',()=>{
    const s=drapeItem.parse({id:'cloth',type:'drape',fold:'end',elbow:[0,0,0],tuck:{}})
    expect(()=>clothSurface(s)).toThrow(/tuck.at/)
    expect(()=>clothSurface({...s,fold:'u'})).toThrow(/Tuck/)
    expect(()=>caughtAt([0,2,0],[0,1,0],[0,0,0])).toThrow(/boot/)
    expect(()=>drapeItem.parse({...s,tuck:{at:1}})).toThrow()
 })
})
