import {readFileSync} from 'node:fs'
import {recipe,alternate} from './timeline.mts'
import {revision} from './revision.mts'
const [version,base]=process.argv.slice(2)
const input=(name?:string)=>recipe.parse(!name||name==='main'?{}:name==='alternate'?alternate:JSON.parse(readFileSync(name,'utf8')))
const chosen=input(version),source=input(base),{spans,rows}=revision(source,chosen)
console.log(JSON.stringify({chosen,source,spans,rows}))
