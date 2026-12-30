/** The high resolution geometry pass runs off the UI thread. */
import {stage,type LifeInput} from '../../../src/construction/life/model.ts'
import {lifePortrait} from '../../../src/construction/life/portrait.ts'
import {portraitGuide} from '../../../src/construction/life/portrait-guide.ts'
import {drawStage} from '../../../src/construction/life/drawing.ts'

self.onmessage=({data}:{data:{key:string,source:LifeInput}})=>{
  try{
    const v=stage({...data.source,pass:'ink',stroke:Math.max(.48,(data.source.stroke??1)*.67)})
    const q=lifePortrait(v)
    if(q.report.counts.clipped||q.warnings.length)throw Error('The detailed head exceeds the portrait frame.')
    self.postMessage({key:data.key,art:drawStage(v,q),guide:portraitGuide(v,q)})
  }catch(e){
    self.postMessage({key:data.key,error:e instanceof Error?e.message:String(e)})
  }
}
