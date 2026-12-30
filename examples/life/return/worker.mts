/** The browser runs the same pose, collision and drawing code as the CLI. */
import {drawStill} from './recipe.mts'
self.onmessage=(event:MessageEvent<{id:number,input:unknown}>)=>{
  const {id,input}=event.data
  try{
    const {job,cast,metrics,svg}=drawStill(input)
    const {report,load,screens}=metrics
    const supported=report.contacts.filter(c=>c.weight>0)
    const soles=report.detail!.people.flatMap(p=>p.ground!.support)
    self.postMessage({id,job,svg,metrics,cast,pass:report.ok,summary:{
      pads:supported.length,feet:soles.length,touch:!!report.touch,
      load:load.share,stage:load.state,carrier:load.incoming.actor,
      slip:Math.max(0,...supported.map(q=>q.slip)),error:Math.max(0,...screens.map(q=>q.pixels))
    }})
  }catch(error){
    self.postMessage({id,error:error instanceof Error?error.message:String(error)})
  }
}
