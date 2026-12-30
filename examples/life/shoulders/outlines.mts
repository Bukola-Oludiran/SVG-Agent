/** Draw the two jacket silhouettes before the reference surfaces are
 * opened. No head, legs, hands, stand, outline thickness or props
 * should enter a test of the top and outside edges of a clothed shoulder. */
import {openSync,closeSync,writeSync,writeFileSync} from 'node:fs'
import {deflateSync} from 'node:zlib'
import {Resvg} from '@resvg/resvg-js'
import {stage,type Stage} from '../../../src/construction/life/model.ts'
import {tools} from '../../../src/construction/life/ink.ts'
import {suit,torso} from '../../../src/construction/life/torso.ts'
import {uniform} from '../../../src/construction/life/uniform.ts'
import {cloth} from '../../../src/construction/life/drape.ts'
import {sleeves} from '../../../src/construction/life/sleeve.ts'
import {sides} from '../../../src/construction/life/cues.ts'
import {shot,keys,bodies,photos} from '../poses.mts'
const size=460,scale=1.12
const target=process.argv[2]!
const file=openSync(target+'.z','w'),rows=[]
function mask(v:Stage){
  const g=tools(v),q=suit(v)
  const art=v.job.shoulders==='fitted'?uniform(g,q):torso(g,q)+sides.map(side=>{
    const t=cloth(v,v.limb(side,'Arm'))
    const {upper,lower}=sleeves(g,t,true)
    return upper+lower
  }).join('')
  const [x,y]=v.pt(v.shoulders)
  const content=art.replace(/ stroke(-width)?="[^"]*"/g,'')
  const markup=`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><g transform="translate(${size/2} ${size/2}) scale(${scale}) translate(${-x} ${-y})">${content}</g></svg>`
  const a=new Resvg(markup,{font:{loadSystemFonts:false}}).render().pixels
  const result=new Uint8Array(size*size)
  for(let i=0;i<result.length;i++)result[i]=a[4*i+3]!>=128?1:0
  const b=deflateSync(result,{level:2})
  writeSync(file,b)
  return b.length
}
for(const key of keys)for(const body of bodies){
  for(const [index,cam] of photos(key).entries()){
    const data=shot(body==='ama'||body==='compact'?'ama':'oru',key,index,{pass:'silhouette',scarf:'none'},body)
    const bytes=(['classic','fitted'] as const).map(shoulders=>mask(stage({...data,shoulders})))
    rows.push({actor:data.actor,body,key,cam,bytes})
  }
  if(rows.length%224===0)console.log('Cameras',rows.length)
}
closeSync(file)
writeFileSync(target+'.json',JSON.stringify({size,scale,rows}))
