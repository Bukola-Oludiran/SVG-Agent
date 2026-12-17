import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { XMLSerializer } from '@xmldom/xmldom'
import { parseFilm, compileMotion, evaluateFilm, inspectSvg } from '../../scripts/image-rig/handoff.mjs'
import { render } from '../../scripts/image-rig/review.mjs'
import { wrap } from '../../scripts/image-rig/surfaces.mjs'
import { decode } from '../../scripts/image-rig/png.mjs'
import { sha256 } from '../../scripts/image-rig/release.mjs'
import { shift } from './pickup.mjs'

export function compare(a,b,sheet) {
  const targets=new Set(sheet.layers.find(l=>l.id==='eyes').drawings)
  const clocks=[a,b].map(f=>compileMotion(f.projects.study.motion))
  const frames=[]
  for(let frame=0;frame<48;frame++){
    const [left,right]=[a,b].map(f=>evaluateFilm(f,frame))
    assert.deepEqual(left,right,'Camera or shot clock changed at frame '+frame)
    const [orig,edit]=clocks.map(c=>c.sample(left.motionTime))
    const locked=rows=>rows.filter(s=>!targets.has(s.target))
    assert.deepEqual(locked(orig),locked(edit),'Unrelated movement at '+frame)
    function active(samples,layer) {
      const on=samples.filter(s=>s.property==='visible'&&s.value===1&&layer.drawings.includes(s.target))
      assert.equal(on.length,1,'Expected one drawing on '+layer.id)
      return on[0].target
    }
    const pose=rows=>Object.fromEntries(sheet.layers.map(l=>[l.id,active(rows,l)]))
    const before=pose(orig),after=pose(edit)
    frames.push({frame,camera:left.camera,locked:sha256(JSON.stringify(locked(orig))),before,after,
      rods:orig.filter(s=>s.target.endsWith('-antenna'))})
  }
  assert.deepEqual(frames.filter(f=>f.before.eyes==='closed').map(f=>f.frame),[21,22])
  assert.deepEqual(frames.filter(f=>f.after.eyes==='closed').map(f=>f.frame),[25,26])
  for(let f=0;f<48;f++)
    assert.equal(frames[f].after.eyes,frames[f>=23&&f<30?f-4:f>=19&&f<23?18:f].before.eyes)
  return frames
}

function contact(byId,n) {
  const xml=new XMLSerializer()
  const mask=svg=>render(wrap(n,svg),n).pixels
  const body=id=>xml.serializeToString(byId.get(id))
  const shell=mask(body('case'))
  function count(pixels,x,y) {
    let overlap=0
    for(let j=y-6;j<=y+6;j++)for(let i=x-6;i<=x+6;i++){
      const q=4*(j*n+i)+3
      if(shell[q]>=128&&pixels[q]>=128)overlap++
    }
    return overlap
  }
  return ({rods,before})=>{
    const counts=rods.map(({target,value,pivot:{x,y}})=>
      count(mask('<g transform="rotate('+value+' '+x+' '+y+')">'+body(target)+'</g>'),x,y))
    const fire=byId.get(before.blaze).cloneNode(true)
    fire.setAttribute('opacity','1')
    counts.push(count(mask(xml.serializeToString(fire)),633,510))
    assert.equal(counts.length,3)
    assert.ok(counts.every(v=>v>=20),'Lost visible attachment '+counts)
    return counts
  }
}

export function verify(folder) {
  const read=f=>readFileSync(join(folder,f))
  const json=f=>JSON.parse(read(f))
  const [a,b]=['original','revision'].map(d=>parseFilm(json(d+'/film.json')))
  const sheet=json('source/exposures.json')
  assert.deepEqual(shift(sheet,'eyes',19,26,4),json('pickup/exposures.json'))
  for(const name of ['motion.json','events.json','shot.json','art.svg'])
    assert.ok(read('source/'+name).equals(read('pickup/'+name)))
  assert.equal(a.projects.study.asset.source,b.projects.study.asset.source)
  const n=a.width
  assert.deepEqual([n,a.height,a.fps,a.shots[0].durationFrames],[1254,1254,24,48])
  assert.equal(sha256(read('source/art.svg')),json('asset.json').art)
  const {byId}=inspectSvg(a.projects.study.asset.source)
  const anchors=contact(byId,n)
  const frames=compare(a,b,sheet)
  const probes=json('contacts/report.json')
  assert.ok(probes.ok&&probes.frames.length===48&&probes.deterministic)
  const runs=['movie','later'].map((d,i)=>{
    const m=json(d+'/manifest.json')
    assert.ok(m.mp4Complete&&m.deterministic&&m.recheckedFrames.length===48&&m.diagnostics.length===0)
    assert.equal(m.sourceSha256,sha256(read((i?'revision':'original')+'/film.json')))
    return m.frames.map((p,f)=>{
      assert.equal(f,p.frame)
      const bytes=read(d+'/'+p.file)
      assert.equal(sha256(bytes),p.sha256)
      return bytes
    })
  })
  let minRadius=n
  const changed=[]
  for(const row of frames){
    const f=row.frame
    const [p,q]=runs.map(r=>decode(r[f],n,n))
    const probe=probes.frames[f]
    assert.equal(probe.pairs.length,3)
    assert.equal(probe.time,f/24)
    row.maxGap=Math.max(...probe.pairs.map(pair=>pair.gapPx))
    assert.ok(row.maxGap<0.01)
    row.shared=anchors(row)
    let diff=0,outside=0
    for(let i=0;i<n*n;i++){
      const offset=4*i,x=i%n,y=Math.floor(i/n)
      if(p.readUInt32LE(offset)!==q.readUInt32LE(offset)){
        diff++
        if(x<320||x>=768||y<584||y>=845)outside++
      }
      if(p[offset+1]<220)minRadius=Math.min(minRadius,n/2-Math.hypot(x-n/2,y-n/2))
    }
    assert.equal(outside,0,'Changed protected pixels at '+f)
    assert.equal(diff>0,row.before.eyes!==row.after.eyes,'Unexpected eye change at '+f)
    if(diff)changed.push(f)
    row.diff=diff
    row.outside=outside
    // Check the actual blink interiors against the known opaque lid color.
    for(const [pose,pix] of [[row.before,p],[row.after,q]])if(pose.eyes==='closed'){
      for(const [x,y] of [[408,686],[643,684],[421,733],[622,730]]){
        const pos=(y*n+x)*4
        assert.equal(pix.toString('hex',pos,pos+3),'fbb502')
      }
    }
  }
  assert.ok(minRadius>0,'Circular crop clips the silhouette')
  return {pass:true,changed,minimumCircleMargin:minRadius,
    maximumGap:Math.max(...frames.map(r=>r.maxGap)),
    minimumShared:[0,1,2].map(i=>Math.min(...frames.map(r=>r.shared[i]))),frames}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const report=verify(process.argv[2])
  writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n',{flag:'wx'})
  const {frames,...summary}=report
  console.log(summary)
}
