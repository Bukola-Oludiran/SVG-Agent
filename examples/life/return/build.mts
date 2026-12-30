/** Bundle the offline pages. Watch uses nearby movies and the album uses nearby drawings. */
import {build} from 'esbuild'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
const [out='',mode='all',chart]=process.argv.slice(2)
if(!out)throw Error('Provide the destination folder')
if(!['desk','watch','album','all'].includes(mode))throw Error('Choose desk, watch, album or all')
mkdirSync(out,{recursive:true})
const file=(k:string)=>fileURLToPath(new URL(k,import.meta.url))
const text=(k:string)=>readFileSync(file(k),'utf8')
const seal='<svg viewBox="-24 -24 48 48" class="signet" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><circle r="17.5"/><circle r="21" stroke-opacity=".38"/><path d="M-1-12Q-12 3 4 8Q11 9 13 5A14 14 0 0 1-1-12" fill="currentColor" stroke="none"/><path d="M5 -12Q5 -4 -1 -3Q5 -2 5 4Q6 -2 12 -3Q6 -4 5 -12" stroke-width=".7" fill="#fff1d0"/>'+Array.from({length:12},(_,i)=>'<path transform="rotate('+30*i+')" d="M0 -17.5V-'+(i%3?19:23)+'"/>').join('')+'</svg>'
const header=(desk:boolean)=>'<header><a class="brand" href="Watch.html">'+seal+'A Song for Six</a><nav aria-label="Project"><a href="Watch.html" '+(desk?'':'aria-current="page"')+'>Watch</a><a href="Make a take.html" '+(desk?'aria-current="page"':'')+'>Make a take</a></nav></header>'
async function js(name:string){
  const r=await build({entryPoints:[file(name)],platform:'browser',bundle:true,format:'iife',target:'es2022',minify:true,write:false})
  return r.outputFiles[0]!.text
}
function save(src:string,target:string,script:string){
  const data=text(src).replace('/*UI*/',()=>text('ui.css')).replace('<!--HEADER-->',()=>header(src==='frame.html'))
    .replace('<!--SEAL-->',()=>seal).replace('/*SCRIPT*/',()=>script.replace(/<\/script/gi,'<\\/script'))
  writeFileSync(join(out,target),data,{flag:'wx'})
}
if(mode==='all'||mode==='desk')save('frame.html','Make a take.html',
  'const sourceCode='+JSON.stringify(await js('worker.mts'))+';\n'+await js('frame.mts'))
if(mode==='all'||mode==='album'){
  mkdirSync(join(out,'Frames'),{recursive:true})
  save('album.html','Frames/index.html',await js('album.mts'))
}
if(mode==='all'||mode==='watch'){
  if(!chart)throw Error('Provide the chart for the movie')
  const data=JSON.parse(readFileSync(chart,'utf8'))
  save('watch.html','Watch.html','const chart='+JSON.stringify(data)+';\n'+await js('watch.mts'))
}
