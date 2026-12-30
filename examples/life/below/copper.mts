/** The camera sees a volume built of articulated enamel plates. Coordinates
 * are in hundredths of a head. Draw the same rig in shadow and in daylight. */
import {type P,type V,X,Y,Z,add,mix,turn,mul,cross} from '../../../src/construction/space.ts'
import {camera} from '../../../src/construction/life/model.ts'
import {type Camera,plane,repeat,pt,stroke,shove,group,navy,round,star,snow,oval} from '../station/style.mts'
import {vane,crown,dial,down} from './enamel.mts'

type Pose={t:number,yaw:number,roll:number,bank:number,nod:number,tilt:number,phase:number,
  fan:number,shut:number,gape:number,look:number,fold:number}
export type Chick=Pose&{x:number,y:number,size:number,seat?:{hold:number,marks:P[]}}
function mount(q:Pose){
  const a=turn(X,Y,q.yaw),z=turn(turn(Z,Y,q.yaw),a,q.bank)
  const x=turn(a,z,q.roll),y=turn(turn(Y,a,q.bank),z,q.roll)
  const pos=(i:number,j:number,k=0)=>add(add(mul(x,.01*i),y,.01*j),z,.01*k)
  const hinge=pos(-18,34,16)
  const hz=turn(z,y,q.tilt),hx=turn(turn(x,y,q.tilt),hz,q.nod),hy=turn(y,hz,q.nod)
  const locate=(u:number,v:number)=>add(add(hinge,hx,u*.01),hy,-v*.01)
  return {x,y,z,pos,hinge,hx,hy,eye:locate(-12,-1),bill:locate(-66,8),pin:pos(4,0,35)}
}
type Rig=ReturnType<typeof mount>
const view=camera(0,0)

function blade(q:Pose,r:Rig,a:{i:number,far:boolean}){
  const {i,far}=a,s=far?-1:1
  const flap=Math.sin(q.phase-.18*i-.617*Number(far))
  const spread=(-14+i*3.93)*(1-q.fan)+q.fan*(11+9*i+(54+i)*flap)
  const radial=turn(r.x,r.z,spread+Number(far)*12)
  const up=cross(r.z,radial)
  const chord=turn(radial,up,-s*(11+q.fan*26-i*.94))
  const scale=(.53+q.fan*.414+i*.06)*(far?.86:1)
  const root=r.pos(8+i*1.136,-4+i*1.93,16*s)
  const tip=add(root,chord,scale*.89)
  const art=()=>plane(view,root,mul(chord,scale),mul(up,.761),vane(i,far),'primary')
  return {art,tip}
}

function contact(q:Chick,r:Rig,i:number){
  const x=(i?7:-10)+q.fold*12
  const rest=r.pos(x-5+q.fold*11,-43+q.fold*10,i?13:-7)
  if(!q.seat?.hold)return rest
  const [u,v]=q.seat.marks[i]!
  return mix(rest,[(u-q.x)/q.size,(q.y-v)/q.size,rest[2]],q.seat.hold)
}

function toes(v:Camera,r:Rig,q:Chick){
  const {fold}=q
  return repeat(2,i=>{
    const x=(i?7:-10)+fold*12
    const p=r.pos(x,-27,i?12:-8)
    const end=contact(q,r,i),knee=add(mix(p,end,.51),r.x,.063)
    const leg='M'+pt(...v.pt(p))+'L'+pt(...v.pt(knee))+'L'+pt(...v.pt(end))
    const nails=repeat(3,j=>stroke('M0 0q'+pt(-4-j,1.3+j*1.13)+' '+pt(-11+6*j,2+j),navy,1.84))
    return stroke(leg,navy,4.3)+stroke(leg,'@brass',2.1)+shove(...v.pt(end),nails,-27*fold)
  })
}

function feathering(q:Pose,r:Rig,far:boolean){
  return repeat(6,j=>blade(q,r,{i:far?5-j:j,far}).art())
}

function body(q:Chick,r:Rig){
  const tail=repeat(3,i=>{
    const k=-26+8*i+4*Math.sin(q.phase-1.8)-q.fan*7
    return plane(view,r.pos(13,-9,i),mul(turn(r.x,r.z,k),.716),mul(turn(r.y,r.z,k),.614),vane(i,true))
  })
  return tail+feathering(q,r,true)+toes(view,r,q)+plane(view,[0,0,0],r.x,r.y,down())
    +feathering(q,r,false)+plane(view,r.pin,r.x,r.y,dial(q.t))
    +plane(view,r.hinge,r.hx,r.hy,crown(q.t,q),'fledgling')
}

function silhouette(art:string,s:Pose){
  const solid=art.replace(/(stroke|fill)="(?!none")[^"]+"/g,'$1="#141336"')
  const r=mount(s),[x,y]=view.pt(r.eye)
  const k=1-.98*s.shut
  const eye=round(0,0,21,'@blaze')+oval(0,0,6,6,'@lightEye')+star(0,0,9,snow)
  return solid+shove(x,y,eye,-s.roll-s.nod,1,k,k)
}

export function hatchling(q:Chick){
  const r=mount(q),k=q.size*.01
  const pt=(v:V):P=>[q.x+v[0]*q.size,q.y-v[1]*q.size]
  const eye=pt(r.eye),bill=pt(r.bill),tip=pt(blade(q,r,{i:5,far:false}).tip)
  const paint=(shadow:boolean|'cast'=false)=>{
    const art=body(q,r)
    const flat=shadow==='cast'?art.replace(/(stroke|fill)="(?!none")[^"]+"/g,'$1="#141336"'):art
    return group('copper',shove(q.x,q.y,shadow===true?silhouette(art,q):flat,0,k))
  }
  const feet=[0,1].map(i=>pt(contact(q,r,i)))
  return {eye,bill,tip,feet,paint}
}

export function locate(q:Chick,mark:P,at:'bill'|'eye'){
  const [x,y]=hatchling(q)[at]
  return hatchling({...q,x:q.x+mark[0]-x,y:q.y+mark[1]-y})
}
