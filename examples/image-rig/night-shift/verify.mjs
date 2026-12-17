import assert from 'node:assert/strict'
import { readFileSync,writeFileSync } from 'node:fs'
import { join,resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { XMLSerializer } from '@xmldom/xmldom'
import { compileMotion,evaluateFilm,parseFilm,inspectSvg } from '../../../scripts/image-rig/handoff.mjs'
import { render } from '../../../scripts/image-rig/review.mjs'
import { decode } from '../../../scripts/image-rig/png.mjs'
import { sha256 } from '../../../scripts/image-rig/release.mjs'
import { action,frames,fps } from './acting.mjs'
import { sleeve,shoulder } from './studio.mjs'

const n=1000
function inkChecker(art) {
  const {byId}=inspectSvg(art)
  const serializer=new XMLSerializer()
  const cache=new Map()
  function mask(id,cx,cy){
    // Keep only the active group, in local pixels. This also tests contacts
    // past the right edge when the receiver carries the mug out of view.
    const el=byId.get(id).cloneNode(true)
    el.setAttribute('opacity','1')
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="'+(cx-200)+' '+(cy-200)+' 400 400">'+serializer.serializeToString(el)+'</svg>'
    return render(svg,400).pixels
  }
  const bit=(data,x,y)=>data[4*((Math.round(y)+200)*400+Math.round(x)+200)+3]>=248
  const get=(id,x,y)=>{
    if(!cache.has(id))cache.set(id,mask(id,x,y))
    return cache.get(id)
  }
  const cup=get('drink',555,750),cuff=get('cuff',415,797)
  const table=get('desk',677,836),palm=get('catcher',1090,758)
  const overlaps=(a,b,x,y,u,v,w,h)=>{
    let total=0
    for(let j=0;j<h;j++)for(let i=0;i<w;i++)
      if(bit(a,x+i,y+j)&&bit(b,u+i,v+j))total++
    return total
  }
  return (f,ids)=>{
    const p=action(f)
    const {elbow,wrist}=sleeve(p.giver)
    const hand=get(ids.grip,415,797)
    const arm=mask(ids.sleeve,...elbow)
    const seam=mask(ids.sleeve,...p.giver)
    const joint=overlaps(cuff,hand,-80,-16,-80,-16,8,33)
    const link=overlaps(cuff,seam,-108,-16,-108,-16,14,33)
    assert.ok(link>330&&joint>190,'Opened wrist at '+f)
    for(const end of [shoulder,wrist]){
      const dx=end[0]-elbow[0],dy=end[1]-elbow[1]
      assert.ok(Math.abs(Math.hypot(dx,dy)-192)<.2,'Changed arm length')
      for(let i=0;i<=16;i++){
        const u=dx*i/16,v=dy*i/16
        // The forearm has a butt cap. The cuff owns the terminal edge.
        const covered=end===wrist&&bit(cuff,elbow[0]+u-p.giver[0],elbow[1]+v-p.giver[1])
        assert.ok(bit(arm,u,v)||covered,'Broken sleeve at '+f+' sample '+i)
      }
    }
    let area=0
    for(let y=-65;y<65;y++)for(let x=-55;x<60;x++)if(bit(hand,x,y))area++
    assert.ok(area>5600&&area<10400,'Hand size at '+f)
    const supports={}
    if(f<70)supports.desk=overlaps(cup,table,101,82,-21,-4,42,6)
    if(f>=65&&f<106)supports.giver=overlaps(cup,hand,-9,-27,-9,-27,18,54)
    if(f>=97)supports.receiver=overlaps(cup,palm,98,77,-24,-4,40,12)
    assert.ok(Object.values(supports).every(v=>v>=95),'Missing support at '+f)
    return {area,joint,link,supports}
  }
}

export function verify(root) {
  const read=name=>readFileSync(join(root,name))
  const json=name=>JSON.parse(read(name))
  const meta=json('study.json')
  const art=read('source/art.svg').toString()
  assert.equal(sha256(art),meta.art)
  assert.equal(art,read('pickup/art.svg').toString())
  const checkInk=inkChecker(art)
  const runs=[['source','original','movie','contacts'],['pickup','revised','later','changed']].map(([dir,built,video,events])=>{
    const film=parseFilm(json(dir+'/film.json')),manifest=json(video+'/manifest.json')
    const report=json(events+'/report.json')
    const sheet=json(dir+'/exposures.json')
    const project=film.projects.study
    assert.deepEqual(project,json(built+'/project.json'))
    assert.equal(manifest.sourceSha256,sha256(read(dir+'/film.json')))
    assert.equal(report.inputsSha256.source,sha256(read(built+'/project.json')))
    assert.equal(report.inputsSha256.events,sha256(read(dir+'/events.json')))
    assert.ok(manifest.mp4Complete&&manifest.deterministic&&!manifest.diagnostics.length)
    assert.equal(manifest.recheckedFrames.length,frames)
    assert.ok(report.ok&&report.deterministic&&report.frames.length===frames)
    const clock=compileMotion(project.motion)
    const rows=Array.from({length:frames},(_,f)=>{
      const state=evaluateFilm(film,f)
      assert.equal(state.motionTime,f/fps)
      const samples=clock.sample(state.motionTime)
      const active=Object.fromEntries(sheet.layers.map(l=>{
        const drawings=samples.filter(s=>s.property==='visible'&&s.value===1&&l.drawings.includes(s.target))
        assert.equal(drawings.length,1)
        const name=drawings[0].target
        assert.equal(name,l.ranges.find(r=>r.start<=f&&f<r.end).drawing)
        return [l.id,name]
      }))
      const obs=report.frames[f]
      assert.equal(obs.time,f/fps)
      const gap=Math.max(...obs.pairs.map(p=>p.gapPx))
      assert.ok(gap>=0&&gap<.01,'Contact gap at '+f+' = '+gap)
      const paint=checkInk(f,active)
      assert.equal(obs.pairs.length,Object.keys(paint.supports).length)
      const png=manifest.frames[f]
      const bytes=read(video+'/'+png.file)
      assert.equal(sha256(bytes),png.sha256)
      const data=decode(bytes,n,n)
      if(f>=65&&f<106){
        const [x,y]=action(f).cup.map(Math.round)
        // The post crosses two dark finger creases. Test a strip through
        // the palm and reject any visible ivory handle between fingers.
        let skin=0
        for(let v=-19;v<=19;v++)for(let u=-6;u<=6;u++){
          const offset=((y+v)*n+x+u)*4
          if(data.toString('hex',offset,offset+3)==='bd6345')skin++
          assert.ok(data[offset+1]<180,'Handle paints over fingers at '+f)
        }
        assert.ok(skin>295,'Missing hand at '+f)
      }
      return {frame:f,shot:state.shotId,camera:state.camera,active,gap,...paint,
        lock:sha256(JSON.stringify(samples.filter(s=>['wrist','catcher','drink','head','mug-shadow'].includes(s.target))))}
    })
    return {rows,video,manifest}
  })
  const [a,b]=runs,changes=[]
  for(let i=0;i<frames;i++){
    const x=a.rows[i],y=b.rows[i]
    assert.deepEqual(x.camera,y.camera)
    assert.equal(x.lock,y.lock)
    const hand=i>=65&&i<106,turn=i>=17&&i<=26
    if(!turn)assert.equal(x.active.features,y.active.features)
    if(hand){assert.equal(x.active.grip,'wrapped');assert.equal(y.active.grip,'hook')}
    if(!hand&&!turn){
      assert.equal(a.manifest.frames[i].sha256,b.manifest.frames[i].sha256,'Unexpected edit at '+i)
      continue
    }
    const [p,q]=runs.map(r=>decode(read(r.video+'/'+r.manifest.frames[i].file),n,n))
    const [cx,cy]=action(i).giver
    let diff=0,outside=0
    for(let j=0;j<n*n;j++)if(p.readUInt32LE(j*4)!==q.readUInt32LE(j*4)){
      const u=j%n,v=Math.floor(j/n)
      diff++
      if(hand?(Math.abs(u-cx)>59||Math.abs(v-cy)>67):(u>821||v>711))outside++
    }
    assert.ok(diff>0&&outside===0,'Unprotected change '+i+' / '+outside)
    changes.push({frame:i,diff,outside})
  }
  assert.deepEqual(changes.map(c=>c.frame),meta.changed)
  const all=runs.flatMap(r=>r.rows)
  return {pass:true,maxGap:Math.max(...all.map(r=>r.gap)),handArea:[Math.min(...all.map(r=>r.area)),Math.max(...all.map(r=>r.area))],
    shared:Object.fromEntries(['desk','giver','receiver'].map(key=>[key,Math.min(...all.flatMap(r=>r.supports[key]??[]))])),
    changes,original:a.rows,revision:b.rows}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const result=verify(process.argv[2])
  writeFileSync(process.argv[3],JSON.stringify(result,null,2)+'\n',{flag:'wx'})
  const {original,revision,changes,...summary}=result
  console.log(summary,changes.length)
}
