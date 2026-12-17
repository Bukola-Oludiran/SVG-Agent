import assert from 'node:assert/strict'
import { test } from 'node:test'
import { join } from 'node:path'
import { existsSync, readFileSync, readdirSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { Resvg } from '@resvg/resvg-js'
import { fixture } from './fixture.mjs'
import { planSchema, separate } from '../../scripts/image-rig/masks.mjs'
import { sha256 } from '../../scripts/image-rig/release.mjs'
import { render } from '../../scripts/image-rig/review.mjs'

const source='a'.repeat(64)
const box=(l,t,r,b)=>({polygon:[[l,t],[r,t],[r,b],[l,b]]})
const part=(id,mask,extra={})=>({id,pivot:[1,1],mask,...extra})
function processMasks(parts,edits=[],src={width:10,height:5,data:Buffer.alloc(200,255)},dir='.') {
  return separate(planSchema.parse({source,parts,edits}),src,dir)
}

test('touching ink is owned once, stable IDs survive split, reorder and merge',()=>{
  const rows=[part('a',box(0,0,6,5)),part('b',box(6,0,10,5))]
  const split={op:'split',id:'a',piece:'c',pivot:[2,2],mask:box(0,0,2,5)}
  const order={op:'reorder',id:'b',before:'a'}
  const merge={op:'merge',id:'a',from:'c'}
  const before=processMasks(rows)
  const middle=processMasks(rows,[split,order])
  assert.equal(middle.overlaps.length,0)
  assert.deepEqual(middle.rows.map(p=>p.id),['b','a','c'])
  assert.deepEqual([...middle.owner.slice(0,10)],[2,2,1,1,1,1,0,0,0,0])
  const after=processMasks(rows,[split,order,merge])
  assert.deepEqual(after.rows[1].bits,before.rows[0].bits)
  assert.deepEqual(after.rows[0].bits,before.rows[1].bits)
  assert.throws(()=>processMasks(rows,[split,split]),/Reused/)
})

test('overlap requires an explicit front owner, valid parent graph and complete coverage',()=>{
  const a=part('a',box(0,0,7,5)), b=part('b',box(6,0,10,5))
  assert.throws(()=>processMasks([a]),/Unassigned/)
  assert.throws(()=>processMasks([a,b]),/Undeclared/)
  assert.throws(()=>processMasks([a,a]),/Duplicate/)
  b.over=['a']
  const {owner,overlaps}=processMasks([a,b])
  assert.equal(owner[6],1)
  assert.deepEqual(overlaps,[{front:'b',back:'a',pixels:5}])
  assert.throws(()=>processMasks([b,a]),/paint order/)
  assert.throws(()=>processMasks([{...a,parent:'b'},{...b,parent:'a'}]),/parent/)
  assert.throws(()=>processMasks([{...a,parent:'missing'},b]),/parent/)
  assert.throws(()=>processMasks([part('bad',{path:'M0 0Z"/><image href="x"/>'})]))
})

test('a seed proposes only its connected component and remains pending',()=>{
  const src={width:10,height:5,data:Buffer.alloc(200,255)}
  for (const i of [14,15,17]) src.data[i*4]=0
  const plan=[part('paper',{full:true}),part('ink',{seed:[4,1],box:[0,0,10,5],tolerance:5},{over:['paper']})]
  const {rows}=processMasks(plan,[],src)
  assert.equal(rows[1].bits[15],1)
  assert.equal(rows[1].bits[17],0)
  assert.equal(rows[1].review,'pending')
  assert.equal(rows[1].confidence,'bounded-seed')
  plan[1].mask.box=[4,0,5,4]
  assert.equal(processMasks(plan,[],src).rows[1].confidence,'boundary-contact')
})

function raster(w,h,contents) {
  return new Resvg('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'">'+contents+'</svg>').render().asPng()
}
test('alpha and full-canvas cutouts keep their source placement and reject wrong dimensions',t=>{
  const {production}=fixture(t)
  const filename=join(production,'mark.png')
  const body='<rect x="7" y="2" width="2" height="2" fill="red"/>'
  writeFileSync(filename,raster(10,5,body))
  for(const kind of ['alpha','cutout']){
    const {rows}=processMasks([part('paper',{full:true}),part('ink',{[kind]:'mark.png'},{over:['paper']})],[],undefined,production)
    assert.equal(rows[1].bits[27],1)
    assert.equal(rows[1].bits[25],0)
    assert.equal(Boolean(rows[1].custom),kind==='cutout')
  }
  writeFileSync(filename,raster(10,6,body))
  assert.throws(()=>processMasks([part('ink',{alpha:'mark.png'})],[],undefined,production),/full-canvas/)
  assert.throws(()=>processMasks([part('bad',{alpha:'../file.png'})]))
})

function study(t,width,height) {
  const f=fixture(t)
  const key='art/v1',x=width-22,y=9
  const shape='<rect x="'+x+'" y="'+y+'" width="12" height="12" fill="#110921"/>'
  const bytes=raster(width,height,'<rect width="100%" height="100%" fill="#ffdd77"/>'+shape)
  writeFileSync(f.png,bytes)
  const {dir}=f.ok('init',key,'--mode','import','--use','character')
  f.ok('ingest',key,'--file',f.png)
  f.ok('accept',key,'--hash',sha256(bytes))
  const whole=f.ok('trace',key,'--run','base')
  assert.ok(whole.selected)
  const file=join(f.production,'plan.json')
  const plan={source:sha256(bytes),parts:[
    part('face',{full:true},{underpaint:'#ffdd77',review:'approved'}),
    part('eye',box(x,y,x+12,y+12),{parent:'face',over:['face'],pivot:[x+6,y+6],movement:'shift'}),
  ],checks:[{op:'hide',id:'eye',probe:[x+6,y+6],expected:'#ffdd77'}]}
  function run(name,fail=false) {
    writeFileSync(file,JSON.stringify(plan))
    const result=(fail?f.fail:f.ok)('parts',key,'--plan',file,'--trace','base','--run',name)
    return fail?result:JSON.parse(readFileSync(join(result.path,'parts.json')))
  }
  return {f,dir,plan,run,whole,x,y}
}

for(const [w,h] of [[96,64],[64,96]])test('registered off-center pupil on '+w+' × '+h,t=>{
  const {dir,plan,run,x,y}=study(t,w,h)
  const pending=run('draft')
  assert.equal(pending.pass,false)
  assert.deepEqual(pending.pending,['eye'])
  plan.approvals=[{id:'eye',geometry:pending.parts[1].geometry}]
  const report=run('approved')
  assert.equal(report.pass,true)
  assert.equal(report.geometry,pending.geometry)
  assert.equal(report.tests[0].outside,0)
  assert.ok(report.tests[0].probePass)
  const [dx,dy]=report.parts[1].offset
  assert.equal(dx+report.toSource[4],0)
  assert.equal(dy+report.toSource[5],0)
  const path=join(dir,'parts','approved')
  const rest=readFileSync(join(path,'rest.svg'),'utf8')
  assert.equal(sha256(rest),report.geometry)
  assert.equal((rest.match(/id="eye"/g)||[]).length,1)
  assert.doesNotMatch(rest,/<image|data:|<script/)
  const pixels=render(rest,96).pixels
  assert.equal(pixels[4*((y+dy+6)*96+x+dx+6)],17)
  assert.equal(readdirSync(join(path,'masks')).length,2)
  assert.match(run('approved',true).error,/exists/)
  plan.parts[1].solid='#ffffff'
  assert.match(run('stale',true).error,/Stale/)
})

test('rejected plans, replaced traces and linked output roots leave no production writes', t=>{
  const {dir,plan,run,f,whole}=study(t,64,64)
  const original=plan.source
  plan.source=source
  assert.match(run('wrong',true).error,/another source/)
  plan.source=original
  run('../escape',true)
  assert.equal(existsSync(join(dir,'parts')),false)
  symlinkSync(f.production,join(dir,'parts'))
  assert.match(run('unsafe',true).error,/link/)
  unlinkSync(join(dir,'parts'))
  writeFileSync(join(whole.path,'static.svg'),'<svg/>')
  assert.match(run('tamper',true).error,/Mismatched/)
  assert.deepEqual(readdirSync(f.production),['plan.json','reference.png'])
})
