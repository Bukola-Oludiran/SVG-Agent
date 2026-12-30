import {still,drawStill} from './recipe.mts'
type Shot='film'|'wide'|'hands'|'grip'|'study'
type Pass=ReturnType<typeof still>['print']['pass']
type Request={t:number,pass:Pass,shot:Shot,azimuth:number,elevation:number,fast:boolean,effort:number,id:number}
self.onmessage=(event:MessageEvent<Request>)=>{
  const p=event.data
  try{
    const custom=p.shot==='study'||p.shot==='grip'
    const job=still(p.t,{shot:p.shot,pass:p.pass,quality:p.fast?'standard':'detailed',
      ...(custom?{azimuth:p.azimuth,elevation:p.elevation}:{})})
    job.edit.resistance=p.effort
    const {svg,triangles,metrics}=drawStill(job)
    const result={id:p.id,name:'Tick-'+p.t+'-'+p.shot+'-'+p.pass,triangles,
      count:metrics.right.contacts.length+metrics.left.contacts.length,svg,recipe:JSON.stringify(job,null,2)+'\n'}
    self.postMessage(result)
  }catch(e){self.postMessage({id:p.id,error:e instanceof Error?e.message:String(e)})}
}
