/** Bundle the offline viewer and the same engine that made the film.
 * Read the local thumbnails. No network resources are required. */
import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {guides} from './traces.mts'
import {shots,second} from './timeline.mts'
const [directory,html]=process.argv.slice(2)
if(!directory||!html)throw Error('Use build.mts movie-directory new-file.html')
const local=(name:string)=>fileURLToPath(new URL(name,import.meta.url))
const text=(name:string)=>readFileSync(local(name),'utf8')
const js=async (file:string)=>{
  const b=await build({entryPoints:[local(file)],platform:'browser',bundle:true,minify:true,format:'iife',target:'es2022',write:false})
  return b.outputFiles[0]!.text
}
const thumb=[43,145,191,291,368,444,495,566,636,689,763,850,924,949,1080]
const moments=[116,291,331,368,444,566,636,763,850,924,949,1080]
const label=['Stop','The sleeping city','First try','Second try','The idea','The whistle','The jewel','The minute hand','The eye','The fountain','The fish','The last frame']
const traces=process.argv[4]?JSON.parse(readFileSync(process.argv[4],'utf8')):guides()
if(traces.main.length!==1080||traces.b.length!==282)throw Error('The motion guides have the wrong duration')
const pictures=thumb.map(i=>'data:image/jpeg;base64,'+readFileSync(join(directory,'Thumbnails',i+'.jpg')).toString('base64'))
const model={shots:shots.map(k=>k[1]),ids:shots.map(k=>k[0]),alternate:second,moments,label,pictures,traces,heads:shots.map(k=>k[3])}
const script='const showData='+JSON.stringify(model)+',workerSource='+JSON.stringify(await js('worker.mts'))+';\n'+await js('studio.mts')
const page=text('studio.html').replace('/*STYLE*/',()=>text('studio.css')).replace('/*SCRIPT*/',()=>script.replace(/<\/script/gi,'<\\/script'))
writeFileSync(html,page,{flag:'wx'})
