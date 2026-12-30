/** Make a portable Studio film, with an optional original WAV.
 * The local clock starts on the first picture of Home. */
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseFilm} from '../../src/film/core.ts'
import {mediaHash,mixSound,recipeSchema} from '../../src/film/audio.ts'
import {buildShot} from '../../scripts/shot-handoff.mts'
import {direct} from './direct.mts'
import {source} from './film.mts'
import {shot} from './block.mts'
import {scenery} from './set.mts'
import {atmosphere} from './atmosphere.mts'

const title='A Song for Six · Home'
export const recipe=recipeSchema.parse({version:1,sampleRate:48000,
 sources:[{id:'original',terms:'A Song for Six. Use this music with the original production.',file:'Home.wav'}],
 cues:[['in',0],['land',24],['call',38],['answer',46],['touch',74],['release',83]].map(([id,frame])=>({id,frame})),
 clips:[{id:'mix',source:'original',cue:'in'}]})
export async function home(pass:number,wav?:string){
 const {poses,applied}=await direct(pass)
 const cast=source(poses,true),lights=atmosphere(poses),set=scenery()
 const settings={...shot,title}
 const assembled=cast.art.replace('</defs>',set.paints+lights.paint+'</defs>'+set.plates).replace('</svg>',lights.art+'</svg>')
 // Composite each level as one surface, as the Xsheet does. This group
 // alpha rounds to 255 at 8 bits but still requests an isolated surface
 // in Chromium. Otherwise subpixel edges may be blended into the town
 // before all paint and ink within a drawing has been combined.
 const art=assembled.replace(/<g id="(city|resonators|veranda|oru|arm|pip|sunlight)"/g,'<g id="$1" opacity=".9985"')
 const motion={...cast.motion,tracks:[...cast.motion.tracks,...lights.tracks]}
 const raw=buildShot(art,motion,settings,cast.sheet)
 raw.notes='Oru waits for Pip. Keep the bill and nose together on frames 74 through 82. The native OpenToonz composition softens only the distant town.'
 if(wav){
   const bytes=fs.readFileSync(wav),hash=mediaHash(bytes)
   raw.audio={...recipe,sources:recipe.sources.map(({id,terms})=>({id,terms,hash})),media:[{hash,wav:bytes.toString('base64')}]}
   const result=mixSound(raw,raw.audio)
   if(result.report.samples!==210000)throw Error('Check the Home sound cut')
 }
 const film=parseFilm({...raw,id:'home'})
 return {poses,applied,art,film,settings,marks:cast.marks,sheet:cast.sheet,motion}
}
if(path.resolve(process.argv[1]??'')===fileURLToPath(import.meta.url)){
 const [dir,wav,pass='12']=process.argv.slice(2)
 if(!dir)throw Error('Use home.mts <new folder> [Home.wav] [pass]')
 const shot=await home(+pass,wav)
 fs.mkdirSync(dir)
 fs.mkdirSync(path.join(dir,'source'))
 const write=(name:string,data:any)=>fs.writeFileSync(path.join(dir,name),typeof data==='string'?data:JSON.stringify(data),{flag:'wx'})
 write('film.json',shot.film)
 write('project.json',shot.film.projects.study)
 for(const k of ['poses','marks','applied'] as const)write(k+'.json',shot[k])
 for(const [k,v] of Object.entries({'art.svg':shot.art,'shot.json':shot.settings,'exposures.json':shot.sheet,'motion.json':shot.motion}))write('source/'+k,v)
 if(wav){
   write('source/score.json',recipe)
   fs.copyFileSync(wav,path.join(dir,'source','Home.wav'))
 }
 console.log(shot.art.length,'SVG bytes,',shot.film.projects.study.motion.tracks.length,'tracks,',shot.poses.length,'frames')
}
