/** Print actual editable vectors. Cache the four line passes and combine them
 * with 27 sets of surface shapes. Check each drawing against a complete export.
 * No candidate score enters the drawing engine. Run proof.py after this step. */
import {existsSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {Resvg} from '@resvg/resvg-js'
import assert from 'node:assert/strict'
import {constructDrawing,prepareDrawing,example,fitConstruction,type ConstructionPlan} from '../../../../src/construction/index'
import {renderBoard} from '../../../../src/construction/render'
import {cuts,materials,lines,feathers,spotSchema,firstInk,inkPolicy,type InkPolicy} from '../../../../src/construction/ink-policy'
import {compileToSvg} from '../../../../src/compile/resolve'
import type {Document,Group,Shape} from '../../../../src/ir/types'

const [split,root,job='0',workers='1']=process.argv.slice(2) as [string,string,string?,string?]
const source={
 train:['sprint','counterturn','face','emotion','fingers','foot','fold-cape','fold-spiral'],
 validation:['pull','shoulder','portrait','fist','sole','fold-pinch'],
 test:['stride','balance','signal','ratios','pinch','run','watchmaker','dispatch','glider','bell'],
 pilot:['back','keystone','palm']
}
if(!Object.hasOwn(source,split)||!root) throw Error('Use train|validation|test|pilot <directory> [job jobs]')
if(existsSync(join(root,'freeze.json'))!==(split==='test'))throw Error('Only print test subjects after the SkillOpt freeze.')
const digest=(x:string|Uint8Array)=>createHash('sha256').update(x).digest('hex')
const tag=(rule:InkPolicy)=>[rule.cut,rule.material,rule.line,rule.feather].join('/')
const guard=split==='test'?JSON.parse(readFileSync(join(root,'freeze.json'),'utf8')).policy:firstInk
if(split==='test')assert.deepEqual(guard,inkPolicy)
function save(name:string,value:unknown){writeFileSync(name,JSON.stringify(value,null,2)+'\n')}
function heading(name:string,i:number):ConstructionPlan{
 const plan=example(name).plan
 const n=name.split('').reduce((s,x)=>s+x.charCodeAt(0),0)
 const turn=((n*7+i*19)%43)-21
 return fitConstruction({...plan,layers:['ink'],weight:1,paper:'#ffffff',ink:'#000000',medium:'digital',size:1500,
   camera:{...plan.camera,azimuth:(plan.camera?.azimuth||0)+turn,elevation:(plan.camera?.elevation||0)+((n+11*i)%27)-13}},.105)
}
function writeProof(dir:string,name:string,doc:Document){
 const {svg,warnings}=compileToSvg(doc)
 assert.deepEqual(warnings,[])
 const hashes=[]
 for(const size of [384,116]){
   const output=new Resvg(svg,{fitTo:{mode:'width',value:size},font:{loadSystemFonts:false}}).render().asPng()
   writeFileSync(join(dir,name+'-'+size+'.png'),output)
   hashes.push(digest(output))
 }
 return hashes
}
const isPatch=(x:Shape)=>/-(spot|print)-[0-9a-f]{6}(?:-\d+)?$/i.test(x.id!)
const group=(e:Shape)=>e.kind==='group'&&e.children[0]?.kind==='group'?e.children[0]:null
// Keep semantic owner order. All the shadows of one part precede its marks.
function combined(p:Document,b:Document,order:string[]){
 const groups=new Map<string,Group>()
 const other:Shape[]=[]
 for(const [doc,spots] of [[p,true],[b,false]] as const){
  for(const obj of doc.root.children){
    const sub=group(obj)
    if(!sub||obj.kind!=='group'){if(!spots)other.push(obj);continue}
    if(!groups.has(obj.id!))groups.set(obj.id!,{...obj,children:[{...sub,children:[]}]})
    group(groups.get(obj.id!)!)!.children.push(...sub.children.filter(s=>isPatch(s)===spots))
  }
 }
 const merged=order.flatMap(id=>{const q=groups.get(id);return q&&group(q)!.children.length?[q]:[]})
 return {...p,root:{...p.root,children:[...merged,...other]}}
}
function render(name:string,i:number){
 const id=split+'-'+name+'-'+i,dir=join(root,'proofs',id)
 if(existsSync(join(dir,'manifest.json'))){console.log('Already printed',id);return}
 mkdirSync(dir,{recursive:true})
 const then=Date.now(),plan=heading(name,i)
 const key:[number,number,number]=[i===0?-.63:i===1?.61:-.32,i===1?.88:.96,i===0?1.04:i===1?.93:1.28]
 const clean=constructDrawing(plan)
 const original=writeProof(dir,'clean',clean.document)
 const {board}=prepareDrawing({...plan,spot:{pass:'finish',key}})
 const order=Object.keys(board.report.controls)
 const make=(spot:Record<string,unknown>)=>{
    board.options.spot=spotSchema.parse({...spot,key})
    board.report.counts.paths=0
    board.report.counts.clipped=0
    board.report.counts.hidden=0
    board.report.unrepresented=[]
    return renderBoard(board).document
 }
 const mask=writeProof(dir,'mask',make({pass:'silhouette'}))
 const pens=lines.map(line=>make({...firstInk,line,pass:'contour'}))
 const all:Record<string,string[]>={}
 for(const cut of cuts)for(const material of materials)for(const feather of feathers){
    const field=make({cut,material,feather,pass:'shadow'})
    for(const [j,line] of lines.entries()){
       const text=tag({cut,material,line,feather})
       const doc=combined(field,pens[j]!,order)
       all[text]=writeProof(dir,text.replaceAll('/','-'),doc)
    }
 }
 const check=writeProof(dir,'check',make({...guard,pass:'finish'}))
 assert.deepEqual(check,all[tag(guard)],'Ink separations differ from a complete print '+id)
 const record={id,family:name,hash:digest(JSON.stringify(plan)),key,plan,novel:['run','watchmaker','dispatch','glider','bell'].includes(name),
    original,mask,options:all,verified:tag(guard)}
 save(join(dir,'manifest.json'),record)
 console.log(id,board.faces.length,'faces',Object.keys(all).length,'proof pairs',Math.round((Date.now()-then)/100)/10+'s')
}
const tests=source[split as keyof typeof source]!.flatMap(name=>Array.from({length:split==='train'?3:split==='pilot'?1:2},(_,i)=>[name,i] as const))
for(const [i,[name,j]] of tests.entries())if(i%Number(workers)===Number(job))render(name,j)
