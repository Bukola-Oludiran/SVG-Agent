import {constructDrawing,type ConstructionPlan} from '../../../src/construction'
import {compileToSvg} from '../../../src/compile/resolve'
import {Resvg} from '@resvg/resvg-js'
import {writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {oruBody} from '../figure/poses'
import {figureItem,figurePose,type Figure} from '../../../src/construction/pose'
import {frame,camera,add,mix,type V} from '../../../src/construction/space'
export function oru(){
 const o=oruBody()
 return figureItem.parse({...o,physique:{template:'female'},garment:'unitard',shoes:{},face:{...o.face,hair:'coils',
    gaze:[0,0],smile:.17,mouth:.11}})
}
export function shot(actor:Figure,azimuth:number,elevation:number,weight=.561,margin=1.243):ConstructionPlan{
 const p=figurePose(actor),cam=camera({azimuth,elevation,projection:'orthographic',span:2})
 const model=frame(actor.at,actor.rotate,actor.scale)
 const j=p.joints
 const samples=Object.values(j).map(q=>model.point(q))
 for(const leg of [p.limbs.left,p.limbs.right]){
    samples.push(model.point(mix(leg.arm.joint,leg.arm.tip,1.84)))
 }
 const uv=samples.map(v=>cam.plot(v))
 function ext(i:number){
   const qs=uv.map(q=>q[i]!)
   const a=Math.min(...qs),b=Math.max(...qs)
   return {mid:(a+b)/2,span:b-a}
 }
 const x=ext(0),y=ext(1)
 const target:V=add(add([0,0,0],cam.right,x.mid),cam.up,y.mid)
 return {items:[actor],layers:['ink'],paper:'#ffffff',ink:'#191724',
    camera:{projection:'orthographic',span:margin*Math.max(x.span,y.span),azimuth,elevation,target},
    size:2400,spot:{pass:'contour',features:'portrait',line:'brush'},weight}
}
export function print(root:string,id:string,plan:ConstructionPlan,width=1100){
 mkdirSync(root,{recursive:true})
 const file=(suffix:string)=>join(root,id+'.'+suffix)
 const {document,report}=constructDrawing(plan)
 const {svg,warnings}=compileToSvg(document)
 if(/NaN|Infinity|undefined|<image|<filter/.test(svg))throw Error('Bad svg '+id)
 const warn=[...warnings,...report.warnings]
 writeFileSync(file('json'),JSON.stringify(plan,null,2)+'\n')
 writeFileSync(file('svg'),svg)
 writeFileSync(file('png'),new Resvg(svg,{fitTo:{mode:'width',value:width}}).render().asPng())
 console.log(id,svg.length,warn.length,warn.slice(0,1))
 return {svg,report}
}
