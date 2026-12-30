import {build,type Plugin} from 'esbuild'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {isDeepStrictEqual} from 'node:util'
import {bodies,keys,shot,sourceKey} from '../poses.mts'
import {lifeCues,type LifeCues} from '../../../src/construction/life/cues.ts'
import {readFileSync,writeFileSync} from 'node:fs'
const file=(name:string)=>fileURLToPath(new URL(name,import.meta.url))
const source=(name:string)=>readFileSync(file(name),'utf8')
// The worker emits paths exclusively. Never try to read a filesystem font
// from a local page. Fail explicitly if a future drawing adds glyphs.
const pathsOnly:Plugin={name:'path-portraits',setup(b){
  b.onResolve({filter:/^\.\/font-loader$/},q=>q.importer.endsWith('/type/glyphs.ts')?{path:'none',namespace:'no-font'}:undefined)
  b.onLoad({filter:/.*/,namespace:'no-font'},()=>({contents:
    "export function loadVendoredFont(){throw Error('Expected vector paths only.')} export const vendoredFontPath=x=>x"}))
}}
async function bundle(name:string){
  const b=await build({entryPoints:[file(name)],bundle:true,write:false,platform:'browser',format:'iife',
    target:'es2022',minify:true,plugins:[pathsOnly],logLevel:'warning'})
  return b.outputFiles[0]!.text.replaceAll('</script','<\\/script')
}
// Never put reference controls into the ordinary workbench. On an explicit
// request, pair every input with its sparse source and keep only joint data.
const [output,option,folder,...rest]=process.argv.slice(2)
if(!output||rest.length||option!==undefined&&(option!=='--measured'||!folder)){
  throw Error('Usage: build.mts OUTPUT.html [--measured DIRECTORY]')
}
const controls:Record<string,NonNullable<LifeCues['neckLinks']>>={}
if(folder){
  for(const frame of bodies)for(const name of keys){
    const k=sourceKey(frame,name)
    const card=lifeCues.parse(JSON.parse(readFileSync(join(folder,frame,name+'.json'),'utf8')))
    const {neckLinks,...points}=card
    if(!neckLinks||!isDeepStrictEqual(points,shot('oru',name,undefined,{},frame).pose)){
      throw Error('Measured joints need a matching pose and body for '+k)
    }
    controls[k]=neckLinks
  }
  console.log('Matched',Object.keys(controls).length,'optional rig controls')
}
const worker=await bundle('worker.mts')
const client=await bundle('workbench.mts')
const html=source('workbench.html').replace('/*STUDIO_STYLE*/',()=>source('workbench.css'))
  .replace('/*RIG_DATA*/',()=>JSON.stringify(controls).replaceAll('<','\\u003c'))
  .replace('/*WORKER_JS*/',()=>worker).replace('/*STUDIO_JS*/',()=>client)
writeFileSync(output,html)
console.log('Built offline neck study',html.length,'characters')
