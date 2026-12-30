/** Single-file viewer. All motion data and the renderer stay local. */
import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const [data,path]=process.argv.slice(2)
if(!data||!path)throw Error('Use build.mts Timeline.json Studio.html')
const file=(s:string)=>fileURLToPath(new URL(s,import.meta.url))
const read=(s:string)=>readFileSync(file(s),'utf8')
async function bundle(name:string){
 const b=await build({entryPoints:[file(name)],platform:'browser',bundle:true,format:'iife',target:'es2022',minify:true,write:false})
 return b.outputFiles[0]!.text
}
const time=JSON.parse(readFileSync(data,'utf8'))
if(time.length!==479)throw Error('Rebuild the contact timeline first.')
const script='const workerSource='+JSON.stringify(await bundle('worker.mts'))+',timeline='+JSON.stringify(time)+';\n'+await bundle('studio.mts')
const html=read('studio.html').replace('/*STYLE*/',()=>read('studio.css'))
 .replace('/*SCRIPT*/',()=>script.replace(/<\/script/gi,'<\\/script'))
writeFileSync(path,html)
