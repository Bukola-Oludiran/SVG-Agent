/** First reveal the light through the slit, then let it catch the enamel. */
import {tracking} from '../../../src/construction/travel/course.ts'
import {frame,blank} from '../lantern/stage.mts'
import {at,pulse,blink,ease} from '../station/company.mts'
import {glint,navy,round,rim,arc,stroke,star,snow,repeat,rotate,shove,group,rect,
  mask,stream,pt,polar,loop,path,oval} from '../station/style.mts'
import {pin} from '../wind/metal.mts'
import {dust} from '../umbra/blue-hour.mts'
import {opal,bank,cataract} from './opal.mts'
import {housing} from './porthole.mts'
import {hatchling} from './copper.mts'
import {lacquer} from './enamel.mts'
import {referencePoints} from '../../../src/construction/clockwork/bird.ts'
import {type DepthPart} from '../../../src/construction/camera-depth.ts'
import {type V} from '../../../src/construction/space.ts'
import {perched,emerging} from './plumage.mts'
import {depthPlan,clockSize} from './shot-depth.mts'
import {openCase} from './lock.mts'
import {perch,smallPerch,localMetal,ratchet,bearingLimits} from './perch.mts'
import {iris,release} from './hatch.mts'

const pane='M-386 0A386 386 0 1 0 386 0A386 386 0 1 0 -386 0'
function blade(t:number){
  const {radius:r}=iris(t)
  const w=Math.tan(Math.PI/12)*r
  const d='M'+pt(w,-r)+'Q'+pt(w-25,-r-118)+' 280 -406'
  const shape=d+'L131 -492Q'+pt(-w-83,-r-87)+' '+pt(-w,-r)+'Z'
  const sheen=path(shape,'@glisten12',undefined,0,.466)
  const detail=stroke(d,navy,3.57)+stroke(d,glint,1.95)+stroke('M'+pt(-w,-r)+'H'+w,glint,6)
  return sheen+detail+pin(w,-r,5.8,true)
}

function spindle(t:number){
  const {radius,turn}=iris(t)
  const seam=blade(t)
  const brass=rotate(turn,repeat(12,i=>rotate(i*30,seam)))
  const bearing=stroke(arc(371,14,94),snow,5.13,.715)
  const crown=repeat(12,i=>rotate(i*30,pin(0,-366,11.7,true,4*t)+star(0,-366,26,glint,.838)))
  const halo=rim(367,glint,3.46)+rim(356,navy,1.238)+bearing+crown
  return mask('shutter',pane,brass)+rotate(turn*2,halo)+rim(Math.min(389,2+radius),glint,3,.431)
}

function aperture(t:number){
  const {radius,turn}=iris(t)
  return loop(Array.from({length:144},(_,i)=>{
    const angle=i*2.5
    const length=(radius+.263)/Math.cos(((angle+15)%30-15)*Math.PI/180)
    return polar(Math.min(386,length),turn+angle)
  }))
}

function hole(t:number,through:string){
  return mask('aperture12',aperture(t),through)
}

function inside(t:number){
  const sky=round(0,0,392,'@sunUp')
  const sun=round(0,0,381,'@blaze')+round(0,0,136,'@whiteSun',snow,2.8)+rim(150,glint,2,.69)
  const rays=repeat(35,i=>rotate(i*10.286+t*.031,path('M-5 -138L-23 -410L8 -414Z',glint,undefined,0,.178)))
  const tide=18*Math.sin(t*.058)
  const day=shove(-72,-101,sun+rays)
  const cloud=path('M-460 96Q-403 -39 -337 51Q-297 3 -259 62Q-119 63 -72 166Q45 117 94 193Q136 73 235 95Q334 -16 413 62L411 403H-427Z','@sunroom',glint,2)
  const edge=path('M-459 164C-339 38 -273 208 -161 158Q-88 103 -14 193Q54 257 177 157Q329 70 419 174V403H-456Z','@vane12')
  const mist=oval(-225,73,226,5,'@dayLine')+oval(100,114,189,2,'@dayLine')
  return sky+day+mist+shove(-tide,0,cloud)+shove(tide,39,edge,0,1,.286)
}

function glitter(t:number){
  const r=stream(79447)
  const flight=repeat(79,i=>{
    const d=(t*.0162+r())%1
    const x=106+803*d,y=(r()-.5)*322
    const k=1+r()**3*14
    return rotate(i*137.507-t*.583,shove(x,y,round(0,0,k*9,'@blaze')+star(0,0,k,glint),t,1,Math.sin(d*Math.PI)))
  })
  const blast=round(0,0,977,'@blaze')+oval(0,0,1197,37,'@dayLine')+star(0,0,393,snow)
  return group('motes',flight,'',ease(t,964,1003))+group('flash',blast,'',pulse(t,994,21,32))
}

function reveal(t:number){
  const {bird,through,pose}=release(t)
  const shown=emerging({...pose,seat:smallPerch(t)})
  const ink=emergence()[0]?.mode==='solid'?shown.print().art:bird.paint()
  const layers=blank(),c=at(t)
  const k=c([927,1.088],[966,.813],[997,.756],[1036,1.114],[1067,1.382])
  const bankAngle=c([927,-2.51],[951,5.823],[1008,-4.73],[1068,-2.374])
  const x=c([927,1009],[974,961],[1028,930],[1066,985])
  const cam=tracking([x,0,0],0,0,46,1920/k,bankAngle)
  const print=(s:string)=>shove(x,549,s,bankAngle,k)
  layers.Sky=bank(t)+cataract(t,347)
  layers.Deck=print(rotate(iris(t).turn,housing(t)))
  layers.Shadows=print(mask('hidden',pane,group('',bird.paint(true),'',.935*(1-ease(t,971,1005)))))
  layers.Rear=print(hole(t,inside(t)+smallPerch(t).art+(through?'':ink)))
  layers.Crystal=print(spindle(t))
  if(through)layers.Flight=print(ink)
  layers.Wind=print(glitter(t))
  layers.Light=rect(0,0,1920,1080,'@corner')
  return frame(layers,cam,[],opal()+lacquer())
}

export function firstLook(t:number){
  const c=at(t)
  const x=c([1063,1011],[1087,967],[1114,1032],[1133,1005],[1141,944],[1150,884])
  const y=c([1063,656],[1084,635],[1098,662],[1118,618],[1135,663],[1143,751],[1150,1411])
  const size=c([1061,556],[1101,629],[1138,605],[1152,478])
  const yaw=c([1065,-13],[1081,-36],[1109,-6],[1128,9],[1146,-21])
  const tilt=c([1065,-6],[1079,-13],[1095,8],[1109,0],[1124,-32],[1146,-14])
  const roll=c([1065,-8],[1093,9],[1110,2],[1131,-9],[1148,28])
  const nod=c([1065,19],[1080,-3],[1095,-20],[1114,-4],[1128,28],[1139,19],[1151,48])
  const gulp=pulse(t,1103,4,7)
  return {x,y,seat:perch(t),size,yaw,tilt,roll,nod,t,bank:5*Math.sin(t*.092),phase:.384*t,
    fan:.064+.211*pulse(t,1098,12,15)+.427*ease(t,1133,1153),fold:.087,
    shut:blink(t,1077,1104,1124,1140),gape:gulp+.843*ease(t,1135,1144),look:Math.sin(t*.063)*1.516}
}

const enlargement=1.94
function chick(t:number){
  const pose=firstLook(t),bird=perched(pose)
  const plan=perchPlan()
  const layers=blank(),pan=ease(t,1064,1147)
  const c=bird.cam
  const v=localMetal(c,[910-87*pan,574],enlargement)
  const glow=plan[0]?.mode==='solid'?openCase(v,t,inside(t)):shove(910-87*pan,574,housing(t),0,enlargement)
  layers.Sky=rect(0,0,1920,1080,'@lagoon12')
  layers.Deck=glow
  layers.Shadows=round(pose.x+40,pose.y+33,491,'@amber12')
  const seat=plan[1]?.mode==='solid'?ratchet(c,pose.seat):pose.seat.art
  layers.Rear=cataract(t,12)+seat
  layers.Flight=plan[2]?.mode==='solid'?bird.print().art:hatchling(pose).paint()
  layers.Wind=dust(t,t*6.49)
  layers.Light=rect(0,0,1920,1080,'@corner')+round(695,51,677,'@blaze',undefined,0,.394)
  return frame(layers,c,[],opal()+lacquer())
}
export const preview=(t:number)=>t<1066?reveal(t):chick(t)

let standing:ReturnType<typeof depthPlan>|undefined
export function perchPlan(){
  if(standing)return standing
  const plane:V=[0,0,0]
  const solid=(id:string,z:number):DepthPart=>({id,modes:['flat','solid'],
    sample:t=>({points:[{name:'depth',world:[0,0,z/firstLook(t).size],flat:plane}]})})
  const bird:DepthPart={id:'copper',modes:['flat','solid'],sample:t=>{
    const {model}=perched(firstLook(t))
    return referencePoints({model,origin:plane,unit:1})
  }}
  const lens=(t:number)=>perched(firstLook(t)).cam
  const body=solid('lock',enlargement*(clockSize.lo-clockSize.hi))
  const latch=solid('latch',bearingLimits.lo-bearingLimits.hi)
  standing=depthPlan(1066,lens,[body,latch,bird])
  return standing
}

let portal:ReturnType<typeof depthPlan>|undefined
export function emergence(){
  if(portal)return portal
  const at=(t:number)=>emerging(release(t).pose)
  const sample=(t:number)=>referencePoints({model:at(t).model,unit:1,origin:[0,0,0]})
  portal=depthPlan(928,t=>at(t).cam,[{id:'copper',modes:['flat','solid'],sample}])
  return portal
}
