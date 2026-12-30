/** Single-file viewer. All motion data and the renderer stay local. */
import {build} from 'esbuild'
import {dirname,join} from 'node:path'
import {springs} from './score.mts'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const [data,path,player]=process.argv.slice(2)
if(!data||!path)throw Error('Use build.mts Timeline.json Studio.html')
const file=(s:string)=>fileURLToPath(new URL(s,import.meta.url))
const read=(s:string)=>readFileSync(file(s),'utf8')
async function bundle(name:string){
 const b=await build({entryPoints:[file(name)],platform:'browser',bundle:true,format:'iife',target:'es2022',minify:true,write:false})
 return b.outputFiles[0]!.text
}
const time=JSON.parse(readFileSync(data,'utf8'))
if(time.length!==540)throw Error('Rebuild the contact timeline first.')
const crossings=existsSync(join(dirname(path),'Three Turns.mp4'))?springs.clicks:[]
const script='const toothTimes='+JSON.stringify(crossings)+',workerSource='+JSON.stringify(await bundle('worker.mts'))+',timeline='+JSON.stringify(time)+';\n'+await bundle('studio.mts')
if(player&&player!=='4k')throw Error('Player can be omitted for HD or set to 4k')
let html=read('studio.html').replace('/*STYLE*/',()=>read('studio.css'))
 .replace('/*SCRIPT*/',()=>script.replace(/<\/script/gi,'<\\/script'))
if(player==='4k')html=html.replaceAll('The%20First%20Tick.mp4','The%20First%20Tick%204K.mp4').replace('HD film','4K film')
writeFileSync(path,html,{flag:'wx'})
