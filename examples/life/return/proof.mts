import {slipped,historical,runAgain,retime} from './controls.mts'
import {guard} from './guards.mts'
import {audit} from './audit.mts'
import {takeSchema} from './score.mts'
const [mode,who='oru',delay='0',first='1',last='240',div='2']=process.argv.slice(2)
const edit=takeSchema.parse({carrier:who,delay:Number(delay)})
if(mode==='controls'){
 const result={slip:[slipped(),slipped({carrier:'ama'})],older:[640,641,642].map(t=>historical(t)),chase:runAgain()}
 console.log(JSON.stringify(result,null,2))
}else if(mode==='retime')console.log(JSON.stringify(retime(edit.carrier,process.argv[4]===undefined?6:edit.delay),null,2))
else if(mode==='guard'){
 let ok=true
 for(const r of guard(edit,Number(first),Number(last),Number(div))){
   console.log(JSON.stringify(r))
   if(r.unresolved.length){console.error(r.from,r.t,r.unresolved);ok=false}
 }
 if(!ok)process.exitCode=1
}else if(mode==='audit'){
 let ok=true
 for(const r of audit(edit,Number(first),Number(last),Number(div))){
   console.log(JSON.stringify(r))
   if(!r.ok)ok=false
 }
 if(!ok)process.exitCode=1
}else throw Error('Choose controls, retime, guard or audit')
