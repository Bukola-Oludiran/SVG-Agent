/** Bundle the offline viewer and the same engine that made the film.
 * Read eight local thumbnails. No network resources are required. */
import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {cuts,alternate,bells} from './timeline.mts'
const [directory,html]=process.argv.slice(2)
if(!directory||!html)throw Error('Use build.mts movie-directory new-file.html')
const local=(name:string)=>fileURLToPath(new URL(name,import.meta.url))
const text=(name:string)=>readFileSync(local(name),'utf8')
const js=async (file:string)=>{
  const b=await build({entryPoints:[local(file)],platform:'browser',bundle:true,minify:true,format:'iife',target:'es2022',write:false})
  return b.outputFiles[0]!.text
}
const thumb=[24,101,163,212,287,354,438,569]
const pictures=thumb.map(i=>'data:image/jpeg;base64,'+readFileSync(join(directory,'Thumbnails',i+'.jpg')).toString('base64'))
const model={shots:cuts.map(k=>k.start),alternate,bells,pictures}
const script='const showData='+JSON.stringify(model)+',workerSource='+JSON.stringify(await js('worker.mts'))+';\n'+await js('studio.mts')
const page=text('studio.html').replace('/*STYLE*/',()=>text('studio.css')).replace('/*SCRIPT*/',()=>script.replace(/<\/script/gi,'<\\/script'))
writeFileSync(html,page,{flag:'wx'})
