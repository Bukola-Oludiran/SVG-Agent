import { reviseOne,digest,errorMap } from '../../../scripts/image-rig/regression.mjs'
import { assemble } from '../../../scripts/image-rig/bind.mjs'
import { render } from '../../../scripts/image-rig/review.mjs'
import { drawing } from '../../../scripts/image-rig/surfaces.mjs'
import { direct } from '../../../scripts/image-rig/performance.mjs'
import { buildShot } from '../../../scripts/image-rig/handoff.mjs'
import assert from 'node:assert/strict'

export function edits(base){
  return {
    color:reviseOne(base,'part/cuff',g=>{g.body=g.body.replace('#77dbcc','#ffb22d')}),
    blink:reviseOne(base,'timing/features',l=>{
      // Keep the mouth closing at 32. Extending alert changes the dialogue.
      const i=l.ranges.findIndex(r=>r.start===32)
      assert.equal(l.ranges[i].drawing,'profile-half')
      for(const r of l.ranges.slice(i,i+3)){r.start+=2;r.end+=2}
      l.ranges[i+3].start+=2
      l.ranges.splice(i,0,{start:32,end:34,drawing:'profile-rest'})
    }),
    hand:reviseOne(base,'timing/grip',l=>{
      const r=l.ranges.find(r=>r.start===65&&r.end===106&&r.drawing==='wrapped')
      r.drawing='hook'
    }),
    hidden:reviseOne(base,'part/neck',g=>{g.body=g.body.replace('M307 329H374','M307 312H374')})
  }
}

export function compile(p){
  const {art,plan}=assemble(p.groups,p.binding.shot.width,p.binding)
  return direct(buildShot(art,plan.motion,plan.shot,plan.exposures),p.cuts)
}
export function neutral(p){
  const b=p.binding
  const bank=b.tree.find(t=>t.id==='head').children.find(t=>t.id==='features')
  assert.deepEqual(b.tree.find(t=>t.id==='head').children.map(t=>t.id),['features'],'Static side layers on head')
  const masks={}
  for(const row of bank.drawings){
    const body=row.svg??p.groups.find(g=>g.id==='features-base').body
    const pixels=render(drawing(1000,[{id:row.id,body}]),1000).pixels
    const at=(x,y)=>pixels[(y*1000+x)*4+3]
    let gaps=0
    for(let y=250;y<390;y++)for(let x=270;x<400;x++)if(at(x,y)<250)gaps++
    assert.equal(gaps,0,'Open skull or cheek at '+row.id)
    if(/^(front|early)-/.test(row.id)){
      for(const side of ['left','right']){
        const marker='id="'+row.id+'-'+side+'-eye"'
        assert.equal(body.split(marker).length,2,'Missing or duplicate '+marker)
        const eye=body.split(marker)[1].split('</g>')[0]
        assert.equal(eye.match(/<ellipse /g)?.length,3,'Missing or duplicate eye ink')
      }
    }
    masks[row.id]=pixels
  }
  return masks
}

export function verifyLocked(p,reference){
  assert.equal(digest(p.cuts),reference.cuts,'Camera or cut changed')
  const heads=neutral(p)
  assert.equal(digest(p),reference.version,'Review this version before comparing')
  return heads
}

export function compareHeads(masks,other){
  assert.deepEqual(Object.keys(masks),Object.keys(other))
  let drift=0,pixels=0
  for(const key of Object.keys(masks)){
    const diff=errorMap(masks[key],other[key],1000)
    drift+=diff.drift;pixels+=diff.changed
  }
  assert.equal(pixels,0,'Neutral head changed')
  return {drawings:Object.keys(masks).length,drift,pixels}
}
