import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fixture } from './fixture.mjs'
import { sha256 } from '../../scripts/image-rig/release.mjs'
import { drawing } from '../../scripts/image-rig/surfaces.mjs'
import { assemble } from '../../scripts/image-rig/bind.mjs'
import { buildShot } from '../../scripts/image-rig/handoff.mjs'
import { shift } from '../../examples/image-rig/pickup.mjs'
import { compare } from '../../examples/image-rig/check-ident.mjs'

const groups=[
  {id:'shell',body:'<rect width="48" height="48" fill="#ffcc55"/>'},
  {id:'rod',body:'<path d="M18 6L24 24" stroke="#220000"/>'},
  {id:'white',body:'<circle cx="22" cy="22" r="4" fill="#ffffff"/>'},
]
const svg=drawing(48,groups)
function recipe(){
  return {
    version:1,geometry:sha256(svg),brief:'Check the pin and the independent blink.',
    shot:{width:48,height:48,frames:48,fps:24,background:'#000000',title:'Spot'},
    tree:['shell',{id:'face',children:['rod',{id:'eyes',parts:['white'],drawings:[
      {id:'open'},{id:'closing',svg:'<path d="M18 22H26" stroke="#dd6622"/>'},
      {id:'closed',svg:'<path d="M18 22H26" stroke="#220000"/>'},
    ]}]}],
    pins:[{target:'rod',base:'shell',point:[24,24]}],
    motion:{version:1,seed:101,presets:[],sequences:[],tracks:[{id:'lift',target:'rod',
      property:'rotation',pivot:{kind:'point',space:'document',x:24,y:24},
      keys:[{time:0,value:0},{time:1,value:17}]}]},
    exposures:{version:1,fps:24,frames:48,layers:[{id:'eyes',drawings:['open','closing','closed'],
      ranges:[[0,19,'open'],[19,21,'closing'],[21,23,'closed'],[23,26,'closing'],[26,48,'open']]
        .map(([start,end,drawing])=>({start,end,drawing}))}]},
  }
}
test('the handoff builds in the standard shot compiler and only the blink shifts',()=>{
  const {art,events,plan}=assemble(groups,48,recipe())
  assert.equal(events.events.length,48)
  const make=sheet=>buildShot(art,plan.motion,plan.shot,sheet)
  const pickup=shift(plan.exposures,'eyes',19,26,4)
  const a=make(plan.exposures),b=make(pickup)
  assert.equal(compare(a,b,plan.exposures).length,48)
  b.shots[0].camera[0].scale=2
  assert.throws(()=>compare(a,b,plan.exposures),/Camera/)
  b.shots[0].camera[0].scale=1
  b.projects.study.motion.tracks.find(t=>t.id==='lift').keys[1].value=14
  assert.throws(()=>compare(a,b,plan.exposures),/movement/)
  assert.throws(()=>shift(plan.exposures,'eyes',19,26,25),/room/)
  assert.deepEqual(plan.exposures,recipe().exposures)
})

test('paint order, registration, parent motion, unsafe drawings and broken targets fail',()=>{
  function invalid(change,re){
    const r=recipe()
    change(r)
    assert.throws(()=>assemble(groups,48,r),re)
  }
  invalid(r=>r.tree.reverse(),/paint order/)
  invalid(r=>r.tree.push('rod'),/ownership/)
  invalid(r=>r.geometry='0'.repeat(64),/geometry/)
  invalid(r=>r.pins[0].point[1]++,/disagrees/)
  invalid(r=>r.motion.tracks[0].target='face',/parent/)
  invalid(r=>r.motion.tracks[0].target='lost',/target/)
  invalid(r=>r.tree[1].id='rod',/Duplicate/)
  invalid(r=>r.tree[1].id='expression',/Unsupported player ID/)
  invalid(r=>r.tree[1].children[1].drawings[1].svg='<script/>',/Unsupported/)
  invalid(r=>r.exposures.layers[0].ranges[0].drawing='closed',/rest drawing/)
})

test('bind accepts only matching, sealed repairs and publishes a separate runtime folder',t=>{
  const f=fixture(t),key='spot/v1'
  const {dir}=f.ok('init',key,'--mode','import','--use','prop')
  f.ok('ingest',key,'--file',f.png)
  const source=sha256(readFileSync(f.png))
  f.ok('accept',key,'--hash',source)
  const folder=join(dir,'repairs','pass')
  mkdirSync(folder,{recursive:true})
  const plan=join(f.production,'plan.json')
  writeFileSync(plan,JSON.stringify(recipe()))
  const meta={key,run:'pass',source,size:48,repaired:sha256(svg)}
  const args=['bind',key,'--repair','pass','--plan',plan,'--run']
  const save=(name,data)=>writeFileSync(join(folder,name),JSON.stringify(data))
  writeFileSync(join(folder,'repaired.svg'),svg)
  save('coverage.json',{...meta,pass:false})
  assert.match(f.fail(...args,'draft').error,/passing repair/)
  save('coverage.json',{...meta,pass:true})
  save('layers.json',groups.slice(1))
  assert.match(f.fail(...args,'draft').error,/geometry/)
  save('layers.json',groups)
  const {path}=f.ok(...args,'draft')
  assert.deepEqual(readdirSync(join(path,'source')).sort(),
    ['art.svg','events.json','exposures.json','motion.json','shot.json'])
  assert.match(f.fail(...args,'draft').error,/exists/)
  writeFileSync(join(folder,'repaired.svg'),svg+' ')
  assert.match(f.fail(...args,'again').error,/passing repair/)
  f.fail(...args,'../outside')
})
