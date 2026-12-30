/** Open the exact SVG stack that fed the master. Verify all checksums
 * before exporting a single frame or a gallery of production poses. */
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {Resvg} from '@resvg/resvg-js'
import {levels,type Exposure} from './scene.mts'
import {doc} from '../wind/ink.mts'
import {still} from './recipe.mts'
const [source,destination,...chosen]=process.argv.slice(2)
if(!source||!destination)throw Error('Use gallery.mts render-folder new-gallery [rows]')
const selected:Record<number,string>={1:'The invitation',21:'Gather',32:'Takeoff',62:'Across the lens',93:'The arcade',
  137:'On the quay',179:'Heel and toe',221:'Touch',275:'Across the city',326:'The last stone',389:'Oru',409:'The missing span',
  419:'The first landing',433:'Ama',489:'Underfoot',560:'Upstream',600:'The turn',645:'A glance',714:'The threshold',742:'Where the river climbs'}
const sha=(s:string|Uint8Array)=>createHash('sha256').update(s).digest('hex')
const edit=JSON.parse(readFileSync(join(source,'Take.json'),'utf8'))
mkdirSync(destination,{recursive:true})
const exportFile=(path:string,data:Uint8Array|string)=>{
  if(existsSync(path)&&sha(readFileSync(path))===sha(data))return
  writeFileSync(path,data,{flag:'wx'})
}
for(const t of (chosen.length?chosen.map(Number):Object.keys(selected).map(Number))){
  const recipe=still(t);recipe.edit=edit
  const number=String(t).padStart(4,'0'),base=join(destination,number+' '+(selected[t]??'Study'))
  const archive=readFileSync(join(source,'Vectors',number+'.json.gz'))
  const record=JSON.parse(readFileSync(join(source,'Records',number+'.json'),'utf8'))
  if(sha(archive)!==record.archiveHash)throw Error('Changed archive at '+number)
  const {defs,art}:{defs:string,art:Exposure}=JSON.parse(gunzipSync(archive).toString())
  const svg=doc(defs+levels.map(l=>art[l]).join(''))
  if(sha(svg)!==record.vectorHash)throw Error('Changed drawing at '+number)
  const target=new Resvg(svg,{fitTo:{mode:'width',value:record.width},font:{loadSystemFonts:false}}).render()
  if(sha(target.pixels)!==record.rgbaHash)throw Error('Raster mismatch at '+number)
  exportFile(base+'.svg',svg)
  exportFile(base+'.png',target.asPng())
  exportFile(base+'.json',JSON.stringify(recipe,null,2)+'\n')
  console.log(number,'exact master',record.width+'px')
}
