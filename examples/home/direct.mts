/** Rebuild an acting pass from the study records or the portable policy. */
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {neutral,pencil,stage,shot,type Action,type Charts} from './block.mts'
import {writeFilm} from './film.mts'
import {learned, type Principle} from '../../src/motion/acting/performance.ts'
type Policy=Record<string,string>
type Pass={
 name:string,prepare?:(c:Charts,policy:Policy)=>void,
 apply?:(poses:Action[],policy:Policy,c:Charts)=>Action[]|void
}
const tag=(n:number)=>String(n).padStart(2,'0')
export async function direct(count:number,root?:string){
 if(!Number.isInteger(count)||count<0||count>12)throw Error('Choose 0 for the control, or 1 through 12 for a lesson.')
 const read=(f:string)=>JSON.parse(fs.readFileSync(f,'utf8'))
 const c=structuredClone(neutral())
 const queue:{id:string,rule:Policy,pass:Pass}[]=[]
 for(let i=1;i<=count;i++){
   const id=tag(i)
   const rule:Policy=root?read(path.join(root,id,'study/freeze.json')).policy:learned[id as Principle]
   const pass:Pass=await import('./passes/'+id+'.mts')
   if(!rule||!pass.name)throw Error('Missing lesson '+id)
   pass.prepare?.(c,rule)
   queue.push({id,pass,rule})
 }
 let drawings=Array.from({length:shot.frames},(_,i)=>pencil(i,c))
 for(const {pass,rule} of queue)drawings=pass.apply?.(drawings,rule,c)??drawings
 const poses=drawings.map((r,i)=>stage({...r,f:i},c))
 const applied=queue.map(({id,pass,rule})=>({id,name:pass.name,rule}))
 return {poses,applied}
}
if(path.resolve(process.argv[1]??'')===fileURLToPath(import.meta.url)){
 const [number,dest,...args]=process.argv.slice(2)
 if(!dest)throw Error('Use direct.mts N <new folder> [--records <root>] [--source] [--recorded]')
 if(fs.existsSync(path.join(dest,'film.json')))throw Error('Choose a fresh destination')
 const {poses,applied}=await direct(Number(number),args.includes('--records')?args[args.indexOf('--records')+1]:undefined)
 const label=applied.length?tag(+number)+' · '+applied.at(-1)!.name:'Redrawn control'
 // Preserve the original study only when replaying its recorded bytes.
 writeFilm(dest,poses,'Home · '+label,args.includes('--source'),!args.includes('--recorded'))
 fs.writeFileSync(path.join(dest,'applied.json'),JSON.stringify(applied,null,2)+'\n')
}
