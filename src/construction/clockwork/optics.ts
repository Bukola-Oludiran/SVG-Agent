/** A circular bezel surrounds a convex lens. The iris sits on the lens
 * surface. Its two eyelids close in that same coordinate system. */
import {type P,tau,clamp} from '../space'
import {along,lathe,place,revolve,skin,type Face,type Form,type Point,type FinishMap} from './form'
import type {Build} from './bird'

type Eye={r:number,depth:number,side:number,closing:number,gaze:number}
const dark='#100e2a',ice='#60f5ef',milk='#fffde0',gold='#ffba55'

export function optics({kind,q,plot,head}:Build,side:number){
  const blue=kind==='pip'
  const r=blue?9.76:15.37,depth=blue?22.06:26
  const label=side===1?'port':'starboard'
  const socket=place(revolve(head,head.y,side*(blue?-31:-29)),[0,1,0])
  const eye={r,side,depth,gaze:q.look,closing:q.shut}
  const bezel={name:'bezel-'+label,base:'@brass',pattern:ring,weight:.56}
  const lens={name:'lens-'+label,base:blue?'@glass':'@glass12',pattern:rim,weight:.41}
  const iris={name:'pupil-'+label,base:dark,pattern:shine(),weight:.18}
  const shutters=[1,-1].map(direction=>{
    const name='lid-'+label,base=blue?'@king':'@sunset12'
    const id={name,base,pattern:lidBand,weight:.35}
    return skin(plot,id,lid(socket,eye,direction))
  })
  return [skin(plot,bezel,rimShape(socket,eye)),skin(plot,lens,glass(socket,eye,false)),
    skin(plot,iris,glass(socket,eye,true)),...shutters]
}

function rimShape(frame:Form,{side,r,depth:d}:Eye){
  const rows:P[]=[[.77,d-9],[.99,d-8],[1.076,d-3],[1.055,d-.25],
    [.99,d+1],[.941,d+1.24],[.886,d+1.02],[.87,d-.58],[.77,d-9]]
  return lathe(frame,rows.map(([u,v])=>[u*r,v]),side)
}

const ring:FinishMap=(_,t,h)=>{
  if(t<2.07||t>5.85)return dark
  if(t>4&&t<5.07)return h>.22?milk:gold
  if(t<2.9)return h<.18?'#8e3640':gold
  if(h>.89)return milk
  return ''
}

function lid(frame:Form,eye:Eye,direction:number):Face{
  const {r,depth,side}=eye
  const closed=clamp(eye.closing)
  const surface=(s:number,t:number):Point=>{
    const angle=Math.PI*(s-.5)
    const x=.91*Math.sin(angle),extent=.91*Math.cos(angle)
    const y=extent*(direction*(1-closed*t)-.17*closed*t*Math.cos(angle))
    const z=depth+r*(Math.sqrt(1.19-x*x-y*y)-.636)+.56
    return {at:along(frame,[r*x,r*y,z*side]),uv:[x,t]}
  }
  return {columns:56,rows:15,surface}
}
const lidBand:FinishMap=(_,v,h)=>{
  if(v>.924)return dark
  if(v>.856)return h>.55?milk:gold
  return h>.773?'#297e93':''
}

function glass(frame:Form,eye:Eye,iris:boolean):Face{
  const {r,depth,side}=eye,k=iris?.688:.898
  const surface=(s:number,t:number):Point=>{
    const u=t*Math.cos(tau*s),v=t*Math.sin(tau*s)
    const x=k*u+(iris?Math.max(-.18,Math.min(.18,eye.gaze*.046))-.046:0)
    const y=k*v
    const z=depth+r*(Math.sqrt(1.19-x*x-y*y)-.636)+(iris?.172:0)
    return {at:along(frame,[r*x,r*y,z*side]),uv:[u,v]}
  }
  return {columns:64,rows:14,surface}
}

const rim:FinishMap=(u,v,h)=>{
  const d=u*u+v*v
  if(d>.94)return dark
  if(v<-.49&&d>.651&&d<.83)return ice
  return h>.93?'#aaecdf':''
}
function shine():FinishMap{
  return (u,v,h)=>{
    const d=(x:number,y:number)=>(u-x)**2+(v-y)**2
    if(d(-.314,.395)<.093||d(.022,.704)<.014)return milk
    if(d(.49,-.525)<.017)return ice
    if(h>.88&&v>.02)return '#30365b'
    return v<-.41?'#171533':dark
  }
}
