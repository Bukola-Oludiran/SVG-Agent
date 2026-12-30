import {describe,it,expect} from 'vitest'
import {type V,add,sub} from '../src/construction/space'
import {type Barrier,footing,cutsWall,against,assertWall} from '../src/construction/contact/scenery'
import {trace,transit,wallTransit,castTransit,type Trace} from '../src/construction/contact/transit'
import {type Solid,plate,assembly,checkDress,contactLines,touching,placeSolid,partners} from '../src/construction/contact/solids'
import {certifyArms,type ArmPose} from '../src/construction/contact/chord'
import {inspectRange} from '../examples/life/keeper/sweep.mts'
import {panelTransit,selectedPanels,type PanelSnapshot} from '../src/construction/contact/motion'
import {placement} from '../src/construction/travel/course'
import {unit} from '../src/construction/handoff/geometry'
import {costume} from '../src/construction/winding/tailor'
import {workingHands} from '../src/construction/winding/print'
import {wardrobe} from '../src/construction/life/wardrobe'
import {actors} from '../examples/life/keeper/acting.mts'
import {garments} from '../examples/life/keeper/ink.mts'
import {frameAt,alternate} from '../examples/life/keeper/timeline.mts'
import {setAt,portal} from '../examples/life/keeper/ground.mts'
import {contacts} from '../examples/life/keeper/contact.mts'

const stand=placement([0,0,0],0)
const arch:Barrier={kind:'arch',frame:stand,name:'test arch',inner:2,outer:3,half:.2}
const post:Barrier={kind:'box',frame:stand,name:'test post',size:[1,2,.4]}
function sample(t:number,who:'a'|'o'){
  const f=frameAt(t),p=actors(f)[who],{actor:a,m}=p
  const g=garments(f,p),clothes=costume(a.v,g.feet,g.flutter,g.stream)
  const q=assembly(a.v,p.portrait,clothes,workingHands(a,0,p.key,true).sections)
  const piece=(id:string)=>q.all.find(s=>s.id===id)!
  const foot=(set=setAt(f),place=m.place,marks=[m.last,m.other])=>footing(p.who,q.all,place,g.feet,marks,set)
  return {q,p,f,foot,piece,motion:trace(a,p.key,m.place.world,{center:q.center,feet:g.feet,lower:clothes})}
}
const shifted=(s:Solid,delta:V)=>placeSolid(s,p=>add(p,delta))
function line(at:V,name:keyof Trace='head'):Trace{
  return {core:[],key:[],left:[],right:[],head:[],cloth:[],leftBoot:[],rightBoot:[],
    [name]:[{part:'center',at,r:.08}]}
}
describe('Fitted heads, soles, cloth and scenery',()=>{
  it('distinguishes the opening, stone, depth, tangency and a face crossing a wall with every vertex outside',()=>{
    expect(cutsWall(arch,[[1,0,0],[0,1,.7],[0,0,-1]])).toBeUndefined()
    expect(cutsWall(arch,[[2.1,.2,.2],[2.4,.2,.2],[2.7,-.7,.7]])).toBeUndefined()
    expect(cutsWall(arch,[[-5,-5,0],[5,-5,0],[0,5,0]])).toBeDefined()
    expect(cutsWall(arch,[[5,-5,0],[-5,-5,0],[0,5,0]])).toBeDefined()
    expect(cutsWall(arch,[[0,0,-1],[0,0,1],[5,0,0]])).toBeDefined()
    expect(cutsWall(post,[[-2,-3,.2],[2,-3,.2],[0,3,.2]])).toBeUndefined()
    expect(cutsWall(post,[[-2,-3,0],[2,-3,0],[0,3,0]])).toBeDefined()
    expect(()=>assertWall({...arch,inner:4})).toThrow()
    expect(()=>assertWall({...post,size:[0,2,1]})).toThrow()
    expect(()=>cutsWall(arch,[[NaN,2,3],[1,2,3],[1,5,6]])).toThrow()
  })
  it('catches fast motion across actors, boots and scenery even with both endpoints clear',()=>{
    const left=line([-4,0,0],'leftBoot'),right=line([4,0,0],'leftBoot')
    const boot=line([0,0,0],'rightBoot').rightBoot
    const bad=transit({...left,rightBoot:boot},{...right,rightBoot:boot})
    expect(bad.ok).toBe(false)
    expect(bad.at).toBeCloseTo(.5)
    expect(castTransit(left,right,line([0,0,0]),line([0,0,0])).ok).toBe(false)
    expect(wallTransit(left,right,[arch,post]).risks.map(p=>p.wall)).toEqual(['test arch','test post'])
    expect(wallTransit(line([0,0,-2]),line([0,0,2]),[arch]).ok).toBe(true)
    expect(wallTransit(line([0,0,-2],'cloth'),line([0,0,2],'cloth'),[post]).ok).toBe(false)
    expect(()=>wallTransit(left,line([0,0,0]),[arch])).toThrow()
  })
  it('proves synchronized separation on moving triangles and keeps true crossings blocked',()=>{
    function patch(z:number):ArmPose{
      const s=plate('sleeve','arm',{pos:new Float64Array([0,0,z,1,0,z,0,1,z]),
        indices:new Uint32Array([0,3,6]),solid:3})
      return {segments:[s],world:p=>p}
    }
    const clear=certifyArms(patch(0),patch(1),patch(.08),patch(1.08))
    expect(clear.ok).toBe(true)
    expect(clear.bound).toBeGreaterThan(0)
    expect(clear.splits).toBeGreaterThan(0)
    expect(certifyArms(patch(0),patch(1),patch(.5),patch(.5)).ok).toBe(false)
    expect(certifyArms(patch(0),patch(1),patch(.27),patch(.27)).ok).toBe(false)
    expect(()=>certifyArms(patch(0),{...patch(1),segments:[]},patch(2),patch(2))).toThrow()
  })
  it('blocks a passing sole that crosses only between poses and rejects unmatched plates',()=>{
    const panel=(z:number,id='outsole')=>plate(id,'boot',{pos:new Float64Array([0,0,z,1,0,z,0,1,z]),
      indices:new Uint32Array([0,3,6]),solid:3})
    const frame=(z:number,other:number):PanelSnapshot=>[{actor:'oru',region:'boots',left:[panel(z)],right:[panel(other,'cuff')]}]
    const pass=panelTransit(frame(-.3,0),frame(.7,0),[])
    expect(pass[0]!.unresolved).toEqual(['outsole / cuff'])
    const clear=panelTransit(frame(-.3,0),frame(.7,1),[])
    expect(clear[0]!.unresolved).toEqual([])
    expect(clear[0]!.splits).toBeGreaterThan(0)
    expect(clear[0]!.bound).toBeGreaterThan(0)
    expect(()=>panelTransit(frame(0,1),[],[])).toThrow()
    const wall=(z:number):PanelSnapshot=>[{actor:'oru',region:'walls',left:[panel(z)],right:[]}]
    expect(panelTransit(wall(-1),wall(1),[post])[0]!.unresolved).toEqual(['outsole / test post'])
    expect(panelTransit(wall(-1),wall(1),[arch])[0]!.unresolved).toEqual([])
    expect(()=>selectedPanels('boots,boots')).toThrow()
    expect(()=>selectedPanels('grass')).toThrow()
  })
  it('tracks surface pairs for both actors, starts over at cuts and keeps ordinary checks in the report',()=>{
    const range=inspectRange(35,36,2,{},undefined,selectedPanels('all'))
    expect(range.ok).toBe(true)
    expect(range.intervals).toBe(2)
    expect(range.stage.marks).toBeGreaterThan(0)
    const checks=range.stage.panelChecks!
    expect(checks).toHaveLength(10)
    expect(checks.every(q=>q.bound>0&&q.pairs>0&&q.intervals===2&&q.unresolved===0)).toBe(true)
    expect(checks.filter(q=>q.region==='hem').map(q=>q.actor)).toEqual(['ama'])
    expect(()=>inspectRange(151,210,4,{},undefined,['boots'])).toThrow(/No boots interval/)
    expect(()=>inspectRange(70,71,4,{},undefined,['walls'])).toThrow(/No walls interval/)
  },30000)
  it('checks the cloth when two protective sleeve volumes overlap',()=>{
    const q=inspectRange(587,588,1)
    expect(q.ok).toBe(true)
    expect(q.stage.armReviews.length).toBe(1)
    const review=q.stage.armReviews[0]!
    expect(review.estimate).toBeLessThan(0)
    expect(review.bound).toBeGreaterThan(0)
    expect(review.clear).toBe(true)
  },20000)
  it('yields locally below the jaw and rejects the old rigid collar and a fully buried key',()=>{
    const {q,p,piece}=sample(427,'a')
    const frozen=wardrobe(p.actor.v,unit,x=>x,1,'both',true)
    expect(touching(q.head,plate('collar','body',frozen.pieces[1]!))?.part).toBe('ama-cranium')
    expect(q.drop).toBeGreaterThan(.02)
    expect(touching(q.head,piece('collar'))).toBeUndefined()
    expect(checkDress(q).hits).toEqual([])
    const key=plate('buried','key',{pos:Float64Array.from([q.center,add(q.center,[.01,0,0]),add(q.center,[0,.01,0])].flat()),
      indices:Uint32Array.from([0,3,6]),solid:3})
    expect(checkDress({...q,all:[...q.all,key]}).hits).toContainEqual(expect.objectContaining({object:'buried',part:'skull core'}))
  },25000)
  it('routes the recovering sole past the standing cuff while its toe stays on the bridge',()=>{
    const {q,p,foot,piece,motion}=sample(36,'o')
    const left=piece('left-boot'),right=piece('right-outsole')
    expect(touching(left,right)).toBeUndefined()
    const buried=shifted(right,[.079955,0,0])
    expect(touching(left,buried)).toBeDefined()
    expect(contactLines(left,buried).length).toBeGreaterThan(0)
    expect(contactLines(left,right)).toEqual([])
    expect(foot().support[0]).toMatchObject({side:'left',part:'toe'})
    expect(foot().support[0]!.slip).toBeLessThan(1e-7)
    expect(foot().hits).toEqual([])
    expect(p.actor.stance.feet.right.ground).toBe('air')
    expect(motion.leftBoot).toHaveLength(7)
    expect(transit(motion,motion).ok).toBe(true)
    expect(checkDress(q).hits).toEqual([])
  },25000)
  it('accepts the sewn waist but rejects a hem driven into the thigh and intersecting loose ends',()=>{
    const {piece,q,motion}=sample(119,'a')
    expect(checkDress(q).hits).toEqual([])
    const skirt=piece('coat-skirt'),leg=piece('right-trouser')
    expect(touching(skirt,leg)).toBeUndefined()
    expect(touching(shifted(skirt,[0,0,-.14]),leg)).toBeDefined()
    const a=piece('ribbon-1'),b=piece('ribbon-2')
    expect(touching(a,b)).toBeUndefined()
    const mid=(s:Solid)=>s.mesh().pos.slice(0,3) as Float32Array|Float64Array
    const d=sub([...mid(a)] as V,[...mid(b)] as V)
    expect([-.04,-.02,0,.02,.04].some(x=>touching(a,shifted(b,add(d,[x,0,0]))))).toBe(true)
    expect(motion.cloth.some(p=>p.part==='apron')).toBe(true)
  },25000)
  it('checks a real supporting surface, the original material marks, gravity and a finite rim',()=>{
    const {f,p,q,foot}=sample(72,'o')
    const set=setAt(f),{place,last,other}=p.m
    const buried=foot(set,placement(add(place.p,[0,-.25,0]),place.yaw))
    expect(buried.hits.length).toBeGreaterThan(0)
    expect(foot().hits).toHaveLength(0)
    const raised={...set.walls[0]!,frame:placement(add(portal.p,[0,2.9,0]),portal.yaw)}
    expect(q.all.some(s=>against(raised,s,place).at)).toBe(true)
    const landing=sample(119,'a')
    expect(landing.foot({walls:[],floor:()=>undefined,ceiling:0}).faults.join(' ')).toContain('no support')
    expect(()=>landing.foot({walls:[],floor:()=>({name:'fake',edge:1,depth:1,top:8}),ceiling:5})).toThrow('Invalid bearing')
    expect(landing.foot().support.map(s=>s.surface)).toEqual(['turntable','turntable'])
    expect(landing.foot(undefined,undefined,[last,other]).faults.join(' ')).toContain('slip')
  },30000)
  it('uses a shared space for partners and retains the result behind a different camera',()=>{
    const {p,q}=sample(427,'a'),{p:o,q:b}=sample(427,'o')
    expect(partners(q,b,p.m.place,o.m.place).hits).toEqual([])
    const moved=placement(p.m.place.world(sub(q.center,b.center)),p.m.place.yaw)
    expect(partners(q,b,p.m.place,moved).hits.some(s=>s.side==='head')).toBe(true)
    const f=frameAt(427,alternate)
    const c=contacts(f,actors(f,{pass:'lines',quality:'standard'}))
    expect(c.problems).toEqual([])
    expect(c.environment!.people[1]!.collarDrop).toBeCloseTo(q.drop,6)
  },35000)
})
