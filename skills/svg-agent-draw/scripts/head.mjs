// Render each comparison with the actual native SVG-Agent study command.
// This helper does not draw facial contours or reposition features.
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const [folder,source,actor,...extra]=process.argv.slice(2)
if(!folder||folder==='--help'||extra.length){
  console.log('draw.sh head NEW_FOLDER [plan.json [actor-id]]')
  process.exit(folder==='--help'?0:2)
}
const base=process.env.SVG_AGENT_DIR
const from=name=>import(pathToFileURL(join(base,'src',name+'.ts')).href)
const {studyHead,checkHeadProfile}=await from('construction/index')
const {constructionCommand}=await from('tools/construction-cli')
const out=resolve(folder)
if(existsSync(out))throw Error('Choose a new output folder.')
const input=source?JSON.parse(readFileSync(source,'utf8')):{
  items:[{id:'subject',type:'head',planes:{lipLine:'diagonal'},eyeModel:'sphere',mouth:.23,expressive:.65}],
  size:900,medium:'digital',weight:1.05,paper:'#fff4e4',ink:'#28202b'
}
// Resolve a scene-relative gaze before detaching the subject from its parent.
const head=studyHead(input,{actor,bare:true,volumes:true,view:'front',span:1.54})
const who=head.items[0].id
mkdirSync(out,{recursive:true})
const save=(file,x)=>writeFileSync(join(out,file),JSON.stringify(x,null,2)+'\n')
save('source-plan.json',input)
save('volume-head.json',head)
save('sections.json',checkHeadProfile(head,who))
const studies=[
 ['front',0],['oblique',-36],['bridge',-55],['profile',-90],['reverse',90],
 ['head-block',-36],['skull-map',-90],['jaw-map',-36],['ear-map',-65],
 ['mouth-core',-36],['dental-arch',-36],['mouth-map',-36],['profile-map',-90],['feature-map',-36]
]
const rows=[]
for(let i=0;i<studies.length;i++){
  const [name,azimuth]=studies[i],dest=join(out,name)
  const flags={out:dest,azimuth:String(azimuth),elevation:'0'}
  if(i>=5)flags.step=name
  await constructionCommand(['draw',join(out,'volume-head.json')],flags)
  const report=JSON.parse(readFileSync(join(dest,'report.json'),'utf8'))
  const pins=report.controls[who]
  if(!pins)throw Error('Missing construction controls for '+name)
  if(name==='profile-map'&&!pins['profile-ruler']?.trueSide)throw Error('The profile must be a true side view.')
  rows.push({name,azimuth,controls:pins,warnings:[...report.warnings,...report.compileWarnings]})
}
save('views.json',{actor:who,views:rows})
const cards=studies.map(([name])=>'<figure><a href="'+name+'/out.svg"><img src="'+name+'/out.png" alt="'+name+'"></a><figcaption>'+name.replaceAll('-',' ')+' · <a href="'+name+'/report.json">Checks</a> · <a href="'+name+'/plan.json">Plan</a></figcaption></figure>').join('')
writeFileSync(join(out,'index.html'),'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Head construction</title><style>body{max-width:1300px;margin:4% auto;padding:0 4%;background:#fffdfa;color:#242137;font:16px/1.55 system-ui}h1{font:48px Georgia}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:22px}figure{margin:0}figcaption{padding:8px 0;text-transform:capitalize}img{width:100%;display:block}a{color:#164194}</style><h1>Head construction</h1><p>Inspect the bare head in its own frame. Compare the same character with hair and color in the final shot. Open an image for its native SVG.</p><p><a href="source-plan.json">Source plan</a> · <a href="volume-head.json">Isolated head</a> · <a href="sections.json">Surface sections</a> · <a href="views.json">All controls</a></p><main>'+cards+'</main></html>')
console.log('Open '+join(out,'index.html')+' and compare the native forms with the production drawing.')
