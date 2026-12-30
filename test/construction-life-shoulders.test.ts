import {describe,it,expect} from 'vitest'
import {Resvg} from '@resvg/resvg-js'
import {shot} from '../examples/life/poses.mts'
import {lift} from '../examples/life/shoulders/motion.mts'
import {dist,dot,sub,add,rotate,mix,type V} from '../src/construction/space'
import {sides} from '../src/construction/life/cues'
import {bindShape,drivers,topology,fitMeasurements,measures} from '../src/construction/life/bind'
import {shoulderPivot} from '../src/construction/life/shoulder'
import {stage} from '../src/construction/life/model'
import {deform,lifeSurface} from '../src/construction/life/surface'
import {editLifePose,lifeMoves} from '../src/construction/life/adjust'
import {directLifePose} from '../src/construction/life/direct'
import {lifeSvg,onPaper} from '../src/construction/life/drawing'
import {suit} from '../src/construction/life/torso'
import {uniform} from '../src/construction/life/uniform'
import {bodyStudy} from '../src/construction/life/form'
import {head} from '../src/construction/life/head'
import {tools} from '../src/construction/life/ink'
import {lifeSource,lifeCommand} from '../src/tools/life-cli'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

describe('MakeHuman shoulder construction',()=>{
  it('interpolates a connected surface with normalized, bounded influence',()=>{
    const {faces,drivers:bytes}=topology()
    const base=shot('oru',22)
    const shell=lifeSurface(stage(base))
    expect(shell.xyz.length).toBe(4038)
    expect(faces.length/3).toBe(7876)
    expect(bytes.length).toBe(shell.xyz.length*8)
    expect(shell.motion).toHaveLength(drivers.length)
    let bad=0
    for(let i=0;i<bytes.length;i+=8){
      if(Math.max(...bytes.subarray(i,i+4))>=drivers.length)bad++
      if(bytes.subarray(i+4,i+8).reduce((a,b)=>a+b)!==255)bad++
    }
    expect(bad).toBe(0)
    expect(Math.min(...faces)).toBe(0)
    expect(Math.max(...faces)).toBeLessThan(shell.xyz.length)
    expect(shell.motion.every(m=>Math.abs(dot(m.x,m.y))<1e-6&&Math.abs(dot(m.z,m.z)-1)<1e-6)).toBe(true)
    const stiff=deform(shell.rest.xyz,shell.motion,true)
    expect(stiff.some((p,i)=>dist(p,shell.xyz[i]!)>.035)).toBe(true)
  })
  it('uses only finite rest measurements and flags a build beyond its fitted range',()=>{
    const pose=shot('ama',5).pose
    const values=measures(pose)
    expect(values.length).toBe(19)
    expect(fitMeasurements(values)).toBe(bindShape(pose))
    expect(()=>fitMeasurements(values.slice(1))).toThrow(/19 finite/)
    expect(()=>fitMeasurements(values.map(()=>NaN))).toThrow(/19 finite/)
    const extreme=fitMeasurements(values.map(x=>x*3))
    expect(extreme.limited).toBe(true)
    expect(extreme.xyz.flat().every(Number.isFinite)).toBe(true)
  })
  it('keeps shape and socket positions independent of the camera and clothing',()=>{
    const a=shot('ama',54,3),b=stage(a),c=stage({...a,actor:'oru',azimuth:-146,elevation:-11})
    const A=lifeSurface(b),B=lifeSurface(c)
    expect(A.xyz).toEqual(B.xyz)
    expect(A.rest.limited).toBe(false)
    expect(A.rest.xyz).not.toEqual(bindShape(shot('oru',54).pose).xyz)
    expect(b.pt(A.xyz[45]!)).not.toEqual(c.pt(B.xyz[45]!))
  })
  it('can turn one shoulder around its own two pivots without yawing the torso',()=>{
    const job=shot('ama',22)
    const pose=editLifePose(job.pose,[{part:'leftShoulder',collar:[16,-8],socket:[26,17]}])
    const a=stage(job),b=stage({...job,pose})
    expect(a.chest).toEqual(b.chest)
    expect(bindShape(job.pose).points).toEqual(bindShape(pose).points)
    for(const k of ['leftCollar','rightShoulder','leftWrist','leftIndex','rightF53','head','rightScapula']){
      expect(a.get(k)).toEqual(b.get(k))
    }
    const p=shoulderPivot(a.job.pose,'left'),q=shoulderPivot(pose,'left')
    expect(dist(p.joint,q.joint)).toBeGreaterThan(.12)
    expect(dist(q.collar,q.blade)).toBeCloseTo(dist(p.collar,p.blade),11)
    expect(dist(q.blade,q.joint)).toBeCloseTo(dist(p.blade,p.joint),11)
    expect(lifeMoves.safeParse([{part:'leftShoulder',to:[1,1,1]}]).success).toBe(false)
    expect(lifeMoves.safeParse([{part:'head',collar:[4,7],turn:[1,1,1]}]).success).toBe(false)
  })
  it('stops the manual swing before it breaks a planted contact on either side',()=>{
    let limited=0,full=0
    for(const frame of ['ama','oru','tall','compact'] as const)for(const side of sides){
      const source=shot('oru',22,0,{},frame),p=shoulderPivot(source.pose,side)
      for(const angle of [-24,-5,12,24]){
        const t=p.planted([angle,5],[angle*1.4,5])
        if(t.fraction===1)full++
        else limited++
        const target=editLifePose(source.pose,[{
          part:side==='left'?'leftShoulder':'rightShoulder',collar:t.collar,socket:t.socket,
        }])
        expect(target.points[side+'Wrist']).toEqual(p.wrist)
        expect(target.points[side+'Shoulder']).toEqual(t.joint)
        expect(stage({...source,pose:target}).limb(side,'Arm').chain.residual).toBeLessThan(1e-6)
      }
    }
    expect(limited).toBeGreaterThan(0)
    expect(full).toBeGreaterThan(0)
  })
  it('moves the shoulder in the local frame and preserves captured limb lengths',()=>{
    const a=shot('oru',22).pose
    const by:V=[-.25,.97,1.21],angles:V=[17,-28,43]
    const b=editLifePose(a,[{part:'body',turn:angles}])
    const p=shoulderPivot(a,'right'),q=shoulderPivot(b,'right')
    const m=p.at(add(p.wrist,by)),n=q.at(add(q.wrist,rotate(by,angles)))
    expect(dist(rotate(m.joint,angles),n.joint)).toBeLessThan(1e-6)
    expect(dist(rotate(m.blade,angles),n.blade)).toBeLessThan(1e-6)
    expect(dist(m.joint,p.joint)).toBeGreaterThan(.006)
  })
  it('raises the arm without sliding a hand or changing the other socket',()=>{
    for(const actor of ['oru','ama'] as const)for(const side of sides){
      let prev:V|undefined
      for(const t of [0,18,36,54,72,90,108,126,144,162,170]){
        const {before,fitted}=lift(actor,actor,side,t,22)
        const p=shoulderPivot(before.pose,side),q=shoulderPivot(fitted.pose,side)
        expect(p.wrist).toEqual(q.wrist)
        expect(dist(q.wrist,q.joint)).toBeLessThanOrEqual(q.upper+q.lower+.00001)
        const other=side==='left'?'right':'left'
        expect(before.pose.points[other+'Shoulder']).toEqual(fitted.pose.points[other+'Shoulder'])
        if(prev)expect(dist(q.joint,prev)).toBeLessThan(.166)
        if(t===170)expect(dot(sub(q.joint,p.joint),stage(before).chest.y)).toBeGreaterThan(.206)
        prev=q.joint
      }
    }
  })
  it('clamps a long reach after motion of the collar and keeps recorded edits explicit',()=>{
    const source=shot('oru',7),p=source.pose
    for(const mode of ['follow','brace','fixed'] as const){
      const r=directLifePose(p,{leftHand:{shoulder:mode,by:[4,3,1]}})
      expect(r.limited).toContain('leftHand')
      expect(editLifePose(p,r.moves)).toEqual(r.pose)
      expect(stage({...source,pose:r.pose}).limbs.leftArm.chain.residual).toBeLessThan(1e-6)
      expect(r.pose.points.rightWrist).toEqual(p.points.rightWrist)
      if(mode==='fixed')expect(r.pose.points.leftShoulder).toEqual(p.points.leftShoulder)
    }
    const d=editLifePose(p,[{part:'leftHand',by:[-.03,.21,.25]}])
    expect(d.points.leftShoulder).toEqual(p.points.leftShoulder)
    const bound=editLifePose(p,[{part:'rightHand',to:[-.97,-.26,-.79],shoulder:'brace'}])
    expect(bound.points.rightWrist).toEqual([-.97,-.26,-.79])
    expect(bound.points.rightShoulder).not.toEqual(p.points.rightShoulder)
  })
  it('reports an unreachable raw contact and verifies the braced support after a chest turn',()=>{
    const root=mkdtempSync(join(tmpdir(),'shoulder-test-'))
    const corrected=[{"part":"chest","turn":[-1.7,4.8,14.1]},{"part":"rightHand","to":[-0.975,-0.26,-0.79],"shoulder":"brace"}]
    try{
      for(const turn of [false,true]){
        const out=join(root,turn?'braced':'overreached')
        const move=JSON.stringify(turn?corrected:corrected.slice(1))
        const result=lifeCommand('oru',{pose:'Perch',out,move})
        if(!('unreached' in result))throw Error('Expected a drawing')
        const report=JSON.parse(readFileSync(join(out,'report.json'),'utf8'))
        expect(report.unreached).toEqual(result.unreached)
        expect(report.parts.rightArm.anchor).toEqual([-.975,-.26,-.79])
        if(turn){
          expect(result.unreached).toEqual([])
          expect(report.parts.rightArm.residual).toBeLessThan(1e-7)
        }else{
          expect(result.unreached.map(r=>r.part)).toEqual(['rightArm'])
          expect(result.unreached[0]!.residual).toBeCloseTo(.16546,4)
        }
      }
    }finally{rmSync(root,{recursive:true,force:true})}
  })
  it('shows a near sleeve in front of the face and hides it from the reverse view',()=>{
    for(const pass of ['color','form'] as const)for(const near of [true,false]){
      const v=stage(shot('oru','culturalibre_wizard_with_sceptre_1',0,{
        azimuth:near?57:-123,elevation:near?-15:15,pass,
      }))
      const g=tools(v),svg=lifeSvg(v.job)
      const render=(art:string)=>new Resvg(art).render().pixels
      const pixels=(art:string)=>render(svg.slice(0,svg.indexOf('<g '))+onPaper(v,art)+'</svg>')
      const arm=pixels(pass==='form'?bodyStudy(g):uniform(g,suit(v)))
      const portrait=pixels(head(tools({...v,job:{...v.job,pass:'color'}})))
      const full=render(svg),m=v.limbs.leftArm
      const [cx,cy]=v.pt(v.skull)
      const {width,height}=v.job
      let correct=0,wrong=0
      for(let i=0;i<=20;i++){
        const p=i<10?mix(m.a,m.b,i/10):mix(m.b,m.c,(i-10)/10)
        const [x,y]=v.pt(p)
        if(Math.hypot(x-cx,y-cy)>45||Math.abs(v.depth(p)-v.depth(v.skull))<.38)continue
        const j=4*(Math.round((x-v.center[0])*v.zoom/100+width/2)+width*Math.round((y-v.center[1])*v.zoom/100+height/2))
        if(arm[j+3]!==255||portrait[j+3]!==255)continue
        const rgb=(p:Uint8Array)=>p.subarray(j,j+3).join(',')
        if(rgb(arm)===rgb(portrait))continue
        if(rgb(full)===rgb(near?arm:portrait))correct++
        if(rgb(full)===rgb(near?portrait:arm))wrong++
      }
      expect(correct).toBeGreaterThanOrEqual(7)
      expect(wrong).toBe(0)
    }
  })
  it('rebuilds the same mask, construction, practice suit and old drawing with the CLI',()=>{
    const current=lifeSource('oru',{out:'check',pose:'run01',pass:'form'}).input
    expect(current.shoulders).toBe('fitted')
    expect(lifeSvg(current)).toContain('data-part="fitted-form"')
    expect(lifeSvg({...current,pass:'structure'})).toContain('data-part="shoulder-chain"')
    const legacy=lifeSource('ama',{out:'check',pose:'standing04',shoulders:'classic'}).input
    expect(lifeSvg(legacy)).not.toContain('data-part="bodice"')
    for(const pass of ['ink','lines','form','color','structure','silhouette'] as const){
      const v=shot('ama',54,0,{pass,elevation:-33,azimuth:145})
      const svg=lifeSvg(v)
      expect(svg).not.toMatch(/NaN|Infinity|undefined|<filter|<image|<script/)
      expect(new Resvg(svg,{fitTo:{mode:'width',value:238},font:{loadSystemFonts:false}}).render().width).toBe(238)
    }
  })
})
