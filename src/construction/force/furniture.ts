/** Draw the very same planes used to solve the hand or the seat. */
import type {Study} from './view'
import {type P,group,shift} from './pen'
import {frame} from '../space'

export function furniture(v:Study,topOnly=false){
  const {objects,screen,pen,c,pass}=v
  const {draw,brush,fill,dot}=pen
  const ink=c.woodInk,simple=c.mask||c.guide||pass==='volume'
  if(!objects.length)return ''
  const strut=(index:number)=>{
    const prop=objects[index]!
    const {point}=frame(prop.at,prop.rotate,prop.scale)
    const [w,h,d]=prop.size
    const p=(x:number,y:number,z:number):P=>screen(point([x*w*v.mirror,y*h,z*d]))
    const left=(a:number,b:number)=>[p(-.5,a,-.5),p(-.5,a,.5),p(-.5,b,.5),p(-.5,b,-.5)]
    const front=(a:number,b:number)=>[p(-.5,a,.5),p(.5,a,.5),p(.5,b,.5),p(-.5,b,.5)]
    const plane=[p(-.5,.5,-.5),p(-.5,.5,.5),p(.5,.5,.5),p(.5,.5,-.5)]
    let out=fill(left(-.5,.5),c.wood,1.13,ink)+fill(front(-.5,.5),c.bench,1.16,ink)
    if(index===0)out+=fill(plane,c.bench,1.45,ink)
    if(!simple){
      if(index===0){
        for(const t of [-.274,-.117,.157])out+=brush([p(-.453,.5,t),p(.32,.5,t+.008)],.69,ink)
        out+=brush([p(-.5,-.211,-.5),p(-.5,-.211,.5),p(.484,-.211,.5)],.782,ink,[.21,1,.42],false)
        for(let i=0;i<5;i++)out+=dot(p((i-2)*.225,.011,.5),1.51,ink)
      }else{
        out+=draw(left(.412,.412).slice(0,2),1.14,ink)
        out+=draw([p(-.5,-.462,-.5),p(-.5,-.462,.5),p(.5,-.462,.5)],1.16,ink)
        for(const k of [-1,1]){
          const a=p(-.5,.348,.292*k)
          out+=dot(a,3.29,c.bench,3.29,0,.83,ink)+draw([shift(a,-1.53,1.081),shift(a,1.53,-1.081)],.832,ink)
        }
        out+=brush([p(-.5,.28,-.297),p(-.5,-.178,-.335),p(-.5,-.42,-.321)],.679,ink)
      }
    }
    return out
  }
  const near=v.mirror===1?1:2
  const far=3-near
  return group('furniture',(!topOnly?strut(far)+strut(near):'')+strut(0))
}
