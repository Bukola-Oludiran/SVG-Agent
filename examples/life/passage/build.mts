/** Bundle the offline viewer and the same engine that made the film.
 * Read the local thumbnails. No network resources are required. */
import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {paths} from './traces.mts'
import {cuts,alternate} from './timeline.mts'
const [directory,html]=process.argv.slice(2)
if(!directory||!html)throw Error('Use build.mts movie-directory new-file.html')
const local=(name:string)=>fileURLToPath(new URL(name,import.meta.url))
const text=(name:string)=>readFileSync(local(name),'utf8')
const js=async (file:string)=>{
  const b=await build({entryPoints:[local(file)],platform:'browser',bundle:true,minify:true,format:'iife',target:'es2022',write:false})
  return b.outputFiles[0]!.text
}
const thumb=[32,93,179,221,326,409,489,560,645,714]
const moments=[26,179,221,409,433,645]
const label=['Release','The first run','The beak touches the water','The leap','Ama lands','The shared glance']
const traces=process.argv[4]?JSON.parse(readFileSync(process.argv[4],'utf8')):{main:paths(),b:paths(alternate,341,460)}
if(traces.main.length!==750||traces.b.length!==120)throw Error('The motion guides have the wrong duration')
const pictures=thumb.map(i=>'data:image/jpeg;base64,'+readFileSync(join(directory,'Thumbnails',i+'.jpg')).toString('base64'))
const model={shots:cuts.map(k=>k.start),alternate,moments,label,pictures,traces,heads:cuts.map(k=>k.title)}
const script='const showData='+JSON.stringify(model)+',workerSource='+JSON.stringify(await js('worker.mts'))+';\n'+await js('studio.mts')
const page=text('studio.html').replace('/*STYLE*/',()=>text('studio.css')).replace('/*SCRIPT*/',()=>script.replace(/<\/script/gi,'<\\/script'))
writeFileSync(html,page,{flag:'wx'})
