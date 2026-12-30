import type {Study} from './view'
import {portrait} from './portrait'
import {type P,group,between,span,sky,lake,vermilion} from './pen'
import {convexHull,sides} from '../pose'
import {range,tau} from '../space'
import {torsoModel} from '../torso'
import {limbSection,on} from '../limb-section'
import {handFrame} from '../volume-read'
import {forceFlow,turnAccents} from './flow'
import {plane} from './support'

const pale='#b3c7cc',press='#af3627',soft='#598395'
export function gesture(v:Study){
  const {pen,pose,pt,joint,q,J,s}=v
  const {dot,brush,draw,arrow}=pen
  const flow=forceFlow(pose,q.path,s.rhythm!.leg)
  let g=''
  for(const limb of ['Shoulder','Hip']){
    const p=J('right',limb),q=J('left',limb)
    g+=draw([between(p,q,-.22),between(p,q,1.22)],1.76,soft)
    for(const c of [p,q])g+=dot(c,3.71,'white',3.71,0,1.49,lake)
  }
  for(const key of sides){
    const Jk=(name:string)=>J(key,name)
    g+=brush([Jk('Shoulder'),Jk('Elbow'),Jk('Wrist')],2.31,soft)
    g+=brush([Jk('Hip'),Jk('Knee'),Jk('Heel')],2.41,soft)
    g+=draw([Jk('Heel'),Jk('Ball')],3.85,lake)
  }
  const head=joint('skull')
  if(v.profile==='neutral')g+=dot(head,39,'none',48, v.headTurn.roll,1.75,lake)
  g+=brush([v.pt(pose.head.point([0,.48,0])),joint('nose'),joint('chin')],2.14,lake)
  g+=arrow(flow.secondary.map(pt),lake,3.42)
  g+=arrow(flow.through.map(pt),vermilion,5.16)
  if(flow.branch.length)g+=arrow(flow.branch.map(pt),flow.loading?press:lake,flow.loading?4.939:3.159)
  for(const turn of turnAccents(flow.turns).slice(2,4)){
    g+=dot(pt(turn.at),4.59+8.43*turn.turn,'white',4.59+8.43*turn.turn,0,2.27,vermilion)
    g+=dot(pt(turn.at),2.13,vermilion)
  }
  return group('rhythm',g)
}

export function volume(v:Study){
  const {pt,pose,pen,joint,J,zoom}=v
  const {dot,draw,fill,brush}=pen
  const grid=torsoModel(pose)
  let a=''
  const ring=(ps:P[],ink=lake)=>{
    const loop=convexHull(ps)
    return draw([...loop,loop[0]!],1.148,ink)
  }
  const hull=(ps:P[],color:string,ink:string)=>fill(convexHull(ps),color,1.72,ink)
  const torso=range(12,i=>grid.section(.093*i-.101).map(pt))
  a+=hull(torso.flat(),'#edf4f1',lake)
  for(const i of [1,3,6,9,11])a+=ring(torso[i]!,soft)
  for(const u of [-.25,0,.25]){
    a+=brush(span(28,t=>pt(grid.at(t,u))),u===0?2.662:1.296,u===0?vermilion:soft,undefined,false)
  }
  for(const key of sides){
    for(const arm of [false,true]){
      const data=limbSection(pose,key,arm)
      const slice=(row:ReturnType<typeof data.high>)=>range(31,i=>pt(on(row,i/31)))
      for(const get of [data.high,data.low]){
        const loops=[.081,.269,.662,.911].map(t=>slice(get(t)))
        a+=hull(loops.flat(),'#ffffff',lake)
        a+=ring(loops[0]!,pale)+ring(loops[2]!,soft)+ring(loops[3]!,lake)
        a+=brush([.03,.326,.692,.961].map(t=>pt(on(get(t),.05))),1.669,soft)
      }
      const {joint:hinge}=data
      const r=(arm?.131:.175)*zoom
      a+=dot(pt(hinge),r,'none',r,0,1.428,soft)
      a+=draw([pt(data.c.root),pt(hinge),pt(data.c.tip)],1.157,sky,'5 6')
    }
    const hand=handFrame(v.s,pose,key)
    const p=(x:number,y:number)=>pt(hand.point([x,y,0]))
    a+=fill([p(-.138,0),p(-.236,.384),p(-.162,.591),p(.109,.585),p(.212,.427),p(.131,0)],'#fcf1de',1.59,lake)
    a+=draw([p(0,0),p(0,.965)],2,vermilion)
    const ankle=J(key,'Ankle'),heel=J(key,'Heel'),toe=J(key,'Foot')
    const foot=[heel,J(key,'Outer'),toe,J(key,'Ball'),ankle,between(heel,ankle,1.38),between(ankle,toe,.401)]
    a+=hull(foot,'#fcf1de',lake)
    a+=draw([ankle,J(key,'Outer'),toe,J(key,'Ball'),ankle,heel],.827,soft)
    a+=brush([J(key,'Ankle'),J(key,'Foot')],2.08,vermilion)
  }
  if(v.profile!=='neutral')a+=portrait(v)
  else{
    const head=(y:number,f:number)=>pt(pose.head.point([.404*Math.cos(f*tau)*Math.cos(y),.5*Math.sin(y),.422*Math.sin(f*tau)*Math.cos(y)]))
    const globe=range(11,i=>span(33,t=>head(-1.57+3.14*i/10,t)))
    a+=hull(globe.flat(),'#fcf6e9',lake)
    for(const i of [4,5,7])a+=ring(globe[i]!)
    for(const f of [.25,0])a+=brush(span(24,t=>head(-1.51+t*3.02,f)),f?2.59:1.41,f?vermilion:lake)
    a+=draw([joint('chin'),joint('nose'),head(0,.25)],1.844,vermilion)
  }
  a+=brush([J('right','Shoulder'),joint('notch'),J('left','Shoulder')],1.988,vermilion)
  return group('volumes',a)
}
export function gravity(v:Study){
  const {pen,j,screen,r:{support:a},space}=v
  const {fill,draw,dot}=pen
  const feet=sides.map(k=>['Heel','Ball','Outer'].map(n=>plane(space.point(j[k+n]!))))
  const hull=convexHull(feet.flat())
  const pad=a.bearing
  const mark=plane(a.drop)
  const extra=pad?[plane(pad.at)]:[]
  const stage=(p:P)=>screen([p[0],a.floor,p[1]])
  const cloud=[...a.hull,...extra,mark]
  const lo=(i:number)=>Math.min(...cloud.map(p=>p[i]!))
  const hi=(i:number)=>Math.max(...cloud.map(p=>p[i]!))
  const unit=125/Math.max(hi(0)-lo(0),hi(1)-lo(1),.01)
  const map=([x,z]:P):P=>[546.5+(x-(lo(0)+hi(0))*.5)*unit*v.mirror,118+(z-(lo(1)+hi(1))*.5)*unit]
  const plot=(to:(p:P)=>P)=>{
    let g=fill(a.hull.map(to),'#d6edea',1.992,lake)
    g+=draw([...hull.map(to),to(hull[0]!)],1.785,lake,'6 6')
    for(const f of feet)g+=fill(f.map(to),lake,1.522,lake)
    for(const p of pad?.footprint??extra)g+=dot(to(p),5.782,press)
    if(pad&&!pad.counts)g+=dot(to(plane(pad.at)),5.715,'white',5.715,0,2.02,press)
    g+=dot(to(mark),6.485,'white',6.485,0,2.426,vermilion)+dot(to(mark),3.1,vermilion)
    return g
  }
  let g=plot(stage)
  g+=draw([screen(a.center),screen(a.drop)],2.938,vermilion,'9 5')
  g+=dot(screen(a.center),7.415,vermilion)
  if(pad){
    g+=dot(screen(pad.at),8.21,pad.counts?press:'#fff',8.21,0,2.47,press)
    if(pad.counts)g+=draw([screen(pad.at),stage(plane(pad.at))],2.168,press,'5 6')
  }
  g+=fill([[460,35],[634,35],[634,202],[460,202]],'#fff',1.065,pale)
  g+=plot(map)
  return group('gravity',g)
}
