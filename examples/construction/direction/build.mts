/** Pack an offline, scriptable drawing folio. No web server and no CDNs.
 * Usage: build.mts <render folder> <kit folder> [mouth results.json] */
import {build} from 'esbuild'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {dirname,resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {type ConstructionPlan,mouthCues} from '../../../src/construction'
import {turns,key} from './angles.mts'
import {model,inspection,mapStudy,type Inspection} from './maps.mts'
const dir=dirname(fileURLToPath(import.meta.url))
const folder=resolve(process.argv[2]||'out/face-study')
const out=resolve(process.argv[3]||folder)
const load=(f:string)=>readFileSync(f,'utf8')
const local=(f:string)=>load(join(dir,f))
const drawings:Record<string,{svg:string,plan:string,study?:Inspection}>={}
const volume=(id:string)=>model(JSON.parse(drawings[id]!.plan))
const read=(id:string,head=true)=>{
   const svg=load(join(folder,id+'.svg')),plan=load(join(folder,id+'.json'))
   if(/<image|<script|foreignObject|<filter|NaN|Infinity|onload=/i.test(svg))throw Error(id)
   const study=head?inspection(model(JSON.parse(plan) as ConstructionPlan)):undefined
   drawings[id]={svg,plan,study}
}
for(const angle of turns)for(const name of ['grin','speak','arc']){
   for(const prefix of ['','eye-'])read(key(angle,prefix+name))
}
for(const cue of mouthCues){
  read(cue+'-seed')
  read(cue+'-fit')
}
for(const name of ['clean','silhouette','finish'])read(name,false)
const views=[0,-36,-90].map(a=>key(a,'eye-grin'))
const m=views.map(volume)
const cuts={mouth:mapStudy('mouth',m),ear:mapStudy('ear',m)}
const studies=['01 Mouth','02 Ear','03 Oru at 36 degrees','04 Before the lips','05 The nose and chin','06 The skull and the jaw','07 Opening the jaw'].map(id=>({id,svg:load(join(out,'Studies',id+'.svg'))}))
type Score={n:number,wins:number,mean:{seed:number,selected:number},rows:{cue:string,seed:number,selected:number}[]}
const metrics=JSON.parse(process.argv[4]?load(resolve(process.argv[4])):local('reference/mouth-results.json')) as {test:Score,extra:Score}
const report=[metrics.test,metrics.extra].map(({n,wins,mean})=>({n,wins,mean}))
const cases=[...metrics.test.rows,...metrics.extra.rows]
const cues=mouthCues.map(id=>{
 const tests=cases.filter(q=>q.cue===id)
 return {id,n:tests.length,wins:tests.filter(q=>q.selected<q.seed).length}
})
const pack={turns,drawings,cuts,views,studies,report,cues}
export type Pack=typeof pack
const result=await build({entryPoints:[join(dir,'gallery.ts')],bundle:true,format:'iife',target:'es2022',minify:true,write:false})
const source=JSON.stringify(pack).replaceAll('</','<\\/')
// Use replacement functions so dollar signs in vector input stay literal.
const html=local('gallery.html').replace('%%CSS%%',()=>local('gallery.css'))
  .replace('%%PACK%%',()=>source).replace('%%APP%%',()=>result.outputFiles[0]!.text.replaceAll('</script','<\\/script'))
mkdirSync(out,{recursive:true})
writeFileSync(join(out,'Oru.html'),html)
console.log(Object.keys(drawings).length,'drawings,',cuts.mouth.length+cuts.ear.length,'sections,',studies.length,'plates,',Buffer.byteLength(html),'bytes')
