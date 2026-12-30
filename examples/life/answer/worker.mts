import {type FrameRecipe,drawStill} from './recipe.mts'
self.onmessage=(event:MessageEvent<{job:FrameRecipe,ticket:number}>)=>{
  const {ticket,job}=event.data
  try{
    const {recipe,triangles,svg,metrics}=drawStill(job)
    self.postMessage({ticket,triangles,recipe,svg,contact:metrics.contact})
  }catch(e){
    self.postMessage({ticket,error:e instanceof Error?e.message:String(e)})
  }
}
