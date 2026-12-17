// After a standard Film shot build, restore the edit's cameras with plain Node.
import { readFileSync,writeFileSync } from 'node:fs'
const [base,chart,dest]=process.argv.slice(2)
const film=JSON.parse(readFileSync(base)),cuts=JSON.parse(readFileSync(chart))
if(film.shots.length!==1||cuts[0].frame!==0)throw Error('Start at zero with a single shot')
const {project,durationFrames}=film.shots[0]
film.shots=cuts.map(({id,frame,x,y,scale},i)=>{
  const end=cuts[i+1]?.frame??durationFrames
  if(!Number.isInteger(frame)||end<=frame||end>durationFrames)throw Error('Invalid camera chart')
  return {id,project,durationFrames:end-frame,motionStartFrame:frame,camera:[{frame:0,x,y,scale}],visibility:[],notes:''}
})
writeFileSync(dest,JSON.stringify(film,null,2)+'\n',{flag:'wx'})
