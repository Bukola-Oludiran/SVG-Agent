import {describe,it,expect} from 'vitest'
import {Resvg} from '@resvg/resvg-js'
import {compileToSvg} from '../src/compile/resolve'
import {DesignStore} from '../src/agent/store'
import {makeTools} from '../src/agent/tools'
import {
  type ConstructionPlan,camera,constructionSchema,constructDrawing,drawingStage,example,headSurface,
  earModel,oralModel,fittedEarControls,locateMouth,headStudySchema,studyHead,checkHeadProfile,mouthCues,fittedMouthControls,
} from '../src/construction'
import {jawModel} from '../src/construction/jaw'
import {dist,type V} from '../src/construction/space'
const form=(plan:ConstructionPlan)=>{
  const parsed=constructionSchema.parse(plan)
  const item=parsed.items[0]!
  if(item.type!=='head'||!item.planes)throw Error('Expected a volume study.')
  const skull=headSurface(item).planes!
  return {skull,face:item,planes:item.planes,lip:oralModel(skull,item),cam:camera(parsed.camera)}
}
const oru=()=>example('oru-head').plan
describe('Head studies | rotate a complete construction',()=>{
 it('isolates an actor in local axes and rejects ambiguous or invalid views',()=>{
   const face=oru(),start=JSON.stringify(face)
   const two={items:[...face.items,{...face.items[0]!,id:'singer'}]}
   expect(()=>studyHead(two)).toThrow(/oru, singer/)
   expect(()=>studyHead(face,{actor:'missing'})).toThrow(/Choose/)
   expect(()=>headStudySchema.parse({pitch:90})).toThrow()
   expect(()=>headStudySchema.parse({skew:3})).toThrow()
   expect(studyHead(two,{actor:'singer',view:'left-profile'}).camera)
      .toMatchObject({projection:'orthographic',azimuth:90,elevation:0,roll:0})
   const kept=studyHead({example:'oru-head'},{volumes:false,view:'front'})
   expect(kept.items[0]).toMatchObject({id:'oru',hair:'none',bust:false,planes:undefined})
   expect(JSON.stringify(face)).toEqual(start)
 })
 it('makes a frontal mouth estimate in the axes of the head and rejects a collapsed eye span',()=>{
   const estimate=locateMouth({eyes:[[1,2],[7,2]],nose:[5,5],chin:[4,11]})
   expect(estimate.center[0]).toBeCloseTo(14/3,8)
   expect(estimate.center[1]).toBeCloseTo(7,8)
   const rotated=locateMouth({eyes:[[-2,1],[-2,7]],nose:[-5,5],chin:[-11,4]})
   expect(rotated.center).toEqual([-estimate.center[1],estimate.center[0]])
   expect(()=>locateMouth({eyes:[[0,0],[0,0]],nose:[0,-1],chin:[0,-2]})).toThrow(/profile/)
 })
 it('joins the rolls at both corners and shortens the far half of the smile at 36 degrees',()=>{
   const {lip,cam,skull}=form(oru())
   const [near,mid,far]=[0,.5,1].map(t=>cam.plot(lip.inside(t,0))[0]) as V
   expect(far-mid).toBeGreaterThan(0)
   expect(far-mid).toBeLessThan(.7*(mid-near))
   for(const t of [0,1]){
      expect(dist(lip.inside(t,1),lip.inside(t,-1))).toBeLessThan(1e-8)
      expect(dist(lip.lip(t,true,0),lip.lip(t,false,0))).toBeLessThan(1e-8)
      expect(lip.inside(t,0)[2]).toBeLessThan(lip.inside(.5,0)[2]-.022)
   }
   for(const top of [false,true]){
      const crest=lip.lip(.5,top,lip.crest(top))
      expect(crest[1]).toBeCloseTo(top?skull.upper:skull.lower,8)
      expect(crest[2]).toBeCloseTo(skull.outline(crest[1]),6)
   }
   const q=oru(),s=q.items[0]!
   if(s.type!=='head')throw Error('Expected Oru.')
   s.mouth=0
   const shut=form(q).lip
   expect(shut.show).toBe(false)
   for(let i=0;i<=40;i++)expect(dist(shut.lip(i/40,true,0),shut.lip(i/40,false,0))).toBeLessThan(1e-8)
 })
 it('keeps each acting cue optional and the dental surface inside each open pair of lips',()=>{
   for(const cue of mouthCues){
     const s=fittedMouthControls(cue)
     expect(Object.keys(s).sort()).toEqual(['mouth','mouthTilt','planes','purse','smile'])
     const {lip}=form({items:[{type:'head',id:'s',...s}]})
     for(let i=0;i<=40;i++){
       const t=i/40,a=lip.inside(t,1),b=lip.inside(t,-1)
       expect(a[1]).toBeGreaterThanOrEqual(b[1])
       if(lip.show){
         expect(lip.dental(t,1)[1]).toBeGreaterThanOrEqual(b[1]-1e-9)
         expect(lip.dental(t,0)[1]).toBeCloseTo(a[1],7)
         expect(dist(lip.dental(t,1),lip.cavity(t,0))).toBeLessThan(1e-8)
       }
     }
   }
 })
 it('places a hollow tilted cup behind the jaw on both sides and allows width and flare to vary independently',()=>{
   const {planes,skull}=form(oru())
   const e=earModel(skull,planes,1),r=earModel(skull,planes,-1)
   expect(e.top[1]).toBeLessThanOrEqual(.07)
   expect(e.bottom[1]).toBeGreaterThanOrEqual(-.22)
   expect(e.top[2]).toBeLessThan(e.bottom[2])
   expect(e.at(.5,0)[0]).toBeLessThan(e.at(.5,-.66)[0]-.01)
   const t=e.section(.47),w=earModel(skull,{...planes,earWidth:.75},1).section(.47)
   const f=earModel(skull,{...planes,earFlare:1.2},1).section(.47)
   expect(w.front-w.back).toBeLessThan(t.front-t.back)
   expect(w.outside).toBe(t.outside)
   expect(f.outside).toBeGreaterThan(t.outside)
   expect(f.front).toBe(t.front)
   for(const v of [.1,.31,.6,.8,1])for(const u of [-1,-.7,0,.61,1]){
     const [x,y,z]=e.at(v,u)
     expect(r.at(v,u)).toEqual([-x,y,z])
     expect(e.at(v,u)[1]).toBeCloseTo(e.section(v).y,8)
     expect(e.at(v,u,false)[0]).toBeLessThanOrEqual(x+1e-10)
   }
 })
 it('changes the ear tilt and the two widths independently, with the same front elevation and fixed root',()=>{
   const {planes,skull}=form(oru())
   const before=earModel(skull,planes,-1),fit=earModel(skull,{...planes,...fittedEarControls},-1)
   expect(before.origin).toEqual(fit.origin)
   expect(fit.section(.5)).toEqual(before.section(.5))
   const width=(q:{front:number,back:number})=>q.front-q.back
   for(const t of [0,.25,.5,.75,1]){
     const a=before.section(t),b=fit.section(t)
     expect(b.y).toBe(a.y)
     expect(b.inside).toBe(a.inside)
     expect(b.outside).toBe(a.outside)
     expect((b.front+b.back-a.front-a.back)/2).toBeCloseTo((.5-t)*fit.height*Math.tan(4*Math.PI/180),10)
   }
   expect(width(fit.section(.25))/width(before.section(.25))).toBeCloseTo(1.24,10)
   expect(width(fit.section(.75))/width(before.section(.75))).toBeCloseTo(.9,10)
 })
 it('checks actual triangle intersections against the face, back, both widths and separate ears',()=>{
   const {head,ears}=checkHeadProfile(oru())
   expect(head.count).toBeGreaterThan(400)
   expect(head.parts).toEqual(expect.arrayContaining(['cranium','right-eyeball','nose-bridge','upper-lip-roll','lower-lip-roll','teeth']))
   expect(head.mouth.count).toBeGreaterThan(20)
   expect(head.mouth.maximum).toBeLessThan(.0015)
   for(const r of Object.values(head.summary))expect(r.maximum).toBeLessThan(.003)
   for(const ear of [ears!.left,ears!.right]){
     expect(ear.count).toBe(121)
     for(const r of Object.values(ear.summary))expect(r.maximum).toBeLessThan(.002)
   }
 },25000)
 it('preserves the square reference and the jaw hinge ink in both true profiles',()=>{
   for(const view of ['right-profile','left-profile'] as const){
     const p=studyHead(oru(),{view})
     const {report}=constructDrawing(drawingStage(p,'profile-map'))
     const ruler=report.controls.oru!['profile-ruler'] as {axes:{aspect:number,angle:number},trueSide:boolean}
     expect(ruler.trueSide).toBe(true)
     expect(ruler.axes.angle).toBeCloseTo(90,8)
     expect(ruler.axes.aspect).toBeCloseTo(1,8)
     const {document,report:ink}=constructDrawing(p)
     expect(ink.counts.clipped).toBe(0)
     const {svg,warnings}=compileToSvg(document)
     expect(warnings).toEqual([])
     expect(svg).not.toMatch(/NaN|Infinity|<image|<filter|<script|foreignObject/i)
     const n=2000,pixels=new Resvg(svg,{fitTo:{mode:'width',value:n}}).render().pixels
     const {azimuth,target,span}=constructionSchema.parse(p).camera
     const px=(z:number)=>Math.round(n*(.5-Math.sign(azimuth)*(z-target[2])/span))
     const py=(y:number)=>Math.round(n*(.5-(y-target[1])/span))
     // The lowest point of a circular occiput is above the old
     // rectangular search window. Follow both branches of the actual
     // profile instead, sampling at least once per output pixel.
     const {occiput:o,bone:b}=form(p).skull
     const misses:string[]=[]
     function near([,h,z]:V){
       const i=px(z),j=py(h)
       for(let y=j-3;y<=j+3;y++)for(let x=i-3;x<=i+3;x++){
          const k=4*(n*y+x)
          if(pixels[k]!<130&&pixels[k+1]!<126&&pixels[k+2]!<123&&pixels[k+3]!>75)return
       }
       misses.push([i,j].join(','))
     }
     for(let a=0;a<=1700;a++)near(o.circle(a/1700*o.limit))
     for(let a=0;a<=880;a++){
        const y=o.join[1]+(b.floor+.018-o.join[1])*a/880
        near([0,y,b.rail(y)])
     }
     expect(misses.slice(0,10),view+' '+misses.length+' missing').toEqual([])
   }
 },40000)
 it('keeps the ear socket and crown fixed as the mandible, lower horseshoe and chin turn together',()=>{
    const build=(mouth:number)=>{
      const plan=oru()
      Object.assign(plan.items[0]!,{mouth})
      const {skull:f,face:s}=form(plan)
      return {f,j:jawModel(f,s)}
    }
    const rest=build(0)
    // A small smile parts the lips before rotating the mandible.
    expect(build(.17).f.motor.angle).toBe(0)
    expect(build(.41).f.motor.angle).toBe(0)
    for(const amount of [.46,.57,.66,1]){
       const {f,j}=build(amount)
       expect(f.motor.angle).toBeGreaterThan(0)
       expect(f.occiput.center).toEqual(rest.f.occiput.center)
       for(const side of ['left','right'] as const){
         const a=j[side],b=rest.j[side]
         for(const k of ['mastoid','canal','fixed'] as const)expect(a[k]).toEqual(b[k])
         expect(a.fixed[2]).toBeGreaterThan(a.canal[2])
         expect(a.canal[2]).toBeGreaterThan(a.mastoid[2])
         expect(dist(a.gonion,a.chin)).toBeCloseTo(dist(b.gonion,b.chin),10)
         for(const k of ['condyle','gonion','chin','coronoid'] as const)
           expect(dist(a[k],f.motor.turn(b[k]))).toBeLessThan(1e-10)
       }
       for(let i=0;i<=20;i++){
         const t=i/20
         expect(f.core.upper.edge(t)).toEqual(rest.f.core.upper.edge(t))
         expect(f.core.lower.edge(t)).toEqual(f.motor.turn(rest.f.core.lower.edge(t)))
       }
       expect(j.lower[1]).toBeLessThan(rest.j.lower[1])
       expect(f.floor).toBeLessThan(rest.f.floor)
       for(const y of [f.upper,f.lower,f.floor])expect(f.diagonal(y)).toBeCloseTo(f.outline(y),5)
    }
 })
 it('wraps the lip pads about a half cylinder and keeps both tooth rows thick and open at the back',()=>{
    const {skull:f,lip:l}=form(oru()),c=f.core
    for(let i=0;i<=40;i++){
       for(const v of [0,.5,1]){
          const [x,,z]=c.barrel(i/40,v)
          expect(Math.hypot(x,z-c.center)).toBeCloseTo(c.radius,10)
          expect(z).toBeGreaterThanOrEqual(c.center-1e-10)
          for(const arch of [c.upper,c.lower]){
            const t=i/40
            expect(dist(arch.at(t,v,0),arch.at(t,v,1))).toBeGreaterThan(.016)
            expect(arch.at(0,v)[2]).toBeLessThan(arch.at(.5,v)[2]-.12)
            expect(arch.at(0,v)[0]).toBeLessThan(-.08)
            expect(arch.at(1,v)[0]).toBeGreaterThan(.08)
          }
       }
    }
    const at=(x:number)=>l.cut(x).x
    expect(at(.5)).toBeCloseTo(0)
    for(const t of [.31,.69]){
       expect(l.cut(t).wing).toBeGreaterThan(l.cut(.5).wing)
       expect(l.cut(t).pillow).toBeGreaterThan(l.cut(.5).pillow)
       expect(l.cut(t).center).toBeLessThan(l.cut(.5).center)
    }
 })
 it('intersects the round underside of the skull with the jaw, independently of the lobe',()=>{
    const {skull:f,face:s,planes:p}=form(oru()),o=f.occiput
    const q=headSurface({...s,planes:{...p,lobeWidth:1.24,earFlare:1.2,earTilt:4}}).planes!
    expect(o.limit).toBeGreaterThan(1)
    expect(o.join[2]).toBeCloseTo(f.bone.rail(o.join[1]),9)
    expect(o.join[1]).toBeLessThan(earModel(f,p,1).bottom[1]-.04)
    expect(o.join).toEqual(q.occiput.join)
    expect(o.pole[1]).toBeCloseTo(o.center[1],10)
    expect(o.bottom[2]).toBeCloseTo(o.center[2],10)
    for(let i=0;i<=100;i++)expect(dist(o.circle(i/100*o.limit),o.center)).toBeCloseTo(o.radius,10)
 })
 it('returns the same ear measurements and the saved study through the agent',async()=>{
   const store=new DesignStore()
   const tool=makeTools(store,{vision:true,mode:'illustration'}).find(t=>t.name==='drawing_method')!
   const out=await tool.execute('study',{action:'prepare',elementId:'proof',plan:'{"example":"oru-head"}',
     head:'{"view":"right-profile"}',step:'ear-map',control:'oru/ear-ruler',sections:true},undefined,undefined,{} as never)
   const part=out.content[0]!
   if(part.type!=='text')throw Error('Expected a text result')
   const result=JSON.parse(part.text)
   expect(result.element).toContain('ear-map')
   expect(result.measurement).toMatchObject({behind:true,side:'right',band:[.07,-.22]})
   expect(result.sections.mouth.maximum).toBeLessThan(.0015)
   expect(result.sections.right.outer.maximum).toBeLessThan(.002)
   expect(store.current).toBeUndefined()
 },25000)
})
