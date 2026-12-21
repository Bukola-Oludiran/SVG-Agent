import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {type SideRule,sideStations,firstSide,sideChoices} from '../../../../../src/construction/side-rule'
import {sidePolicy} from '../../../../../src/construction/side-policy'
const [which,out]=process.argv.slice(2) as [string,string]
if(!['train','test'].includes(which)||!out)throw Error('Give train|test and a folder.')
mkdirSync(out,{recursive:true})
const file=(key:string)=>join(out,key+'.json')
const save=(key:string,d:unknown)=>writeFileSync(file(key),JSON.stringify(d)+'\n',{flag:'wx'})
const dir=fileURLToPath(new URL('.',import.meta.url))
const keys=<T extends object>(q:T)=>Object.keys(q) as (keyof T)[]
const guide=keys(sideStations(firstSide))
// Independent neutral measurements from the original unstyled head. See
// verify.mts to check them on the original surface and the installed head.
const original={back20:.7825,back50:.8311,back70:.6836,back75:.5552,jaw85:.3785,jaw95:.2324,
   ear:.3961,eye:.1187,nose:.1178,upper:.0355,lower:.0213,chin:-.0377}
const language={
 dome:{short:'Keep the cranial depth to four fifths of a head.',round:'Round the cranium to 89% of a head.',full:'Carry the back of the skull almost to the rear of the square.',long:'Use the full depth of the square.'},
 turn:{shallow:'Turn the jaw a short way behind the brow.',angle:'Bend the jaw 0.39 heads back from the brow line.',high:'Keep the angle almost under the middle of the square.',low:'Keep the angle beneath the middle of the square.'},
 ear:{front:'Set the ear slightly forward of the middle.',near:'Center the ear in the square.',center:'Keep the center of the ear a little behind halfway.',back:'Keep the front of the ear near the middle of the square.'},
 socket:{flat:'Stop the outside corner a tenth of a head behind the brow.',light:'Turn the corner back one eighth of a head.',wrap:'Carry the outside corner back about one sixth of a head.',deep:'Set the outside corner a fifth of a head back.'},
 plane:{recede:'Bring the upper lip up to the brow plumb. Keep the lower lip and chin behind it.',soft:'Put the upper lip just ahead of the plumb. Return the chin slightly.',upright:'Bring the chin to the plumb. Step the lips out in front of it.',strong:'Push the nose, both lips and chin beyond the plumb.'},
}
const options:SideRule[]=[]
for(const dome of keys(sideChoices.dome))for(const turn of keys(sideChoices.turn))for(const ear of keys(sideChoices.ear))
 for(const socket of keys(sideChoices.socket))for(const plane of keys(sideChoices.plane))
  options.push({dome,turn,ear,socket,plane})
assert.equal(options.length,1024)
if(which==='train')save('rules',{seed:firstSide,weights:sideChoices,kind:'profile',language,original,guide})
else assert.deepEqual(JSON.parse(readFileSync(file('freeze'),'utf8')).policy,sidePolicy)
assert.equal(existsSync(file('freeze')),which==='test')
for(const split of which==='train'?['train','validation']:['test']){
 const rows=readFileSync(join(dir,split+'.tsv'),'utf8').split('\n').filter(s=>s.trim()&&!s.startsWith('#')).map(line=>{
  const [id,...z]=line.trim().split(/\s+/)
  assert.equal(z.length,guide.length)
  const view=guide.filter((_,i)=>z[i]!=='-')
  const target=Object.fromEntries(view.map(k=>[k,Number(z[guide.indexOf(k)])/100]))
  const measure=(q:ReturnType<typeof sideStations>|typeof original)=>{
     const error=view.reduce((s,k)=>s+Math.abs(q[k]-target[k]!),0)/view.length
     assert(Number.isFinite(error))
     return {error,soft:1-error,hard:error<=.05}
  }
  return {id,target,original:measure(original),options:Object.fromEntries(options.map(p=>[Object.values(p).join('/'),measure(sideStations(p))]))}
 })
 save(split,rows)
}
