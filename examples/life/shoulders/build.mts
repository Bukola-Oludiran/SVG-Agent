import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
const file=(name:string)=>fileURLToPath(new URL(name,import.meta.url))
const source=(name:string)=>readFileSync(file(name),'utf8')
const b=await build({entryPoints:[file('workbench.mts')],bundle:true,write:false,platform:'browser',target:'es2022',minify:true})
const js=b.outputFiles[0]!.text.replaceAll('</script','<\\/script')
const html=source('workbench.html').replace('/*STUDIO_STYLE*/',()=>source('workbench.css')).replace('/*STUDIO_JS*/',()=>js)
writeFileSync(process.argv[2]!,html)
console.log('Built the offline shoulder study.',html.length)
