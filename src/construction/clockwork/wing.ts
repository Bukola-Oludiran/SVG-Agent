/** Sweep the primaries about the same two shafts as the brass wheels.
 * Each blade is a closed cambered section with an enamel stripe. */
import {type V,rad,range,tau,cross,add,mul,clamp,turn,sub,dot} from '../space'
import {type FinishMap,type Point,type Face,type Form,along,lathe,place,skin} from './form'
import type {Build,BirdModel} from './bird'

const gilt='#ffcb5f',light='#fffab5',navy='#091430',dark='#180f31',ice='#b1ffff'
type Feather={root:Form,length:number,width:number,curve:number}

export function flight(m:Build){
  const tail=range(m.kind==='pip'?4:3,i=>rudder(m,i))
  return [socket(m),...tail,...wing(m,1),...wing(m,-1)]
}

const bearing=(blue:boolean)=>blue?{x:10,z:28,r:19.1}:{x:6,z:32,r:17.4}

/** The enamel emerges at the lip of the axle. Its first section can
 * slide outward as it pitches but cannot pass through the end cap. */
function mounted(m:Build,side:number,p:V){
  const {x,z,r}=bearing(m.kind==='pip')
  const rel=sub(p,m.body.origin)
  const height=side*dot(rel,m.body.z)-z
  const shell=clamp((height+7)/8)
  const xMin=x+r*shell+.9
  return add(p,m.body.x,Math.max(0,xMin-dot(rel,m.body.x)))
}

function wing(m:Build,side:number){
  const pip=m.kind==='pip',count=pip?8:6
  const label=side>0?'port':'starboard'
  const id={name:'wing-'+label,tag:'primary',base:pip?'@quill':'@vane12',weight:.834}
  const blades=range(count,i=>{
    const part={...id,pattern:inlay(i,pip)}
    const vane=primary(m,side,i/(count-1))
    return skin(p=>m.plot(mounted(m,side,p)),part,feather(vane))
  })
  const [x,y]=m.plot(hubCentre(m,side))
  const cap={name:'hub-'+label,base:'@brass',pattern:brass(m),probe:[100*x,-100*y] as [number,number]}
  const gear=skin(m.plot,cap,hub(m,side))
  return [...blades,gear]
}

/** One swivel behind the breast collects the tail feathers. Its axis
 * pitches down at rest, then straightens as the feet retract in flight. */
function swivel(m:Build){
  const body=m.body
  const bend=(-34+5*Math.sin(m.q.phase-.334)+17*(m.q.tuck??m.q.fold))*rad
  const z=add(mul(body.x,Math.cos(bend)),body.y,Math.sin(bend))
  const origin=along(body,[m.kind==='pip'?30:33,-8,0])
  return {origin,x:body.z,y:cross(z,body.z),z}
}

function socket(m:Build){
  const shell=lathe(swivel(m),[[0,-9],[12,-7],[13,1],[12,5],[12,8],[10,10],[0,10]],1)
  const pattern:FinishMap=(_,t)=>t<3.21?navy:t<3.69?light:t<4.3?gilt:t>5?dark:''
  return skin(m.plot,{name:'tail-base',base:'@brass',pattern,weight:.81},shell)
}

function rudder(m:Build,i:number){
  const pip=m.kind==='pip',joint=swivel(m)
  const d=i-(pip?1.5:1),span=d*(pip?10:13)
  const a=turn(joint.z,joint.y,span)
  const x=turn(a,joint.x,-(5.8*d+Math.sin(m.q.phase+i)*2))
  const y=turn(turn(joint.x,joint.y,span),x,40-4*d)
  const root={origin:along(joint,[d*3.24,0,4]),x,y,z:cross(x,y)}
  const blade={root,length:(pip?53:40)-5*Math.abs(d),width:8.15,curve:4.8}
  const id={name:'tail',base:pip?'@king':'@collar',pattern:inlay(i,pip),weight:.91}
  return skin(m.plot,id,feather(blade))
}

export function tips(m:BirdModel){
  const count=m.kind==='pip'?8:6
  return range(count,i=>feather(primary(m,1,i/(count-1))).surface(0,1).at)
}

function primary(m:BirdModel,side:number,u:number):Feather{
  const {fan,fold,phase}=m.q,open=clamp(fan)*(1-fold)
  const blue=m.kind==='pip'
  const wave=Math.sin(phase-u*.74-(side>0?0:.104))
  const lift=(69-open*(70-48*wave)+(u-.41)*21)*rad
  const sweep=(.2+22*u+open*(17+32*u)+fold*5)*rad
  const across=add(mul(m.body.y,Math.sin(lift)),m.body.z,side*Math.cos(lift))
  const x=add(mul(m.body.x,Math.cos(sweep)),across,Math.sin(sweep))
  const edge=add(mul(across,Math.cos(sweep)),m.body.x,-Math.sin(sweep))
  const y=turn(edge,x,-side*(14+20*u))
  const pin=bearing(blue)
  const origin=along(m.body,[pin.x+pin.r*.51,-5+12*u,side*(pin.z-6+u*2)])
  const root={origin,x,y,z:cross(x,y)}
  const span=blue?64+open*41:48+open*29
  const length=(span+(blue?15:13)*u)*(1-fold*.24)-5.5
  return {root,length,width:(blue?9.83:8.73)+2.24*open,curve:8.65+open*7.53}
}

function feather(f:Feather):Face{
  const surface=(s:number,t:number):Point=>{
    const y=Math.sin(tau*s),z=Math.cos(tau*s)
    const w=t===1||!t?0:Math.sin(t*Math.PI)**.675*(1.26-.668*t)
    const lift=f.curve*(t**3-.263*t)
    const at=along(f.root,[f.length*t,lift+y*f.width*w,1.84*w*z+1.43*w*(1-y*y)])
    return {at,uv:[t,y]}
  }
  return {columns:16,rows:29,surface}
}

function inlay(i:number,blue:boolean):FinishMap{
  return (u,v,h)=>{
    const k=((u-.652)*12)**2+((v+.162)*2.43)**2
    if(k<.122)return light
    if(k<.51)return i%2?gilt:'#2bc7d0'
    if(k<.85)return navy
    if(k<1)return gilt
    if(v>.63&&u>.29&&u<.713)return blue?ice:light
    if(v>.11)return h<.08?(blue?'#0a456d':'#8c2c4b'):''
    if(v>.012)return i%3?light:ice
    if(v>-.56&&u>.217&&u<.92)return blue?'#155881':'#93204c'
    if(v<-.727)return navy
    return ''
  }
}

export function hubCentre(m:BirdModel,side:number){
  const {x,z}=bearing(m.kind==='pip')
  return along(m.body,[x,1,side*(z+8.526)])
}

function hub(m:Build,side:number){
  const {x,z,r}=bearing(m.kind==='pip')
  const mount=place(m.body,[x,1,0])
  return lathe(mount,[[0,z-15],[r*.875,z-15],[r,z-8],[r,z+3],[r*.948,z+5.19],
    [r*.904,z+5.19],[r*.86,z+4.18],[r*.821,z+4.18],[r*.8,z+5.39],[r*.425,z+5.39],
    [r*.409,z+6],[r*.328,z+6.8],[r*.18,z+8],[0,z+8.526]],side)
}

function brass(m:Build):FinishMap{
  const turn=(m.kind==='pip'?1:-1)*rad*m.q.t*1.82
  return (u,v,h)=>{
    if(v<3||v>5.5&&v<7.87)return navy
    if(v<3.98)return h>.55?light:'#ca5934'
    if(v<5.5)return v<4.66?light:gilt
    if(v<9)return gear(u,v,turn)
    if(v<9.99)return dark
    if(v<11.18)return h>.54?light:gilt
    return v>12.64?ice:'@gem'
  }
}

function gear(u:number,v:number,turn:number){
  const a=(tau*u+turn)*18
  if(v<8.26&&Math.cos(a)<0)return dark
  if(v<8.47)return Math.sin(a*.5)>.762?light:gilt
  if(Math.cos(a/3)>.77)return '#ffcd62'
  return '#164766'
}
