import {still,poseFrom} from './recipe.mts'
import {expose,type Print} from './scene.mts'
import {inspectTransfer} from '../../../src/construction/handoff/inspect.ts'

type Draw={id:number,t:number,view:'hands'|'wide'|'aloft'|'back',pass:Print['pass'],quick:boolean,plain:boolean,share?:number}
self.onmessage=(e:MessageEvent<Draw>)=>{
  const r=e.data
  try{
    const angle=r.view==='back'?{azimuth:164,elevation:31}:r.view==='aloft'?{azimuth:2,elevation:64}:{}
    const job=still(r.t,{shot:r.view==='wide'?'wide':'hands',quality:r.quick?'standard':'detailed',plain:r.plain,pass:r.pass,...angle})
    if(r.share!==undefined)job.pose.cue.share=r.share
    const scene=poseFrom(job),report=inspectTransfer(scene)
    if(!report.ok)throw Error('Check the grip and reach at this exposure.')
    const q=expose(scene,job.print)
    const name='Key-'+r.t+'-'+r.view+'-'+r.pass
    self.postMessage({id:r.id,name,svg:q.svg,pose:JSON.stringify(job,null,2)+'\n',
      count:report.ama.contactCount+report.oru.contactCount,quality:job.print.quality})
  }catch(e){self.postMessage({id:r.id,error:e instanceof Error?e.message:String(e)})}
}
