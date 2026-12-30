/** Construction plate. Show the whole finger chain, including the parts
 * hidden behind the prop. This guide never changes the beauty pass. */
import {type V,type P,add,range,tau} from '../space'
import {curve,pair,group} from '../life/ink'
import {bow} from './grip'
import {keyTip} from './key'
import type {Exchange} from './draw'

export function gripGuide(q:Exchange,point:(p:V)=>P){
  const dot=(p:V,r:number,colour:string,edge='#fff8e9')=>{
    const [x,y]=point(p)
    return `<circle cx="${x.toFixed(3)}" cy="${y.toFixed(3)}" r="${r}" fill="${colour}" stroke="${edge}" stroke-width=".215"/>`
  }
  const line=(points:V[],colour:string,w:number,dash=false,loop=false)=>{
    const projected=points.map(point)
    const d=loop?curve(projected,true):'M'+projected.map(pair).join('L')
    return `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}"${dash?' stroke-dasharray="1.2 1.05"':''}/>`
  }
  const {at,mass}=q.model
  const axis='#985f14',round=(t:number,r:number)=>range(58,i=>at([bow.center+Math.cos(tau*i/58)*r,Math.sin(tau*i/58)*r,t]))
  let ink=line([at([-.636,0,0]),at([keyTip+.03,0,0])],axis,.338,true)
  for(const h of [-bow.thickness,bow.thickness])ink+=line(round(h,bow.radius),axis,.41,false,true)
  for(const a of [q.oru,q.ama]){
    const colour=a.v.ama?'#006b78':'#af3828'
    const {wrist,joints,frame,contacts}=a.seat
    ink+=line([a.chain.b,wrist,add(wrist,frame.y,.451)],colour,.438,true)
    ink+=line([add(wrist,frame.x,-.119),add(wrist,frame.x,.119)],colour,.63)
    for(const bone of joints){
      ink+=line([wrist,...bone.points],colour,.453)
      for(const p of bone.points)ink+=dot(p,.862,colour)
    }
    ink+=dot(wrist,1.22,colour)
    for(const c of contacts){
      const p=at(c.point)
      ink+=line([p,at(add(c.point,c.normal,.085))],colour,.54)+dot(p,.993+c.load*.632,colour)
    }
  }
  ink+=line([mass,add(mass,[0,-.136,0])],axis,.492)+dot(mass,1.51,axis)+dot(mass,.52,'#fff9dc')
  return group('transfer-construction',ink)
}
