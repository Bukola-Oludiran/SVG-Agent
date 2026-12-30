/** Build one portable, zero-request HTML drawing studio. */
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import test from './results.json'
import extra from './transfer-results.json'
import form from './form/scores.json'
const here=fileURLToPath(new URL('.',import.meta.url))
const disk=(name:string)=>readFileSync(resolve(here,name),'utf8')
const out=resolve(process.argv[2]!)
const rows=[...test.rows,...extra.rows]
const points=Object.fromEntries(rows.map(r=>[r.actor+'--'+r.pose+'--'+r.camera.join(','),[r.values.prior.edge,r.values.basic.edge,r.values.selected.edge]]))
if(Object.keys(points).length!==1792)throw Error('Missing or duplicated results')
const stats={points,form:form.summary.all,first:test.summary,second:extra.summary}
const compiled=await build({entryPoints:[resolve(here,'player.mts')],platform:'browser',target:'es2021',bundle:true,
  format:'iife',write:false,minify:true,charset:'utf8',legalComments:'inline',define:{STATS:JSON.stringify(stats)}})
const js=compiled.outputFiles[0]!.text.replaceAll(/<\/script/gi,'<\\/script')
const html=disk('studio.html').replace('/*CSS*/',()=>disk('studio.css')).replace('/*PLAYER*/',()=>js)
mkdirSync(dirname(out),{recursive:true})
writeFileSync(out,html)
console.log('Studio',out,'bytes',Buffer.byteLength(html))
