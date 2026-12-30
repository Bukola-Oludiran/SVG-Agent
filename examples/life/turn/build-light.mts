/** Assemble a local comparison from two independent surface records. */
import {readFileSync,writeFileSync} from 'node:fs'
import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'

const [a,b,path]=process.argv.slice(2)
if(!a||!b||!path)throw Error('Use build-light.mts before.json after.json output.html')
const maps=[a,b].map(p=>JSON.parse(readFileSync(p,'utf8')))
for(const q of maps){
  if(q.format!=='life-cheek/v1'||q.width!==828||q.height!==576||q.elevation!==5||q.azimuth!==32||
    q.scale!==900||!q.ama?.vectors||!q.oru?.vectors)throw Error('Incompatible surface records.')
}
for(const k of ['ama','oru'])if(JSON.stringify(maps[0][k].report.sun)!==JSON.stringify(maps[1][k].report.sun))
  throw Error('Use matching light directions.')
const file=(s:string)=>fileURLToPath(new URL(s,import.meta.url))
const js=await build({entryPoints:[file('light.mts')],platform:'browser',bundle:true,format:'iife',target:'es2022',
  define:{maps:JSON.stringify(maps)},minify:true,write:false})
const html=readFileSync(file('light.html'),'utf8').replace('/*APP*/',()=>js.outputFiles[0]!.text.replace(/<\/script/gi,'<\\/script'))
writeFileSync(path,html)
