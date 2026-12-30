/** The signal lamp and its suspension share the actor's depth buffer. */
import {add,tau,range} from '../../../src/construction/space.ts'
import {type Surface,Pigment as D,type Drawing} from '../../../src/construction/handoff/geometry.ts'
import type {Swing} from './swing.mts'

type Lamp=Swing['lamp']
type Profile=[number,number,D?][]
const brass=D.Gold,blue=D.Gem,edge=D.Patina
const lower:Profile=[[-.316,.001],[-.293,.026,blue],[-.275,.038],[-.253,.033],[-.231,.069,edge],
  [-.218,.126],[-.206,.149],[-.196,.15,blue],[-.18,.148],[-.168,.183],[-.158,.188,edge],[-.145,.172]]
const upper:Profile=[[.136,.16],[.152,.19,edge],[.17,.195],[.188,.187,blue],
  [.197,.152],[.207,.155],[.22,.128,edge],[.231,.113],[.255,.079,blue],[.286,.056],
  [.304,.064],[.323,.047,edge],[.348,.033],[.357,.028]]
const opal:Profile=[[-.173,.129],[-.142,.153],[-.093,.169],[-.016,.179],[.074,.171],[.154,.15]]
const spindle:Profile=[[.341,.027],[.366,.03,edge],[.383,.041],[.414,.023],[.462,.019,edge],
  [.482,.036],[.5,.033],[.507,.018],[1.55,.018]]
export const housing='pendant/'

export function signalLamp(lamp:Lamp):Drawing{
  const surface=(name:string,shape:Profile,dye:D=brass)=>turned(lamp,shape,{name,dye})
  const rims=[surface('shoe',lower),surface('canopy',upper),surface('stem',spindle)]
  const bars=range(6,i=>stay(lamp,tau*i/6))
  return {surfaces:[...rims,surface('opal',opal,D.Milk),...bars],lines:[]}
}

function turned({center}:Lamp,shape:Profile,part:{name:string,dye:D}):Surface{
  const {name,dye}=part
  const rows=shape.map(([y,r])=>range(48,i=>add(center,[r*Math.sin(tau*i/48),y,r*Math.cos(tau*i/48)])))
  const bands=shape.map(k=>k[2]??dye)
  return {owner:'key',material:dye,name:housing+name,rows,bands}
}

function stay({center,angle}:Lamp,a:number):Surface{
  const direction=a+angle*.561
  const rows=opal.map(([y,r])=>range(10,j=>{
    const radius=r+.011+.01*Math.cos(tau*j/10)
    const k=direction+.228*y+.068*Math.sin(tau*j/10)
    return add(center,[radius*Math.sin(k),y,radius*Math.cos(k)])
  }))
  return {name:housing+'stay',material:brass,owner:'key',rows}
}

export function guard(lamp:Lamp){
  return turned(lamp,[[-.324,.01],[-.231,.139],[-.179,.202],[.202,.202],[.311,.076],
    [.49,.055],[1.55,.033]],{name:'signal',dye:brass})
}
