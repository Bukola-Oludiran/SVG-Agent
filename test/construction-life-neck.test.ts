import {describe,it,expect} from 'vitest'
import {Resvg} from '@resvg/resvg-js'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {shot,bodies,keys} from '../examples/life/poses.mts'
import {dist,dot,sub,add,cross,rotate,frame,X,Y,Z,O,type V} from '../src/construction/space'
import {localMount,neckStyle,carryHead,neckModel} from '../src/construction/cervical'
import {editLifePose,lifeMoves} from '../src/construction/life/adjust'
import {directLifePose} from '../src/construction/life/direct'
import {lifeCues} from '../src/construction/life/cues'
import {neckBind,neckMeasurements,fitNeckMeasurements,neckDrivers,neckTopology} from '../src/construction/life/neck-bind'
import {neckChain,neckSurface,neckTurnTo} from '../src/construction/life/neck'
import {neckShell} from '../src/construction/life/neck-art'
import {portraitSeat} from '../src/construction/life/neck-portrait'
import {neckTurn} from '../src/construction/life/neck-turn'
import {transform} from '../src/construction/life/surface'
import {stage} from '../src/construction/life/model'
import {lifeSvg} from '../src/construction/life/drawing'
import {lifeSource,lifeCommand} from '../src/tools/life-cli'

const turn:V=[32,-18,6]
const move=[{part:'neck' as const,turn}]
function openEdges(faces:Int16Array){
  const edges=new Set<number>()
  const insert=(a:number,b:number)=>{
    if(!edges.delete(1000*b+a))edges.add(1000*a+b)
  }
  for(let i=0;i<faces.length;i+=3){
    const a=faces[i]!,b=faces[i+1]!,c=faces[i+2]!
    insert(a,b);insert(b,c);insert(c,a)
  }
  return edges.size
}
describe('Neck, skull base and jaw',()=>{
  it('preserves the shared skin, normalized influences and winding at both caps',()=>{
    const v=stage(shot('oru',22)),n=neckSurface(v)
    expect(neckSurface(v)).toBe(n)
    const {drivers,faces}=neckTopology()
    expect(n.xyz).toHaveLength(620)
    expect(faces).toHaveLength(1136*3)
    expect(drivers).toHaveLength(n.xyz.length*16)
    expect(Math.max(...faces)).toBeLessThan(620)
    expect(Math.min(...faces)).toBe(0)
    let bad=0
    for(let j=0;j<drivers.length;j+=16){
      if(Math.max(...drivers.subarray(j,j+8))>=neckDrivers.length)bad++
      if(drivers.subarray(j+8,j+16).reduce((a,b)=>a+b)!==255)bad++
    }
    expect(bad).toBe(0)
    expect(openEdges(faces)).toBe(104)
    const capped=neckShell(v,true)
    expect(capped.xyz.length).toBe(622)
    expect(openEdges(capped.faces)).toBe(0)
    expect(new Set(capped.faces).size).toBe(622)
    expect(capped.faces.length/3).toBe(2*622-4)
    expect(n.legacy().some((p,i)=>dist(p,n.xyz[i]!)>.001)).toBe(true)
  })
  it('fits the rest shape from measurements only and contains extreme input',()=>{
    const a=shot('ama',5).pose
    const x=neckMeasurements(a)
    expect(x.length).toBe(21)
    expect(fitNeckMeasurements(x)).toBe(neckBind(a))
    expect(()=>fitNeckMeasurements(x.slice(1))).toThrow(/21 finite/)
    expect(()=>fitNeckMeasurements(x.map(()=>NaN))).toThrow(/21 finite/)
    const b=fitNeckMeasurements(x.map(t=>t*4))
    expect(b.limited).toBe(true)
    expect(b.xyz.flat().every(Number.isFinite)).toBe(true)
    expect(neckBind(a).xyz).not.toEqual(neckBind(shot('oru',5).pose).xyz)
  })
  it('closes both endpoints without reversing a frame in all the reserved actions',()=>{
    let bad=0,worst=0,count=0
    for(const body of bodies)for(const key of keys){
      const v=stage(shot('oru',key,0,{},body))
      const n=neckSurface(v)
      if(n.authored||!n.xyz.flat().every(Number.isFinite)||!n.lengths.every(x=>x>.03))bad++
      for(const m of n.motion){
        if(Math.abs(dot(cross(m.x,m.y),m.z)-1)>1e-7)bad++
      }
      const rest=n.rest.points
      const points=['neck','lower','upper','head']
      for(const [i,key]of ['neck01','neck02','neck03'].entries()){
        const m=n.links[key]!
        // Bone matrices are rigid. On a sparse capture the fitted
        // rest length can differ from the closed link length. Test
        // its actual start and direction without assuming a stretch.
        const start=transform(m,rest[points[i]!]!),tip=transform(m,rest[points[i+1]!]!)
        const end=add(start,sub(tip,start),n.lengths[i]!/n.bindLengths[i]!)
        worst=Math.max(worst,dist(start,n.chain[i]!),dist(end,n.chain[i+1]!),
          Math.abs(dist(start,tip)-n.bindLengths[i]!))
      }
      worst=Math.max(worst,dist(n.chain[0]!,v.get('neck')),dist(n.chain[3]!,v.get('head')),
        dist(n.hinge,transform(n.jaw,rest.jaw!)))
      count++
    }
    expect(count).toBe(256)
    expect(worst).toBeLessThan(1e-6)
    expect(bad).toBe(0)
  },20000)
  it('moves the skull as a rigid object, leaves the torso alone and preserves each link',()=>{
    for(const body of bodies){
      const pose=shot('ama',22,0,{},body).pose
      const changed=editLifePose(pose,move)
      expect(pose.neckLinks).toBeUndefined()
      const n=neckChain(changed),a=neckChain(pose)
      expect(n.authored).toBe(true)
      expect(dist(n.chain[3]!,a.chain[3]!)).toBeGreaterThan(.035)
      const head=['chin','top','head','leftEye','rightEye']
      const dist2=(p:typeof pose,i:string,j:string)=>dist(p.points[i]!,p.points[j]!)
      for(const k of head)for(const j of head)expect(dist2(changed,k,j)).toBeCloseTo(dist2(pose,k,j),11)
      for(const k of Object.keys(pose.points))if(!head.includes(k))expect(changed.points[k]).toEqual(pose.points[k])
      expect(neckBind(changed)===neckBind(pose)).toBe(true)
      const next=editLifePose(changed,[{part:'neck',turn:[-15,5,7]}])
      for(const [i,l]of a.lengths.entries()){
        expect(n.lengths[i]).toBeCloseTo(l,11)
        expect(neckChain(next).lengths[i]).toBeCloseTo(l,11)
      }
      const trim=editLifePose(changed,[{part:'head',turn:[-4,8,0]}])
      expect(trim.points.head).toEqual(changed.points.head)
      expect(trim.neckLinks).toEqual(changed.neckLinks)
      expect(trim.points.chin).not.toEqual(changed.points.chin)
    }
  })
  it('keeps authored joints with the chest and full body, independent of move order',()=>{
    const pose=shot('oru',22).pose
    const change=[{part:'body' as const,turn:[-51,7,9] as V,by:[1,2,3] as V},{part:'chest' as const,turn:[8,-23,1] as V}]
    const a=editLifePose(pose,[...move,...change])
    const b=editLifePose(pose,[...change,...move])
    const compare=(p:typeof a)=>[...Object.values(p.points),p.neckLinks!.lower,p.neckLinks!.upper,...p.neckLinks!.across]
    const v=compare(b)
    expect(Math.max(...compare(a).map((u,i)=>dist(u,v[i]!)))).toBeLessThan(1e-7)
    const at=(p:typeof a)=>neckSurface(stage({...shot('oru',22),pose:p})).xyz
    const q=at(b)
    expect(Math.max(...at(a).map((u,i)=>dist(u,q[i]!)))).toBeLessThan(1e-7)
    const direct=directLifePose(pose,{neck:{turn},head:{turn:[-5,1,4]}})
    expect(direct.moves.map(k=>k.part)).toEqual(['neck','head'])
    expect(editLifePose(pose,direct.moves)).toEqual(direct.pose)
    expect(editLifePose(pose,[{part:'neck',turn:O}])).toEqual(pose)
  })
  it('rejects ambiguous edit instructions and broken transverse frames',()=>{
    const p=editLifePose(shot('oru',11).pose,move)
    expect(lifeCues.safeParse(JSON.parse(JSON.stringify(p))).success).toBe(true)
    for(const edit of [{by:O},{to:X},{turn,hold:['rightHand']},{collar:[1,2]},{}]){
      expect(lifeMoves.safeParse([{part:'neck',...edit}]).success).toBe(false)
    }
    const n=p.neckLinks!
    expect(lifeCues.safeParse({...p,neckLinks:{...n,across:[X,O,X]}}).success).toBe(false)
    expect(lifeCues.safeParse({...p,neckLinks:{...n,lower:n.upper}}).success).toBe(false)
  })
  it('preserves an existing look directive when changing from a fixed pivot to a moving neck',()=>{
    for(const index of [1,7,12,22,54]){
      const source=shot('oru',index)
      const start=editLifePose(source.pose,[{part:'chest',turn:[12,-26,24]}])
      const old=editLifePose(start,[{part:'head',turn:[-22,12,18]}])
      const target=editLifePose(old,[{part:'body',by:[1,1,1]}])
      const pose=editLifePose(start,[{part:'neck',turn:neckTurnTo(start,target)}])
      const a=stage({...source,pose:old}),b=stage({...source,pose})
      expect(dist(a.get('head'),b.get('head'))).toBeGreaterThan(.015)
      for(const k of ['x','y','z']as const)expect(dist(a.head[k],b.head[k])).toBeLessThan(1e-9)
      for(const k of ['chin','top','leftEye','rightEye']){
        expect(dist(sub(a.get(k),a.get('head')),sub(b.get(k),b.get('head')))).toBeLessThan(1e-9)
      }
    }
  })
  it('matches the portrait camera at a nonzero skull mount without distorting the basis',()=>{
    const base=shot('ama',22)
    const pose=editLifePose(base.pose,move)
    const skin=neckSurface(stage({...base,pose}))
    for(const azimuth of [-180,-97,-36,0,47,119,179])for(const elevation of [-53,1,52]){
      const v=stage({...base,pose,azimuth,elevation,actor:'oru'})
      const q=portraitSeat(v,[0,-.22,-.14])
      expect(dist(q.point(q.mount),v.get('head'))).toBeLessThan(1e-10)
      const xyz=neckSurface(v).xyz
      expect(Math.max(...skin.xyz.map((p,i)=>dist(p,xyz[i]!)))).toBeLessThan(1e-10)
      for(const u of [X,Y,Z]){
        const p=sub(q.point(add(q.mount,u)),v.get('head'))
        const dir:V=[dot(v.x,p)/q.height,dot(v.y,p)/q.height,dot(v.eye,p)/q.height]
        expect(dist(dir,rotate(u,q.rotation))).toBeLessThan(1e-8)
      }
      expect(()=>portraitSeat(v,O,0)).toThrow(/positive/)
    }
  })
  it('retains the classic figure option and seats a constructed head on the fitted pivot',()=>{
    const f=frame([.12,.73,-.04],[-31,11,22])
    const a=neckStyle.parse({}),b=neckStyle.parse({motion:'fitted',length:1.12})
    expect(carryHead(f,a,turn).chain).toBeUndefined()
    expect(carryHead(f,b,O).travel).toEqual(O)
    const n=neckModel(b,f,turn)
    expect(dist(n.skull.point(localMount()),n.pivot)).toBeLessThan(1e-10)
    const z=neckTurn(turn,b.length)
    const fixed=neckTurn(O,b.length)
    for(let i=1;i<4;i++)expect(dist(z.after[i-1]!,z.after[i]!)).toBeCloseTo(dist(fixed.after[i-1]!,fixed.after[i]!),12)
    expect(z.local(1).shift).toEqual(z.travel)
    expect(z.local(1).turn).toEqual(turn)
    let step=0
    for(let i=1;i<=160;i++)step=Math.max(step,dist(z.local(i/160).shift,z.local((i-1)/160).shift))
    expect(step).toBeLessThan(.005)
  })
  it('uses fitted neck ink across drawing passes and leaves the classic option available',()=>{
    for(const pass of ['lines','color','ink','structure','form','silhouette'] as const){
      const job=shot('ama',10,0,{azimuth:-132,elevation:30,pass})
      const svg=lifeSvg(job)
      const label=pass==='structure'?'neck-chain':'neck-skin'
      expect(svg.includes('data-part="'+label+'"')).toBe(true)
      expect(lifeSvg({...job,neck:'classic'}).includes('data-part="'+label+'"')).toBe(false)
      expect(/NaN|Infinity|undefined|<filter|<image|<script/.test(svg)).toBe(false)
      expect(new Resvg(svg,{fitTo:{mode:'width',value:212},font:{loadSystemFonts:false}}).render().width).toBe(212)
    }
  })
  it('replays a directed neck turn, original controls and measurements through the CLI',()=>{
    const root=mkdtempSync(join(tmpdir(),'neck-test-'))
    try{
      const out=join(root,'detailed')
      const direct=JSON.stringify({neck:{turn},head:{turn:[-3,2,0]}})
      lifeCommand('oru',{pose:'23',out,direct,portrait:'true',azimuth:'-43',elevation:'2'})
      const read=(key:string)=>readFileSync(join(out,key),'utf8')
      const report=JSON.parse(read('report.json')),portrait=JSON.parse(read('portrait.json'))
      expect(report.neck.source).toBe('authored')
      expect(report.neck.chain).toHaveLength(4)
      expect(portrait.sharedDepth).toBe(true)
      expect(portrait.warnings).toEqual([])
      expect(portrait.counts.clipped).toBe(0)
      expect(portrait.counts.faces).toBeGreaterThan(40000)
      const svg=read('portrait.svg')
      expect(svg.length).toBeGreaterThan(150000)
      expect(svg.includes('oru-portrait')).toBe(true)
      expect(/NaN|Infinity|undefined|<image|<filter/.test(svg)).toBe(false)
      const replay=lifeSource('',{out:root,source:join(out,'source.json')})
      expect(lifeSvg(replay.input)===read('drawing.svg')).toBe(true)
      expect(replay.input.pose.neckLinks?.lower).toEqual(report.neck.chain[1])
      expect(lifeSource('ama',{out:root,neck:'classic'}).input.neck).toBe('classic')
    }finally{rmSync(root,{recursive:true,force:true})}
  },45000)
})
