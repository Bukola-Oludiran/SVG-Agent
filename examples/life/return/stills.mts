/** Render editable masters and validate previously completed folders on resume. */
import {resolve,join} from 'node:path'
import {readFileSync,existsSync} from 'node:fs'
import {plates} from './plates.mts'
import {returnCommand} from '../../../src/tools/return-cli.ts'
import {page} from './recipe.mts'
const [folder,selection]=process.argv.slice(2)
if(!folder)throw Error('Use stills.mts <release folder> [name]')
let count=0
for(const p of plates)for(const v of p.variants){
  if(selection&&v.name!==selection)continue
  const out=resolve(folder,'Frames',v.name)
  const frame=String(p.t),pass=v.pass??'color',carrier=p.actor,delay=String(v.delay??0)
  if(!existsSync(out))returnCommand(p.lens,{out,frame,pass,carrier,delay,width:'3840'})
  const read=(name:string)=>readFileSync(join(out,name))
  const src=page.parse(JSON.parse(read('source.json').toString()))
  const contact=JSON.parse(read('contacts.json').toString())
  const png=read('frame.png')
  if(src.t!==p.t||src.camera!==p.lens||src.take.carrier!==carrier||src.take.delay!==Number(delay)||
    src.pass!==pass||src.include.length!==8||!contact.report.ok||contact.report.unchecked.length||
    png.readUInt32BE(16)!==3840||png.readUInt32BE(20)!==2160||!read('frame.svg').length)
    throw Error('Check the master in '+out)
  console.log(v.name,src.t,src.camera,src.take,src.pass)
  count++
  global.gc?.()
}
if(count===0)throw Error('No such exposure')
