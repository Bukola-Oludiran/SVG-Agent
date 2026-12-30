/** Bundle the page and the SVG Agent renderer. The worker is embedded so
 * the page works offline from file:// in Chromium and Safari. */
import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const [path]=process.argv.slice(2)
if(!path)throw Error('Use build.mts /path/to/Studio.html')
const file=(s:string)=>fileURLToPath(new URL(s,import.meta.url))
const read=(s:string)=>readFileSync(file(s),'utf8')
async function bundle(name:string){
 const b=await build({entryPoints:[file(name)],platform:'browser',bundle:true,format:'iife',target:'es2022',minify:true,write:false})
 return b.outputFiles[0]!.text
}
const script='const workerSource='+JSON.stringify(await bundle('worker.mts'))+';\n'+await bundle('studio.mts')
const html=read('studio.html').replace('/*STYLE*/',()=>read('studio.css'))
 .replace('/*SCRIPT*/',()=>script.replace(/<\/script/gi,'<\\/script'))
writeFileSync(path,html)
