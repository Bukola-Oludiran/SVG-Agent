/** Export a proof at one of the two control points. All acting clocks
 * and drawing operations are the same as in the production shot. */
import path from 'node:path'
import fs from 'node:fs'
import {direct} from './direct.mts'
import {exposeFilm} from './film.mts'
import {plate,type Mode} from './proof.mts'

const [pass,dir,...styles]=process.argv.slice(2)
if(!dir)throw Error('Use check.mts 12 <directory> flat line silhouette')
const {poses}=await direct(Number(pass))
const {film,marks}=exposeFilm(poses,'Home · '+pass,true)
for(const mode of styles.length?styles:['flat']){
 if(!['flat','line','silhouette','paint'].includes(mode))throw Error('Choose flat, line, silhouette or paint')
 const folder=path.join(dir,mode)
 const project=mode==='paint'?film:plate(film,mode as Mode)
 fs.mkdirSync(folder,{recursive:true})
 for(const [file,data] of Object.entries({poses,marks,film:project})){
    fs.writeFileSync(path.join(folder,file+'.json'),JSON.stringify(data),{flag:'wx'})
 }
 console.log(mode,project.title,project.width,project.height,project.fps)
}
