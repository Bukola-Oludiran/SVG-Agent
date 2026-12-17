// Run from this folder with the directory created by build.mjs.
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const {N,K,strikes}=await import(['guided','anatomy'].includes(process.argv[3])?'./guided/stage.mjs':'./stage.mjs')
const {compileMotion,parseFilm}=await import(pathToFileURL(join(process.env.SVG_AGENT_DIR,'scripts/image-rig/handoff.mjs')))
const totalFrames=film=>film.shots.reduce((n,s)=>n+s.durationFrames,0)
const read=file=>JSON.parse(readFileSync(file))
const root=process.argv[2]
const [a,b]=['original','revised'].map(n=>parseFilm(read(join(root,n,'film.json'))))
const [oldArt,newArt]=[a,b].map(f=>f.projects.study.source.text)
assert.equal(oldArt.replace('#a91e36','#087e7c'),newArt)
assert.doesNotMatch(newArt,/<image\b|data:image|https?:\/\/(?!www.w3.org\/2000\/svg)/)
assert.equal(totalFrames(a),N)
assert.equal(totalFrames(b),N)
assert.deepEqual(a.shots.slice(0,4),b.shots.slice(0,4))
assert.deepEqual(a.shots[4].camera.map(k=>({...k,frame:k.frame?k.frame+4:0})),b.shots[4].camera)
assert.deepEqual(a.audio.media,b.audio.media)
assert.deepEqual(a.audio.clips,b.audio.clips)
assert.deepEqual(a.audio.cues.map(q=>({...q,frame:q.frame>=461?q.frame+4:q.frame})),b.audio.cues)
const stable=['clouds','wake','beacon','littleshine','hugeshine']
const clock=film=>{
 const c=compileMotion(film.projects.study.motion)
 return Array.from({length:N},(_,frame)=>Object.fromEntries(c.sample(frame/24).map(s=>[s.target+'.'+s.property,s.value])))
}
const [m,n]=[clock(a),clock(b)]
for(let f=0;f<N;f++){
 const at=f>=457?Math.max(456,f-4):f
 assert.deepEqual(Object.keys(m[f]),Object.keys(n[f]))
 for(const [key,v] of Object.entries(n[f])){
  const ref=m[stable.includes(key.split('.')[0])?f:at][key]
  assert.ok(Math.abs(v-ref)<.00001,JSON.stringify({f,key,ref,v}))
 }
}
for(const f of strikes){
 assert.ok(Math.abs(n[f]['guest.x'])<1e-4)
 assert.ok(Math.abs(n[f]['guest.y']-n[f]['littlebutton.y'])<1e-4)
 assert.ok(Math.abs(n[f]['littlebutton.y']+16*K)<1e-4)
}
for(const f of [465,466,467]){
 assert.ok(Math.abs(n[f]['topArm.x'])<1e-4)
 assert.ok(Math.abs(n[f]['topArm.y']-n[f]['hugebutton.y'])<1e-4)
}
console.log(JSON.stringify({frames:N,clock:24,shots:b.shots.length,channels:b.projects.study.motion.tracks.length,
  art:createHash('sha256').update(newArt).digest('hex'),color:['#a91e36','#087e7c'],sourceStrike:461,finalStrike:465,
  smallContacts:strikes,fullDepression:[465,466,467],cues:b.audio.cues.length,unchangedAmbient:stable,passed:true},null,2))
