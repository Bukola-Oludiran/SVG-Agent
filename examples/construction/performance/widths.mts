/** Read physical distances between opposite rails of the actual
 * variable-width SVG paths after clipping. Retain uniform paths as
 * strokes. Weight samples by centreline length, not mesh density. */
import {prepareDrawing,type ConstructionPlan} from '../../../src/construction'
import {type P,distance2,lerp,lerp2} from '../../../src/construction/space'
import {penRole,lineUnit,type WeightRule} from '../../../src/construction/line-weight'
import {type Shape} from '../../../src/ir/types'
import {renderBoard} from '../../../src/construction/render'
import {InkPass} from '../../../src/construction/spotting'
import {palette} from '../../../src/construction/media'
import {type Mark} from '../../../src/construction/board'
import type {Touch} from '../../../src/construction/touch'
import {avg,fix} from './bench.mts'
function measure(){
 const list:{w:number,d:number}[]=[]
 function segment(a:P,b:P,v:number,w:number){
    const d=distance2(a,b)
    if(d<=1e-8)return
    const n=Math.max(1,Math.ceil(d/.0031))
    for(let i=0;i<n;i++)list.push({w:lerp(v,w,(i+.5)/n),d:d/n})
 }
 function record(shape:Shape|undefined,outside=false){
    if(!shape||shape.kind!=='path')return
    const sub:P[][]=[]
    for(const c of shape.commands){
       if(c.op==='M')sub.push([[c.to.x,c.to.y]])
       if(c.op==='L')sub.at(-1)!.push([c.to.x,c.to.y])
    }
    if(!shape.brushOutline){
       const w=shape.paint?.strokeWidth
       if(!w)return
       for(const run of sub)for(let i=1;i<run.length;i++)segment(run[i-1]!,run[i]!,w,w)
       return
    }
    for(let j=0;j<sub.length;j++){
       const strip=sub[j]!
       const a=outside?strip:strip.slice(0,strip.length/2)
       const b=outside?sub[++j]!.slice().reverse():strip.slice(strip.length/2).reverse()
       if(a.length!==b.length)throw Error('Unpaired pressure rails')
       const at=(i:number)=>lerp2(a[i]!,b[i]!,.5)
       const width=(i:number)=>distance2(a[i]!,b[i]!)
       for(let i=1;i<a.length;i++)segment(at(i-1),at(i),width(i-1),width(i))
       if(outside)segment(at(0),at(a.length-1),width(0),width(a.length-1))
    }
 }
 const result=()=>{
    if(!list.length)throw Error('An empty pen sample')
    list.sort((a,b)=>a.w-b.w)
    const d=list.reduce((x,q)=>x+q.d,0)
    return [.1,.25,.5,.75,.9].map(p=>{
       let h=0
       for(const v of list)if((h+=v.d)>=p*d)return v.w
       return list.at(-1)!.w
    })
 }
 return {record,result}
}
export function widthsFor(plan:ConstructionPlan){
    const {board}=prepareDrawing(plan),o=board.options
    const capture:{m:Mark,runs:P[][]}[]=[]
    let hulls:P[][]=[]
    renderBoard(board,'',{lines:(m,runs)=>{if(penRole(m)!=='keep')capture.push({m,runs})},outside:q=>hulls=q})
    const cache=new Map<string,number[]>()
    const widths=(rule:WeightRule,role:keyof WeightRule,touch?:Touch)=>{
      const k=role+'-'+rule[role]+(!touch||role==='outside'?'':role==='overlap'?touch.edge:[touch.fine,touch.angle,touch.loop].join('/'))
      if(!cache.has(k)){
        const sample=measure()
        const pen=new InkPass({...o.spot!,weights:rule,touch},o,palette(o),board.cam)
        if(role==='outside')sample.record(pen.rim('silhouette',hulls),true)
        else for(const {m,runs} of capture)if(penRole(m)===role)sample.record(pen.stroke('mark',m,runs))
        cache.set(k,sample.result())
      }
      return cache.get(k)!
    }
    return {widths,weight:o.weight}
}
export function compareWidths(target:{outer:number[],overlap:number[],fine:number[]},a:number[],b:number[],c:number[],weight:number){
       const score=(v:number[],ref:number[])=>avg(v.map((u,j)=>Math.abs(u/a[2]!-ref[j]!)))
       const errs=[score(a,target.outer),score(b,target.overlap),score(c,target.fine)]
       const error=avg(errs)
       return {soft:fix(Math.exp(-3*error)),hard:Number(error<.16&&Math.max(...errs)<.25),
          error:fix(error),outline:fix(errs[0]!),overlap:fix(errs[1]!),fine:fix(errs[2]!),
          typical:fix(a[2]!/(lineUnit*weight)),edgeRatio:fix(b[2]!/a[2]!),foldRatio:fix(c[2]!/a[2]!)}
}
