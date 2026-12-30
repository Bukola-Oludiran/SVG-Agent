/** Build an entirely local HTML studio. No manuscript or remote assets. */
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {example,forceLessons} from '../../src/construction/index.ts'
import {figureItem} from '../../src/construction/pose.ts'
const here=fileURLToPath(new URL('.',import.meta.url))
const folder=resolve(process.argv[2]!)
const out=resolve(process.argv[3]!)
const data={
 actors:{oru:figureItem.parse(example('oru-ready').plan.items[0]),ama:figureItem.parse(example('ama').plan.items[0])},
 lessons:forceLessons.map(l=>({...l,name:example(l.example).title,
   plan:JSON.parse(readFileSync(resolve(folder,l.id,'plan.json'),'utf8')),
   image:'data:image/png;base64,'+readFileSync(resolve(folder,l.id,'study.png')).toString('base64')})),
 score:JSON.parse(readFileSync(resolve(here,'results.json'),'utf8')),
}
const [bundle]=(await build({entryPoints:[resolve(here,'player.ts')],bundle:true,write:false,
    platform:'browser',target:'es2021',charset:'utf8',format:'iife',minify:true,legalComments:'inline'})).outputFiles
const page=readFileSync(resolve(here,'workshop.html'),'utf8')
 .replace('/*DATA*/',()=>('const ATLAS='+JSON.stringify(data).replaceAll('<','\\u003c')+';'))
 .replace('/*APP*/',()=>bundle!.text.replaceAll(/<\/script/gi,'<\\/script'))
writeFileSync(out,page,{flag:'wx'})
console.log('Saved',out,Buffer.byteLength(page),'bytes',data.lessons.length,'lessons')
