/** Reproject earlier set positions through today's camera. A planted
 * heel stays put while the camera moves. At portrait distance follow
 * the hands. At the waterline follow the tip of the beak. */
import {type V,type P} from '../../../src/construction/space.ts'
import {act} from './score.mts'
import {frames,lift,type Take} from './timeline.mts'
export type PathMark={id:0|1|2,solid?:boolean,points:number[]}
export type Trail={marks:PathMark[],focus:'hands'|'soles'|'beak'}
export function paths(edit:Take={},start=1,end=frames){
  const previous:V[][]=[],traces:Trail[]=[]
  let shot=''
  for(let t=start;t<=end;t++){
    const s=act(t,{edit}),{id,camera}=s.frame
    if(shot!==id||t===243){previous.length=0;shot=id}
    const marks:PathMark[]=[]
    let k=0
    const trace=(id:PathMark['id'],p:V,project:(p:V)=>P,solid=false)=>{
      const queue=previous[k++]??=[]
      queue.push(p)
      if(queue.length>14)queue.shift()
      const path=queue.map(project)
      if(path.every(([x,y])=>x<-40||x>1960||y<-40||y>1120))return
      const points=path.flat().map(Math.round)
      marks.push({id,solid,points})
    }
    const hands=id==='look'||id==='above'||id==='glove'
    const beak=id==='skim'&&t<=242
    if(s.kind==='glove'){
      trace(0,s.s.o.right.report.wrist,s.s.frame.screen)
      trace(1,s.s.a.grip.center,s.s.frame.screen)
      trace(2,s.s.q.brooch,s.project)
      for(const p of s.s.q.toes)if(t<=lift)trace(2,p,s.project,true)
    }else{
      if(!beak){
        for(const p of [s.o,s.a]){
          const who=p.key?1:0
          const {place,feet}=p.m
          const onScreen=(q:V)=>p.plate.project(place.local(q))
          if(hands)trace(who,place.world(p.key?p.actor.grip.center:p.actor.right.report.wrist),onScreen)
          else for(const boot of [feet.left,feet.right]){
            trace(who,place.world(boot.ankle),onScreen)
            if(boot.contact){
              const [x,y]=camera.screen(place.world(boot.contact))
              if(x>0&&x<1920&&y>0&&y<1080)marks.push({id:who,solid:true,points:[Math.round(x),Math.round(y)]})
            }
          }
        }
      }
      const {point,plate,q}=s.bird
      trace(2,point.world(id==='skim'?q.beak:q.brooch),p=>plate.flat(point.local(p)),t===221)
    }
    traces.push({marks,focus:hands?'hands':beak?'beak':'soles'})
  }
  return traces
}
