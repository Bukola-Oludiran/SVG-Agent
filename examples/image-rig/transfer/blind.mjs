// Produce anonymized lossless contact sheets. Keep key.json outside the review folders.
import { mkdirSync,readFileSync,writeFileSync,copyFileSync,existsSync } from 'node:fs'
import { randomInt } from 'node:crypto'
import { join,resolve } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import { sha256 } from '../../../scripts/image-rig/release.mjs'

const [root,inputs,out]=process.argv.slice(2).map(x=>resolve(x))
const read=file=>JSON.parse(readFileSync(file))
const protocol=read(new URL('protocol.json',import.meta.url))
const key={}
mkdirSync(out)
for(const [name,task] of Object.entries(protocol.subjects)){
  const folder=join(out,name)
  mkdirSync(folder)
  const reference=join(inputs,name+'.png')
  copyFileSync(reference,join(folder,'reference.png'))
  const order=protocol.methods.filter(m=>existsSync(join(root,name+'-'+m,'result.json'))&&
    read(join(root,name+'-'+m,'result.json')).revised)
  for(let i=order.length-1;i>0;i--){
    const j=randomInt(i+1)
    ;[order[i],order[j]]=[order[j],order[i]]
  }
  key[name]={}
  let brief=task.action+' The second take delays only this motion by '+protocol.delay+' frames. Frame numbers start at zero.\n'+protocol.rubric+'\n'
  for(const [i,method] of order.entries()){
    const label=String.fromCharCode(65+i)
    key[name][label]=method
    const dir=join(root,name+'-'+method)
    if(read(join(dir,'result.json')).reference!==sha256(readFileSync(reference)))throw Error('Reference mismatch')
    const samples=name==='meter'?[6,8,10,12,15,17,19,21,24,28]:[8,9,10,11,13,14,15,16,17,21]
    let body=''
    for(const [row,version] of ['source','revised'].entries()){
      for(const [col,f] of samples.entries()){
        const bytes=readFileSync(join(dir,version,'frame-'+String(f).padStart(6,'0')+'.png'))
        const x=(col%5)*240,y=(row*2+Math.floor(col/5))*240
        body+='<image width="240" height="240" x="'+x+'" y="'+y+'" xlink:href="data:image/png;base64,'+bytes.toString('base64')+'"/>'
      }
    }
    const svg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="960">'+body+'</svg>'
    const save=(suffix,data)=>writeFileSync(join(folder,label+suffix),data,{flag:'wx'})
    save('.png',new Resvg(svg).render().asPng())
    save('-rest.png',readFileSync(join(dir,'source/frame-000000.png')))
    if(!i)brief+='Each sheet shows the original in rows one and two and the revision in rows three and four. Read each take from left to right on its first row then its second row. Frames '+samples.join(', ')+'. Compare each full-size rest pose to reference.png. Score observed drawings and timing only.\n'
  }
  writeFileSync(join(folder,'brief.txt'),brief,{flag:'wx'})
}
writeFileSync(join(out,'key.json'),JSON.stringify(key),{flag:'wx'})
