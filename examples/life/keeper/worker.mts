import {type FrameRecipe,drawStill} from './recipe.mts'
self.onmessage=(event:MessageEvent<{job:FrameRecipe,ticket:number}>)=>{
  const {ticket,job}=event.data
  try{
    const {recipe,painted,triangles,svg,metrics}=drawStill(job)
    self.postMessage({ticket,painted,triangles,recipe,svg,contact:metrics.touch,target:metrics.target,pixels:metrics.pixels,keys:metrics.key.length})
  }catch(e){
    self.postMessage({ticket,error:e instanceof Error?e.message:String(e)})
  }
}
