import {constructDrawing,finishDrawing,strongCast} from '../../../../src/construction'
import {priorTone} from '../../../../src/construction/shadow-rule'
import {priorWeight} from '../../../../src/construction/line-weight'
import {compileToSvg} from '../../../../src/compile/resolve'
import type {Reply,Work} from './common'

function draw({plan,options}:Work):Reply{
  try{
    const {mode,key,weight,brush,amount,floor,full,deep}=options
    const page=finishDrawing(plan,{mode:mode==='single'?'form':mode,key,weight,amount,
      recipe:mode==='single'?priorTone:deep&&(mode==='cast'||mode==='both')?strongCast:undefined,handLines:full?'full':'scale',
      weights:brush==='previous'?priorWeight:undefined,touch:brush==='previous'||brush==='first'?'off':brush,
      floor:floor&&(mode==='cast'||mode==='both')?'auto':undefined})
    const {document,report}=constructDrawing(page)
    const {svg,warnings}=compileToSvg(document)
    if(!report.counts.paths||/NaN|Infinity|<image|<filter|<script|foreignObject/i.test(svg))
       throw Error('No drawing could be made at these settings.')
    return {plan:page,svg,warnings:[...warnings,...report.warnings]}
  }catch(e){return {error:e instanceof Error?e.message:'Could not draw this view.'}}
}
self.addEventListener('message',(e:MessageEvent<Work>)=>self.postMessage(draw(e.data)))
