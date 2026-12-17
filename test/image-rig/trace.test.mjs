import assert from 'node:assert/strict'
import { test } from 'node:test'
import { existsSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import { fixture } from './fixture.mjs'
import { checkout, sha256 } from '../../scripts/image-rig/release.mjs'
import { readPlan, reduceLayers } from '../../scripts/image-rig/geometry.mjs'
import { check, references, render } from '../../scripts/image-rig/review.mjs'

const examples = join(checkout, 'examples/image-rig')
const key = 'study/v1'
const plan = join(examples,'edge-study.json')
const read = p => JSON.parse(readFileSync(p))
function study(t) {
  const f = fixture(t)
  const png = new Resvg(readFileSync(join(examples,'edge-study.svg'))).render().asPng()
  writeFileSync(f.png,png)
  const { dir } = f.ok('init',key,'--mode','import','--use','static')
  f.ok('ingest',key,'--file',f.png)
  f.ok('accept',key,'--hash',sha256(png))
  return { ...f, dir, trace: (name,...options) =>
    f.ok('trace',key,'--run',name,'--plan',plan,...options) }
}

test('repeatable raw polygons, fitted curves and small previews on a non-square cutout', t => {
  const { trace, dir, fail } = study(t)
  const sealed = readFileSync(join(dir,'job.json'))
  const first = trace('first')
  const reportPath = join(first.path,'report.json')
  const report = read(reportPath)
  assert.equal(report.backend,'vtracer')
  assert.equal(report.variants.length,4)
  assert.equal(report.variants.find(v=>v.label==='local').pass,true)
  for (const v of report.variants) {
    assert.equal(sha256(readFileSync(join(first.path,v.label+'.raw.json'))),v.polygons)
    assert.equal(sha256(readFileSync(join(first.path,v.label+'.svg'))),v.geometry)
    assert.equal(v.scores.length,3)
    assert.ok(v.scores.some(score=>score.light!==score.dark))
  }
  const svg = readFileSync(join(first.path,'static.svg'),'utf8')
  assert.doesNotMatch(svg,/<image|href=|<script/)
  const pixel = (x,y) => raster.slice(4*(192*(y+32)+x),4*(192*(y+32)+x+1))
  const raster = render(svg,192).pixels
  assert.equal(pixel(55,60)[3],0) // hole
  assert.equal(pixel(25,60)[3],255)
  assert.equal(pixel(145,38)[3],255) // detached island
  assert.ok(pixel(150,19)[3]>200) // two-pixel stroke
  assert.ok(pixel(123,82)[1]>pixel(176,82)[1]) // gradient order
  const second = trace('second','--compare',reportPath)
  assert.deepEqual(second.comparison,[])
  assert.deepEqual(readFileSync(join(dir,'job.json')),sealed)
  fail('trace',key,'--run','first')
  report.versions.node = 'different'
  const previous = join(dir,'older.json')
  writeFileSync(previous,JSON.stringify(report))
  assert.deepEqual(trace('versions','--compare',previous).comparison,['versions.node'])
})

test('explicit reference run identifies lost ink and blocks failed export', t => {
  const { trace } = study(t)
  const result = trace('alternate','--backend','reference','--select','225')
  const report = read(join(result.path,'report.json'))
  assert.equal(report.backend,'reference')
  assert.equal(report.selected,null)
  assert.equal(existsSync(join(result.path,'static.svg')),false)
  const compact = report.variants.find(x=>x.label==='225')
  assert.ok(compact.scores.every(s=>s.dark<4 && s.regions.some(p=>p.id==='island'&&!p.pass)))
  assert.ok(report.variants.find(x=>x.label==='local').pass)
})

test('sealed intake, paths and source-bound plan are checked before writing', t => {
  const { ok, fail, dir, production } = study(t)
  ok('init','pending/v1','--mode','import','--use','static')
  fail('trace','pending/v1','--run','test')
  fail('trace',key,'--run','../escape')
  fail('trace',key,'--run','wrong','--plan',join(examples,'mascot.json'))
  fail('trace',key,'--run','unknown','--backend','guess')
  const folder = join(dir,'traces')
  assert.equal(existsSync(folder),false)
  symlinkSync(production,folder)
  fail('trace',key,'--run','test')
  assert.deepEqual(readdirSync(production),['reference.png'])
})

test('local cleanup preserves paint order, complete holes, marked flecks and thin lines', () => {
  const rect = (x,y,w,h) => [{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}]
  const shape = (...contours) => ({ fill:'#face00',contours })
  const layers = [shape(rect(2,2,20,20),rect(6,5,4,5)),shape(rect(26,8,2,2)),
    shape(rect(36,8,2,2)), shape(rect(5,24,70,1))]
  const parts = [{ id:'spot',box:[25,7,5,5] }]
  const result = reduceLayers(layers,readPlan({parts},90,40))
  assert.deepEqual(result.layers,[layers[0],layers[1],layers[3]])
  assert.deepEqual(result.removed.map(x=>x.index),[2])
  const simplify = readPlan({parts:[{...parts[0],mode:'simplify'}]},90,40)
  assert.equal(reduceLayers(layers,simplify).layers.length,2)
  const edit = {...parts[0], mode:'redraw',paint:[{fill:'#112233',points:[[25,7],[29,10],[28,11]]}]}
  assert.equal(reduceLayers(layers,readPlan({parts:[edit]},90,40)).layers.at(-1).fill,'#112233')
  assert.throws(()=>readPlan({parts:[{ ...edit,box:[1,2,3,4]}]},90,40),/outside/)
  assert.throws(()=>readPlan({parts:[...parts,...parts]},90,40),/Invalid region/)
})

test('an erased pupil fails local review despite a small global error', () => {
  const eye = '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="white"/><circle cx="200" cy="200" r="10"/></svg>'
  const broken = eye.replace(/<circle[^>]+>/,'')
  const plan = readPlan({parts:[{id:'pupil',box:[187,187,26,26]}]},512,512)
  const src = { width:512,height:512,data:render(eye,512).pixels }
  for (const ref of references(src,plan)) {
    assert.ok(check(ref,render(eye,ref.size).pixels,render(eye,256).pixels).pass)
    const damaged = check(ref,render(broken,ref.size).pixels,render(broken,256).pixels)
    assert.ok(damaged.dark<1)
    assert.equal(damaged.regions[0].pass,false)
    assert.equal(damaged.pass,false)
  }
})

test('named whole-image settings match the same numeric settings',t=>{
  const {trace}=study(t)
  for(const [name,number] of [['fine','6'],['balanced','64'],['compact','225']]){
    const a=trace(name,'--select',name)
    const b=trace('numeric-'+number,'--select',number)
    assert.equal(a.selected,b.selected)
    const variant=p=>read(join(p.path,'report.json')).variants.find(v=>v.label===number)
    assert.equal(variant(a).geometry,variant(b).geometry)
    if(a.selected)assert.equal(a.selected,number)
  }
})
