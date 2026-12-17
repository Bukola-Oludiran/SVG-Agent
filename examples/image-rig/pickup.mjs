// Run beside the handoff with plain Node. Half-open intervals. Preserve all
// existing sources and move the two bounding holds with the intervening cells.
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export function shift(sheet, layer, start, end, frames) {
  const next=structuredClone(sheet)
  const ranges=next.layers.find(l=>l.id===layer)?.ranges
  if(!ranges||![start,end,frames].every(Number.isInteger)||end<=start||frames===0)
    throw Error('Invalid exposure shift')
  const a=ranges.findIndex(r=>r.start===start)
  const b=ranges.findIndex(r=>r.end===end)
  const left=ranges[a-1],right=ranges[b+1]
  if(!left||!right||a<1||b<a||left.drawing!==right.drawing||
    left.end!==start||right.start!==end||start+frames<=left.start||end+frames>=right.end||
    ranges.slice(a-1,b+2).some(r=>r.correction)||sheet.cuts?.some(c=>c>=Math.min(start,start+frames)&&c<=Math.max(end,end+frames)))
    throw Error('Expected matching holds with room for the edit')
  left.end+=frames
  right.start+=frames
  for(const r of ranges.slice(a,b+1)){r.start+=frames;r.end+=frames}
  return next
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [, ,source,dest]=process.argv
  if(existsSync(dest))throw Error('Use a fresh destination')
  const file='exposures.json'
  const sheet=JSON.parse(readFileSync(join(source,file)))
  const revised=shift(sheet,'eyes',19,26,4)
  cpSync(source,dest,{recursive:true,errorOnExist:true,force:false})
  writeFileSync(join(dest,file),JSON.stringify(revised,null,2)+'\n')
}
