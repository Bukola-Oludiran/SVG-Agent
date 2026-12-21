/** Build a local light table from the supplied gallery and measured runs.
 * Run from SVG Agent with the unpacked workbook folder as the argument. */
import {build,type Plugin} from 'esbuild'
import {readFileSync,writeFileSync,readdirSync,existsSync} from 'node:fs'
import {join,dirname,resolve,basename} from 'node:path'
import {fileURLToPath} from 'node:url'
import {gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {constructionSchema} from '../../../../src/construction'
import {signature,options,type Sketch,type Study,type Row} from './common'

const dir=dirname(fileURLToPath(import.meta.url))
const folder=resolve(process.argv[2]||'out/drawing-notebook')
const file=(s:string)=>readFileSync(join(folder,s),'utf8')
const html=(s:string)=>readFileSync(join(dir,s),'utf8')
const paths:Plugin={name:'study-vectors',setup(api){
  api.onResolve({filter:/^\.\/font-loader$/},a=>a.importer.endsWith('/type/glyphs.ts')?{path:a.path,namespace:'path-only'}:null)
  api.onLoad({filter:/.*/,namespace:'path-only'},()=>({contents:
     "export function loadVendoredFont(){throw Error('The notebook supports vector drawings only')} export const vendoredFontPath=loadVendoredFont"}))
}}
async function bundle(name:string){
 const r=await build({entryPoints:[join(dir,name+'.ts')],format:'iife',platform:'browser',target:'es2022',
   bundle:true,write:false,plugins:[paths],minify:true,legalComments:'inline',define:{'process.env.NODE_ENV':'"production"'}})
 return r.outputFiles[0]!.text
}
const [client,worker]=await Promise.all([bundle('client'),bundle('worker')])
const featured=['Before the Sixth Bell - both','A key for Ama - both','Oru - both','Ama - both','Sena - both','Miro - both','Sprint - both','Sena - cap - light','Sena - Protest - both','Ama - Smile - both','Miro - Quiet - both','Ama - floor','Sena - floor','Miro - floor']
const ordered=['01 Motion','02 Depth','03 Acting','04 Cast','05 Camera','06 Line and shadow']
const preference=(a:string)=>{
 const slot=featured.indexOf(basename(a))
 return slot>=0?slot:100+ordered.indexOf(a.split('/')[1]!)
}
const list=readdirSync(join(folder,'Drawings'),{recursive:true,encoding:'utf8'}).filter(v=>v.endsWith('.json'))
   .map(v=>'Drawings/'+v.slice(0,-5)).sort((a,b)=>preference(a)-preference(b)||a.localeCompare(b,'en'))
const groups=new Map<string,number[]>()
const drawings:Sketch[]=list.map((path,i)=>{
  assert(existsSync(join(folder,path+'.svg')),path)
  const plan=JSON.parse(file(path+'.json'))
  constructionSchema.parse(plan)
  const {spot,weight,...base}=plan
  const key=createHash('sha256').update(JSON.stringify(base)).digest('hex')
  if(!groups.has(key))groups.set(key,[])
  groups.get(key)!.push(i)
  const short=basename(path)
  const label=short.replace(' - both','').replaceAll(' - ',' · ').replace(' · full',' · full hand detail').replace(' · first',' · pass 1').replace(' · second',' · pass 2').replace(' · light',' · lighter').replace(' · deep',' · darker cast shadow')
  const group=preference(path)<100?'Featured drawings':path.split('/')[1]!
  return {plan,file:path,versions:{},reference:i,label:group==='Featured drawings'?label:
     (path.includes('/Turnaround/')?'Ama · ':'')+label,group}
})
assert(drawings[0]?.label==='Before the Sixth Bell')
for(const indices of groups.values()){
   const reference=indices.find(i=>drawings[i]!.file.endsWith(' - previous'))??
      indices.find(i=>drawings[i]!.file.endsWith(' - first'))
   const forms:Record<string,number>={}
   for(const i of indices)forms[signature(options(drawings[i]!.plan))]=i
   for(const i of indices){
      const d=drawings[i]!
      const key=options(d.plan)
      const alternate=key.deep?signature({...key,deep:false}):
          basename(d.file)==='Sena - both'?signature({...key,mode:'single'}):''
      d.reference=forms[alternate]??reference??i
      d.versions={...forms,[signature(options(d.plan))]:i}
   }
}
const art:Record<string,string>={
 '00':'Sprint','01a':'Sprint','01b':'Akimbo','02a':'Open hand','02b':'Leading boot','02c':'Head first',
 '03a':'Worry','03b':'Question - turn','04a':'Square - turn','04b':'Long - frame','04c':'Pear - pose',
 '04d':'Ama - portrait','04e':'Sena - uniform','04f':'Miro - uniform reverse','04g':'Ama - uniform',
 '04h':'Variation - Mature - three-quarter','04i':'Apron Turn','04j':'Base Turn',
 '05a':'Signal - camera','05b':'Fall - camera','05c':'Catch - close','05d':'Ama and Pip',
 '06a':'Oru - line','06b':'Ama - both','06c':'Miro - back','06d':'Ama - floor','06e':'A key for Ama - both',
 '06f':'Before the Sixth Bell - both','06g':'Before the Sixth Bell - both',
 '06h':'Sena - cap - light','06i':'Sena - Protest - line','06j':'Ama - Smile - both','06k':'Sena - both','06l':'Miro - Question - deep',
}
const topics=['Corrections','Motion','Depth','Acting','Character design','Camera','Line and shadow']
const studies:Study[]=readdirSync(join(folder,'Studies')).filter(a=>a.endsWith('.png')).sort().map(filename=>{
 const id=filename.slice(0,-4),head=id.split(' ')[0]!,file='Studies/'+id
 const link=drawings.findIndex(v=>basename(v.file)===art[head])
 assert(link>=0&&existsSync(join(folder,file+'.svg')),file)
 return {file,id,heading:id.slice(head.length+1),chapter:head.slice(0,2)+'   '+topics[+head.slice(0,2)],link}
})
const notes=[
 'The joint check uses the skull, both elbows, wrists, knees and ankles. It registers the pelvis and scale.',
 'The recoil check also tests whether an arm hides the eyes.',
 'A larger near hand or foot must still leave the face and trailing limbs visible.',
 'A second camera choice balances leading size and separation. A higher pass count can accompany a lower score on individual views.',
 'Brow, eyelid and mouth measurements come from turned heads with eight authored expressions. This is a landmark check.',
 'Compare the breadth of the head and profile with height, shoulder width and hip width.',
 'Check the rib cage, belly, pelvis, thighs, calves and stance against the character brief.',
 'Preserve the head design while changing the angles of the jaw and the lower eyelid.',
 'Check the face, hand, bird, trailing limbs and relative size in a reduced image.',
 'Allow a clear interval between the key and the hand. Some falling gestures still hide a limb.',
 'Compare five relative widths in each of three line groups. The seams and hair on one turned portrait of Sena exceeded the fine-line limit.',
 'Compare the local contrast distribution and the tones of lit and occluded surfaces. The starting point uses a single tone and no cast shadow.',
 'On 12 new drawings the line test used episode 5 as its reference. Both passes met the limits on all 12. Pass 2 reduced mean error by another 17%. One wry expression on Sena scored worse. Lighter is a separate manual choice.',
]
const titles=['Action poses','Recoil','Extreme foreshortening','Space around the limbs','Facial acting','Head and body designs',
  'Body outlines','Character variations','Staging two subjects','Space around the hand','Line weights','Form and cast shadows','Pressure through turns']
const runs=JSON.parse(file('Evidence/runs.json')) as string[]
assert(runs.length===titles.length)
const rows:Row[]=runs.map((id,i)=>{
  const score=JSON.parse(file('Evidence/'+id+'/results.json')).test
  const n=score.count
  let original:number|undefined
  if(id==='06-turn'){
     const items=JSON.parse(file('Evidence/'+id+'/widths.json')).observations
     assert(items.length===n&&items.every((v:{initial:{score:{hard:number}}})=>v.initial.score.hard===0))
     original=items.reduce((a:number,r:{initial:{score:{error:number}}})=>a+r.initial.score.error,0)/n
  }
  return {id,name:titles[i]!,stage:id.slice(0,2),before:Math.round(n*score.first.hard),
    after:Math.round(n*score.selected.hard),count:n,losses:score.losses,wins:score.wins,note:notes[i]!,
    original,error:id.startsWith('06')?[score.first.error,score.selected.error]:undefined}
})
// Keep the compressed drawings outside the JSON tree. Inflate only the
// drawings the artist requests. This works from a single local HTML file.
const bits:string[]=[]
function pack(fileName:string){
  const bytes=readFileSync(join(folder,fileName))
  if(fileName.endsWith('.svg')){
    assert(!/<(?:script|image|iframe|filter|foreignObject)\b|\sonload=|\shref=|NaN|Infinity/i.test(bytes.toString()),fileName)
  }
  const str=gzipSync(bytes,{level:5}).toString('base64')
  bits.push('<script type="application/octet-stream" id="piece'+bits.length+'">'+str+'</script>')
}
for(const d of drawings)pack(d.file+'.svg')
for(const s of studies)pack(s.file+'.svg')
for(const row of rows)pack('Evidence/'+row.id+'/results.json')
pack('Evidence/06-turn/widths.json')
const content=JSON.stringify({drawings,studies,rows,worker}).replaceAll('<','\\u003c')
const result=html('template.html').replace('/*STYLE*/',()=>html('look.css')).replace('/*DATA*/',()=>content)
    .replace('/*BITS*/',()=>bits.join('\n'))
    .replace('/*APP*/',()=>client.replace(/<\/script/ig,'<\\/script'))
writeFileSync(join(folder,'Start Here.html'),result)
console.log(drawings.length,'drawings',studies.length,'studies',rows.length,'comparisons',Buffer.byteLength(result),'bytes')
console.log('Cover alternatives',Object.keys(drawings[0]!.versions).length)
