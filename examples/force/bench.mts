/** Recompute all candidate stroke controls without book files or network access. */
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {contourStops,shapeClauses,type ShapeRule} from '../../src/construction/force/shape.ts'
const folder=fileURLToPath(new URL('.',import.meta.url))
const target=resolve(process.argv[2]!)
const read=(file:string)=>JSON.parse(readFileSync(resolve(folder,file+'.json'),'utf8'))
const test=process.argv.includes('--test')
const write=(name:string,data:any)=>{
  writeFileSync(resolve(target,name+'.json'),JSON.stringify(data)+'\n',{flag:'wx'})
}
if(test!==existsSync(resolve(target,'freeze.json')))throw Error('Freeze training before opening the test split.')
const rules=read('rules')
const keys=Object.keys(rules.seed)
const policies=keys.reduce<string[][]>((list,k)=>list.flatMap(l=>Object.keys(shapeClauses[k as keyof ShapeRule]).map(v=>[...l,v])),[[]])
mkdirSync(target,{recursive:true})
if(!test)write('rules',rules)
for(const split of test?['test']:['train','validation']){
  const data=read(test?'held-out':'observations')[split]
  const trials=data.map((row:[number,string,number[],number[]])=>{
    const [page,tag,...actual]=row
    const part=tag.startsWith('arm')?'forearm':'shin'
    const options:Record<string,unknown>={}
    for(const policy of policies){
      const cfg=Object.fromEntries(keys.map((k,i)=>[k,policy[i]])) as ShapeRule
      const prediction=contourStops(part,cfg).flat()
      const error=actual.flat().reduce((sum,x,i)=>sum+Math.abs(x-prediction[i]!),0)/6
      options[policy.join('/')]={soft:+(1-error).toFixed(7),mae:+error.toFixed(7),hard:+(error<=.15)}
    }
    return {id:page+'-'+tag,family:part,hash:createHash('sha256').update(JSON.stringify(row)).digest('hex'),options}
  })
  write(split,trials)
}
