/** Load only the artist's sparse cues. No mesh, joint angles or case labels enter a prediction. */
import {readdirSync,readFileSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import type {LifeCues} from '../../../src/construction/life/cues.ts'
const here=dirname(fileURLToPath(import.meta.url))
export function inputs(root:string,split:string):[string,LifeCues][]{
  const read=(path:string)=>JSON.parse(readFileSync(path,'utf8'))
  const dir=join(root,split,'inputs')
  const rows:Record<string,LifeCues>=split==='held'?read(join(here,'../inputs.json')):Object.fromEntries(
    readdirSync(dir).filter(k=>k.endsWith('.json')).map(k=>[k.slice(0,-5),read(join(dir,k))]))
  return Object.keys(rows).sort().map(k=>[k,rows[k]!])
}
