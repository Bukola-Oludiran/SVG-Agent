/** Rasterize the two actual SVG neck fills. Use the same head, base and
 * orthographic camera in both cases. Save row intersections, not images. */
import {writeFileSync} from 'node:fs'
import {Resvg} from '@resvg/resvg-js'
import {stage,type Stage} from '../../../src/construction/life/model.ts'
import {tools,perp,unit,len,diff,between} from '../../../src/construction/life/ink.ts'
import {suit,collar} from '../../../src/construction/life/torso.ts'
import {head} from '../../../src/construction/life/head.ts'
import {neckArt} from '../../../src/construction/life/neck-art.ts'
import {shot,keys,bodies,photos,sourceKey} from '../poses.mts'

const width=416,size=3
const cases=[]
function sample(v:Stage){
  const a=v.symbol('neck'),b=v.symbol('head'),d=diff(b,a)
  const [cx,cy]=between(a,b)
  const p=unit(d),q=perp(p)
  const span=len(d)
  const draw=(art:string)=>{
    const transform=`translate(${width/2} ${width/2}) scale(${size}) matrix(${q[0]} ${-p[0]} ${q[1]} ${-p[1]} 0 0) translate(${-cx} ${-cy})`
    const xml=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${width}"><g transform="${transform}">${art.replace(/ stroke(-width)?="[^"]*"/g,'')}</g></svg>`
    return new Resvg(xml,{font:{loadSystemFonts:false}}).render().pixels
  }
  const face=draw(head(tools(v)))
  const stations=Array.from({length:12},(_,i)=>Math.round(width/2+span*size*(.30-i*.05)-.5))
  const readings=(['classic','fitted']as const).map(neck=>{
    const job={...v,job:{...v.job,neck}}
    const g=tools(job)
    const skin=neckArt(g),seam=collar(g,suit(job))
    if(!seam.includes(skin))throw Error('Neck missing from collar')
    const m=draw(skin),coat=draw(seam.replace(skin,''))
    const edges=stations.map(row=>{
      let l=width,r=-1
      for(let i=0;i<width;i++)if(m[(row*width+i)*4+3]!>=128){l=Math.min(l,i);r=i}
      return r<0?null:[(l-width/2)/size,(r+1-width/2)/size]
    })
    let skull=0,base=0
    for(let i=3;i<m.length;i+=4)if(m[i]!>=128){
      if(face[i]!>=128)skull++
      if(coat[i]!>=128)base++
    }
    return {edges,skull,base}
  })
  return {span,axis:p,stations:stations.map(row=>(width/2-row-.5)/size+span*.5),readings}
}
for(const key of keys)for(const body of bodies)for(const [i,cam]of photos(key).entries()){
  const v=stage(shot(body==='ama'||body==='compact'?'ama':'oru',key,i,{pass:'silhouette',scarf:'none'},body))
  cases.push({key:sourceKey(body,key),cam,...sample(v)})
  if(cases.length%224===0)console.log('views',cases.length)
}
writeFileSync(process.argv[2]!,JSON.stringify({width,size,cases}))
for(const k of ['skull','base'] as const)for(const [i,name]of ['classic','fitted'].entries()){
 const values=cases.map(row=>row.readings[i]![k])
 console.log(name,k,'zero',values.filter(v=>!v).length,'lowest',Math.min(...values))
}
