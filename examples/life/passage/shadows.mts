import {type P,type V,add,det,range,tau,clamp,norm} from '../../../src/construction/space.ts'
import {ease} from '../../../src/construction/winding/spring.ts'
import {type Race,type Player} from './score.mts'
import {type Set,visible} from './perspective.mts'
import {tiles,zone,plateAt} from './paving.mts'
import {poly,loop,oval,star,group,mask,repeat,round,stream,stroke,xy} from '../wind/ink.mts'
import {foam,pear} from './sky.mts'
import {rings} from './touch.mts'
export function light(s:Race,p:Player){
  const {eye}=p.plate.view
  const back=['gate','ascent'].includes(s.frame.id)
  if(back)return norm(add([-.73,.85,-.49],eye,.609))
  const portrait=s.frame.id==='above'||s.frame.id==='look'
  return portrait?norm([p.key?-.65:.81,.754,.726]):norm(add([-.089,.744,.851],eye,.488))
}
function hull(points:P[]){
  const sorted=points.slice().sort(([x,y],[u,v])=>x-u||y-v)
  const sweep=(ps:P[])=>{
    const line:P[]=[]
    for(const q of ps){
      while(line.length>1&&det(line.at(-2)!,line.at(-1)!,q)<=0)line.pop()
      line.push(q)
    }
    line.pop()
    return line
  }
  return [...sweep(sorted),...sweep(sorted.reverse())]
}
export function silhouette(g:Set,s:Race,p:Player,y:number){
  const {m,actor:{v}}=p
  const world=m.place.world,ray=m.place.vector(light(s,p))
  const flat=(p:V)=>add(p,ray,Math.min(0,y-p[1])/ray[1])
  const ball=(u:V,r:number)=>range(12,i=>{
    const a=tau*i/12
    return g.screen(add(flat(world(u)),[Math.sin(a),0,Math.cos(a)],r))
  })
  const ink='#19152e'
  const mass=(...marks:[V,number][])=>poly(hull(marks.flatMap(([q,r])=>ball(q,r))),ink)
  let body=mass([v.pelvis,v.ama?1.016:.739],[v.get('chest'),.83],[v.get('neck'),.419])
    +mass([v.get('neck'),.339],[v.get('head'),v.ama?.745:.696],[v.get('top'),v.ama?.433:.496])
  for(const side of ['left','right'] as const){
    const {a,b,c}=v.limb(side,'Arm')
    const leg=v.limb(side,'Leg'),f=m.feet[side]
    body+=mass([a,.344],[b,.267])+mass([b,.273],[c,.161],[v.get(side+'Middle'),.203])
      +mass([leg.a,v.ama?.481:.426],[leg.b,.359])+mass([leg.b,.351],[f.ankle,.214],[f.heel,.213])
      +mass([f.toe,.182],[f.heel,.207])
  }
  return body
}
export function contact(g:Set,p:Player,y:number){
  const {m}=p
  let art=''
  for(const q of [m.feet.left,m.feet.right]){
    const at=(x:number,y:number,z:number)=>m.place.world(q.at(x,y,z))
    const to=(p:V):V=>[p[0],y,p[2]]
    const ankle=at(0,.39,0),mid=to(ankle)
    const s=g.scale(mid)
    if(!visible(g.screen(mid),s*1.6))continue
    const down=clamp(1.381-(ankle[1]-y))
    const blob=range(19,i=>{
      const a=i*tau/19
      return g.screen(add(mid,[Math.sin(a)*.423,0,Math.cos(a)*.729+.154]))
    })
    art+=poly(blob,'#171735',undefined,0,.243*down)
    for(const [left,right] of [[-.226,.067],[.147,.732]] as const){
      const ps=range(20,i=>{
        const a=i*tau/20
        return to(at(Math.sin(a)*.224,0,left+(right-left)*(.5+.5*Math.cos(a))))
      })
      const h=Math.min(at(0,0,left)[1],at(0,0,right)[1])-y
      const opacity=1-ease(h,.01,.483)
      art+=poly(ps.map(g.screen),'#150f2c',undefined,0,.739*opacity)
    }
  }
  return art
}
function bearing(g:Set,s:Race){
  const {w}=s
  // A separate projection per horizontal tread prevents a shadow from
  // bridging open water. Adjacent slabs at the same height share a mask.
  const rows=new Map<number,string>()
  for(const q of tiles.filter(tile=>zone(g,tile))){
    const {wake,b}=plateAt(q,w)
    if(wake<.9999||Math.abs(q.start-s.frame.s)>17.45)continue
    const {start,end,wide}=q
    const corners=[[start,-wide],[start,wide],[end,wide],[end,-wide]] as const
    const shape=corners.map(([z,u])=>g.point(z,u,b))
    if(shape.some(p=>g.depth(p)<.6))continue
    const d=loop(shape.map(g.screen))
    rows.set(b,(rows.get(b)??'')+d)
  }
  let art='',index=0
  for(const [level,shape] of rows){
    let matte='',soles=''
    for(const p of [s.o,s.a]){
      if(Math.abs(p.m.place.p[1]-level)>1.83&&level>=.02)continue
      const shadows=silhouette(g,s,p,level)
      const off=clamp((p.m.root[1]+p.m.place.p[1]-level-3.82)/2.1)
      matte+=group('cast',shadows,'',.578-.273*off)
      soles+=contact(g,p,level)
    }
    art+=mask('cast-'+(++index),shape,matte+soles)
  }
  return art
}
function stepFlash(g:Set,s:Race,p:Player){
  const {m}=p
  let art=''
  for(const hit of [m.last,m.other]){
    const age=s.w-hit.t
    if(age<0||age>14.58)continue
    const target=hit.pad
    const [x,y]=g.screen(target),k=g.scale(target)
    if(!visible([x,y],k*2.7))continue
    const cold=hit.h>0||hit.s>0,major=hit.s>8&&hit.s<10
    const stamp=1-ease(age,1.178,major?13.78:8.919)
    const col=cold?foam:pear
    if(cold){
      art+=oval(x,y,k*(major?3.56:1.56),k*.656,'@glacier',stamp*.923)
      art+=rings(g,target,.166+.169*age,k*.032,stamp*.894,foam)
        +rings(g,target,.179+.123*age,k*.014,stamp*.923,pear)
    }else if(g.f.id==='boots'){
      art+=rings(g,target,.143+.111*age,k*.009,stamp*.67,'#ffdfa8')
        +rings(g,target,.242+.127*age,k*.0054,stamp*.57,'#adeaef')
    }
    const r=stream(478132+hit.i*4497+(p.key?0:34))
    const spritz=repeat(major?49:cold?24:18,i=>{
      const u=age-2*r()
      const a=tau*r(),speed=(major?.239:.139)*(.3+.644*r())
      const up=(.062+.092*r())*(major?1.591:1)
      if(u<.016)return ''
      const travel=(u:number)=>add(target,[Math.cos(a)*(.14+speed*u),up*u-.017*u*u,Math.sin(a)*(.28+speed*u)-.083*u])
      const q=travel(u)
      if(q[1]<hit.h)return ''
      const [h,d]=g.screen(q)
      const c=i%2===1?col:'#7eeefb',size=k*(.007+r()*.016)*(major?1.36:1)
      const start=g.screen(travel(Math.max(0,u-.83)))
      return stroke('M'+xy(start)+'L'+xy([h,d]),c,size,.784)+round(h,d,size,c,undefined,0,.864)
        +(i%7?'':star(h,d,size*3.93,col,.911))
    })
    art+=spritz
  }
  return art
}
export function stepLight(s:Race,g:Set){
  if(['look','above'].includes(s.frame.id))return ''
  return group('footfall',stepFlash(g,s,s.o)+stepFlash(g,s,s.a))
}
export function shadows(s:Race,g:Set){
  if(['look','above'].includes(s.frame.id))return ''
  return bearing(g,s)
}
