/** Report all twelve stations. The eye is on the globe. The rear rail
 * follows a quarter circle, then a rounded jaw. Compare each against its
 * independent construction, and publish all departures from the fit. */
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {faceStyle,headSurface,measureProfile,checkHeadProfile} from '../../../../../src/construction'
import {sideStations} from '../../../../../src/construction/side-rule'
import {sidePolicy} from '../../../../../src/construction/side-policy'
import {orbitModel} from '../../../../../src/construction/orbital'
const dir=process.argv[2]!
const read=(name:string)=>JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'))
const unstyled=headSurface(faceStyle.parse({}))
const before=measureProfile(unstyled,unstyled.point(.25,-.005),[.352,-.074,-.018]).stations
const s=faceStyle.parse({planes:{}}),model=headSurface(s),f=model.planes!
const target=sideStations(sidePolicy)
const assembled=measureProfile(model,orbitModel(s,model.globes!,1).rim(1,true),f.ear(1)).stations
const requested=read('rules').original
assert.deepEqual(read('freeze').policy,sidePolicy)
const delta:Record<string,number>={}
const heights:Record<string,number>={back20:.30,back50:0,back70:-.20,back75:-.25,jaw85:-.35,jaw95:-.45}
for(const k of Object.keys(target) as (keyof typeof target)[]){
 assert(Math.abs(before[k]-requested[k])<.00006)
 delta[k]=assembled[k]-target[k]
 const y=heights[k]
 if(y!==undefined){
    const {center:c,radius:r}=f.occiput
    const edge=y>c[1]?f.occiput.at(y)[2]:y<f.occiput.low?f.bone.rail(y):c[2]-Math.sqrt(r*r-(y-c[1])**2)
    assert(Math.abs(f.plumb-edge-assembled[k])<.00001)
 }else if(k!=='eye')assert(Math.abs(delta[k])<.00001)
}
assert(Math.abs(f.plumb-f.corner-target.eye)<1e-8)
const fit=checkHeadProfile({items:[{type:'head',id:'neutral',planes:{}}]})
const check=read('results').test.rows as {id:string,target:Partial<typeof target>}[]
const rows=check.map(q=>{
  const fields=Object.keys(q.target) as (keyof typeof target)[]
  const mae=(v:Record<keyof typeof target,number>)=>fields.reduce((s,k)=>s+Math.abs(q.target[k]!-v[k]),0)/fields.length
  return {id:q.id,original:mae(before),nominal:mae(target),actual:mae(assembled)}
})
const mean=(k:'actual'|'original'|'nominal')=>rows.reduce((s,q)=>s+q[k],0)/rows.length
const errors={original:mean('original'),nominal:mean('nominal'),actual:mean('actual')}
writeFileSync(join(dir,'assembled.json'),JSON.stringify({before,target,assembled,delta,errors,rows,skin:fit.head.summary,ear:fit.ears?.left.summary},null,2)+'\n',{flag:'wx'})
console.log('Side measurement errors',errors)
