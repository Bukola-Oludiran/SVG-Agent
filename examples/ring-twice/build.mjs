import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const {stage,cameras}=await import(['guided','anatomy'].includes(process.argv[3])?'./guided/stage.mjs':'./stage.mjs')
const {buildShot,parseFilm}=await import(pathToFileURL(join(process.env.SVG_AGENT_DIR,'scripts/image-rig/handoff.mjs')))
const anatomy=process.argv[3]==='anatomy'?await import('./anatomy.mjs'):undefined
const out=resolve(process.argv[2])
mkdirSync(out)
for(const name of ['original','revised']){
 const late=name==='revised'
 const {art,shot,motion,exposures}=stage(late,anatomy)
 console.log(art.length,exposures.layers.map(l=>l.drawings.length),motion.tracks.length)
 const base=buildShot(art,motion,shot,exposures)
 const audioFile='audio/'+name+'.json'
 const audio=existsSync(audioFile)?JSON.parse(readFileSync(audioFile)):undefined
 const film=parseFilm({...base,id:'ring-twice',shots:cameras(late),audio})
 const dir=join(out,name)
 mkdirSync(dir)
 writeFileSync(join(dir,'art.svg'),art)
 for(const [k,data] of Object.entries({shot,motion,exposures,film}))writeFileSync(join(dir,k+'.json'),JSON.stringify(data))
}
