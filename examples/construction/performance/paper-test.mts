/** Check the contrast that reaches the paper. The three paint alternatives
 * and the line mask come from the final vector paths in these SVGs.
 * This is an evaluation only. It cannot select or rewrite an engine rule. */
import {mkdirSync,writeFileSync,existsSync} from 'node:fs'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Resvg} from '@resvg/resvg-js'
import {constructDrawing,finishDrawing,type ConstructionPlan} from '../../../src/construction'
import {compileToSvg} from '../../../src/compile/resolve'
import {blend} from '../../../src/construction/media'
import {priorTone,planes,drops} from '../../../src/construction/shadow-rule'
import {tonePolicy} from '../../../src/construction/shadow-policy'
import {winterViews} from './winter.mts'
import {md} from './bench.mts'

const home=resolve(process.argv[2]??'out/test-paper')
if(existsSync(home))throw Error('Use an empty destination to keep the previous results.')
mkdirSync(home,{recursive:true})
const render=(plan:ConstructionPlan)=>{
  const {document,report}=constructDrawing(plan)
  const {svg,warnings}=compileToSvg(document)
  assert(!report.counts.clipped&&!report.warnings.length&&!warnings.length)
  assert(!/<(?:script|filter|image)\b|NaN|Infinity/.test(svg))
  return svg
}
function layers(svg:string){
  const head=svg.slice(svg.indexOf('<g '),svg.lastIndexOf('</svg>'))
  const paints=[...planes.single,...planes.deep,drops.dark].map(v=>blend('#ffffff','#342846',v))
  const tone=(mark:string)=>paints.some(v=>mark.includes(' fill="'+v+'"'))
  // All anatomy, line shapes and the small eye whites are identical
  // between these recipes. Only the filled tone paths can change.
  const shapes=/<path [^>]*\/>/g
  const keep=(test:(s:string)=>boolean)=>head.replace(shapes,v=>test(v)?v:'')
  const light=keep(tone),pen=keep(v=>!tone(v))
  assert(/<path/.test(light)&&/<path/.test(pen))
  assert(![...pen.matchAll(/(?:fill|stroke)="(#[a-z0-9]{6})"/g)].some(r=>!['#211b29','#ffffff'].includes(r[1]!)))
  return {pen,light}
}
const sizes=[1240,2200]
function raster(i:number,label:string,shapes:string,box:number,white=false){
  for(const size of sizes){
    const x=(2481-size)/2,y=(3503-size)/2
    const paper=white?'<rect width="2481" height="3503" fill="white"/>':''
    const graphic=`<svg xmlns="http://www.w3.org/2000/svg" width="2481" height="3503">${paper}<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 ${box} ${box}">${shapes}</svg></svg>`
    const data=new Resvg(graphic).render().asPng()
    writeFileSync(join(home,`${i}-${size}-${label}.png`),data)
  }
}
const notes=[]
const choices={single:priorTone,trained:tonePolicy,deep:{...tonePolicy,cast:'dark' as const}}
for(const [i,s] of winterViews().entries()){
  const base=s.plan()
  const plan=finishDrawing(base,{mode:'both',key:base.spot!.key,handLines:'full'})
  const solid=render({...plan,spot:{...plan.spot!,pass:'silhouette',shadows:undefined}})
  raster(i,'inside',solid.slice(solid.indexOf('<g '),solid.lastIndexOf('</svg>')),plan.size!)
  const row={id:s.id,family:s.family,plan:md(base),svg:{} as Record<string,string>}
  let line:string|undefined
  for(const [label,recipe] of Object.entries(choices)){
    const trial={...plan,spot:{...plan.spot!,shadows:{...plan.spot!.shadows!,recipe}}}
    const svg=render(trial)
    const parts=layers(svg)
    if(!line){
      line=parts.pen
      raster(i,'ink',line,plan.size!)
    }else assert.equal(md(line.match(/<path [^>]*\/>/g)),md(parts.pen.match(/<path [^>]*\/>/g)),'A recipe moved the lines in '+s.id)
    raster(i,label,parts.light,plan.size!,true)
    row.svg[label]=createHash('sha256').update(svg).digest('hex')
  }
  notes.push(row)
  console.log(s.id,'checked',i+1)
}
writeFileSync(join(home,'readings.json'),JSON.stringify({sizes,choices,notes},null,2)+'\n')
