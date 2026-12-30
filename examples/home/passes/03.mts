import {type Action,type Charts,stage,pencil,sampleFace,shot} from '../block.mts'
import {type Blocking,listen,separation} from '../../../src/motion/acting/staging.ts'
import {path,ramp} from '../../../src/motion/acting/score.ts'
export const name='Staging'
export function apply(rows:Action[],rule:Blocking,c:Charts){
 const layout=stage(pencil(39,c),c)
 const [left,right]=separation(shot.width,[layout.eye[0],layout.pipEye[0]],rule)
 for(const d of rows){
    const f=d.time
    if(f>35&&f<55){
       const t=listen(f,35,46,55,rule)
       const original=sampleFace(f,c)
       const answer=sampleFace(t,c)
       // Preserve an independent glance and the preparation of her wrist.
       answer.gazeY+=d.e.gazeY-original.gazeY
       d.e=answer
       const baseline=path(f,c.shoulder,c.speed,c.headBow)
       const pos=path(t,c.shoulder,c.speed,c.headBow)
       d.shoulder[0]+=pos[0]-baseline[0]
       d.shoulder[1]+=pos[1]-baseline[1]
    }
    // Keep a clear wedge of sky between her forehead and the bill.
    const u=(.69+.31*ramp(f,19,34))*(1-ramp(f,53,72))
    d.shoulder[0]+=left*u
    d.glove[0]+=right*ramp(f,6,31)*(1-ramp(f,54,68))
    d.focus=ramp(f,27,35)*(1-ramp(f,46,52))
 }
}
