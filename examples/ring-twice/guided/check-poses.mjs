import assert from 'node:assert/strict'
import {limb,swatKey,nearKey} from './poses.mjs'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
const dir=process.argv[2]
const sheet=JSON.parse(readFileSync(join(dir,'revised','exposures.json')))
const shape=(f,near=false)=>{
 const front=limb(near?nearKey(f):swatKey(f),0,near).front
 const d=front.match(/<path d="([^"]+)" fill="url\(#glove\)"/)[1]
 assert.equal((d.match(/C/g)||[]).length,22)
 return d
}
const times=(lo,hi)=>Array.from({length:hi-lo+1},(_,i)=>lo+i)
const right=sheet.layers.find(l=>l.id==='swat')
const exposure=f=>right.ranges.find(range=>range.start<=f&&range.end>f).drawing
const run=(lo,hi)=>{
 const frames=times(lo,hi)
 const count=new Set(frames.map(exposure)).size
 assert.equal(count,frames.length)
 return {first:lo,last:hi,drawings:count,localShapes:new Set(frames.map(f=>shape(f>=461?f-4:f))).size}
}
assert.equal(shape(242),shape(306))
assert.equal(shape(242),shape(496))
assert.equal(shape(460,true),shape(497,true))
for(const f of times(461,491))assert.equal(shape(f,true),shape(f-1))
for(const f of times(266,275))assert.notEqual(shape(f),shape(f+1))
const swat=run(242,306), reaction=run(465,499)
assert.ok(swat.localShapes>40&&reaction.localShapes>15)
console.log(JSON.stringify({swat,reaction,landmarks:22,folds:3,oppositePawLagFrames:1,passed:true},null,2))
