/** A separate diagnostic. Compare only external silhouettes against
 * neutral 3D prototypes at similar but deliberately different angles. */
import {writeFileSync} from 'node:fs'
import {scene} from './solid.mts'
import {headShapes,studyHead} from '../../../src/construction/cast'
import {faceBeat} from '../../../src/construction/acting'
import {camera} from '../../../src/construction/space'
import {md} from './bench.mts'
const width=216
const views=[[-19,4],[33,-7],[-47,11],[66,1]] as const
const stages=['question','smile','alarm','worry'] as const
function signature(model:ReturnType<typeof scene>,azimuth:number,elevation:number){
 const p=camera({projection:'orthographic',span:1.48,azimuth,elevation})
 const {owner,clipped}=model.render(p,width)
 if(clipped)throw Error('Check framing')
 const edges:number[][]=[]
 for(let y=0;y<width;y++){
    const row=owner.slice(y*width,(1+y)*width)
    const a=row.findIndex(v=>v>=0),b=row.lastIndexOf(0)
    if(a>=0)edges.push([a,b])
 }
 const n=edges.length
 if(n<60)throw Error('Empty signature')
 // Head height is the only scale. Keep asymmetry of both edges.
 return Array.from({length:60},(_,i)=>edges[Math.floor(n*(.038+.937*i/59))]!.map(q=>(q-width/2)/n)).flat()
}
function bust(i:number,expr?:typeof stages[number]){
 const face=studyHead({planes:{earAdvance:.08,chinSeat:.012},expressive:.762,
     ...faceBeat({emotion:expr??'smile',strength:expr===undefined?0:1})},headShapes[i]!)
 return scene({items:[{type:'head',id:'actor',bust:false,...face}]},()=>0)
}
const reference=headShapes.map((_,i)=>{
 const base=bust(i)
 return views.map(([a,b])=>signature(base,a,b))
})
const rows=[]
for(const [j,emotion] of stages.entries())for(const [i,shape] of headShapes.entries()){
 const head=bust(i,emotion)
 for(const [v,[a,b]] of views.entries()){
   const d=(j+v)%2?-1:1
   const s=signature(head,a+3*d,b+2*d)
   const error=reference.map(cameraSet=>cameraSet[v]!.reduce((n,x,k)=>n+Math.abs(x-s[k]!),0)/s.length)
   const best=headShapes[error.indexOf(Math.min(...error))]!
   rows.push({shape,emotion,turn:a+3*d,tilt:b+2*d,best,error,correct:best===shape,hash:md(s)})
 }
}
const correct=rows.filter(r=>r.correct).length
const result={description:'Nearest silhouette by mean left and right edge distance. Each test differs by 3 degrees of yaw, 2 of pitch and a change of expression. No internal marks, names, hair or color enter matching. This is a geometry check, not human recognition.',correct,total:rows.length,rows}
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(result,null,2)+'\n',{flag:'wx'})
console.log(correct,rows.length)
for(const shape of headShapes)console.log(shape,rows.filter(r=>r.shape===shape&&!r.correct).map(r=>r.emotion+' @ '+r.turn+' to '+r.best).join(', '))

