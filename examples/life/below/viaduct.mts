/** A hanging transfer hall below the track. All decoration is attached
 * to the bridge in world space. The wing of a swan repeats in the truss. */
import {type Jig} from '../station/projection.mts'
import {group,stroke,rect,shove,round,path,star,repeat,rotate,glint,navy,ice} from '../station/style.mts'
import {jewel,wheel,pin} from '../wind/metal.mts'
import {placement} from '../../../src/construction/travel/course.ts'
import {turning} from '../../../src/construction/clockwork/round.ts'
import {hub,lockUnit,type StationPlan} from './station-depth.mts'
import {vault,turret as spire} from './vault.mts'
import {lockArt} from './lock.mts'
import {housing} from './porthole.mts'

const bay=path('M-57 0L0 57L57 0H48L0 44L-48 0Z','@lacquer',navy,2)
  +path('M-13 28V3H13V28L0 42Z','@sunroom',navy,3)
  +stroke('M0 7V33 M-13 18H13',navy,2)
  +path('M-47 0Q-34 31 0 50Q-31 42 -60 24V0Z M47 0Q34 31 0 50Q31 42 60 24V0Z','@fuselage',navy,2)
  +stroke('M-52 12Q-37 37 0 51Q37 37 52 12','@brass',3)+pin(0,53,7,true)
const keel=path('M-38 0L-30 58Q-12 69 0 123Q12 69 30 58L38 0Z','@fuselage',navy,2)
  +path('M-27 10V51L0 92L27 51V10ZM-15 21V42L0 60L15 42V21Z','@brass',navy,2)
  +stroke('M0 68V156',navy,3)+star(0,148,11,glint)+round(0,148,25,'@blaze')
  +pin(0,27,19,true)+stroke('M-18 59Q-4 78 0 99Q4 78 18 59',ice,1)
function suspension(v:Jig) {
  const span=repeat(25,i=>{
    const x=(i-12)*11.6
    if(!v.visible(x,-6,0,12))return ''
    return v.face(x,-3.8,1,bay,10)+v.face(x+5.8,-4,1.4,keel,4.5)
  })
  const roof=v.part([[-150,-4,3],[-150,-4,-9],[150,-4,-9],[150,-4,3]],'@jet',navy,.21)
  const rail=v.slab(-150,-4,150,-2.24,3,'@lacquer',navy,.16)
    +v.slab(-150,-2.48,150,-2.08,3,'@brass')+v.line(-150,-3.75,3,150,-3.75,3,glint,.096)
  return span+roof+rail
}

const light=path('M-8 -17Q-8 -26 0 -32Q8 -26 8 -17V32H-8Z','@sunroom',navy,2)
  +stroke('M0 -29V30 M-8 -10H8 M-8 23H8',navy,1.34)+round(1,17,22,'@blaze',undefined,0,.49)
const facade=(n:number)=>repeat(n,i=>shove((i-(n-1)/2)*21,0,light))
const turret=path('M-53 -8L-45 83C-76 123 -49 153 -9 174L0 221L9 174C49 153 76 123 45 83L53 -8Z','@fuselage',navy,4)
  +path('M-51 119Q0 183 51 119Q46 163 0 182Q-46 163 -51 119Z','@lacquer',navy,2)
  +stroke('M-47 133Q-19 159 0 205Q19 159 47 133 M-23 152L0 226L23 152','@brass',3)
  +stroke('M0 183V279',navy,4)+pin(0,221,9,true)+shove(0,35,facade(4))
  +rect(-57,67,114,11,'@brass',navy,3,3)+rect(-56,88,112,6,'@brass',navy,2,2)
  +path('M-54 96Q0 143 54 96Q19 126 0 163Q-19 126 -54 96Z','@brass',navy,3)
  +pin(0,124,13,true)+star(0,277,14,glint)+round(0,277,63,'@blaze')
const crescent=path('M0 0L493 0Q305 20 238 126Q143 275 0 312L0 230Q162 214 178 143L18 157Z','@fuselage',navy,3)
  +path('M98 209Q185 182 210 92Q267 12 478 7Q323 -4 232 136Q177 219 98 209Z','@lacquer',navy,3)
  +stroke('M81 222Q184 215 240 127Q308 24 461 8 M56 285Q182 234 228 146','@brass',4)
  +path('M158 195Q207 131 232 81Q279 27 343 26Q262 68 221 142Q202 183 158 195Z','@brass',navy,2)
  +stroke('M412 6Q253 37 226 116Q202 181 145 204',glint,1.12)
  +shove(0,50,facade(18))+rect(-232,81,464,17,'@dome',navy,3,6)+rect(-222,85,444,4,'@brass')
function pendulum(t:number){
  const stem=path('M-105 226Q-84 324 -33 372L0 509L33 372Q84 324 105 226Z','@fuselage',navy,4)
    +stroke('M-67 272Q-49 349 0 433Q49 349 67 272 M-17 365L0 498L17 365','@brass',4)
    +shove(0,357,wheel(33,22,7,t*.419,'@brass',navy,2))+pin(0,357,15,true)
  const bob=rotate(.82*Math.sin(t*.053),stem)+round(0,329,235,'@cold',undefined,0,.317)
  return bob+shove(0,372,keel,0,.814)
}
function hall(v:Jig,t:number,plan:StationPlan){
  const body=crescent+shove(0,0,crescent,0,-1,1,1)
  const top=path('M-146 4C-124 -34 -103 -83 0 -95C103 -83 124 -34 146 4Z','@lacquer',navy,3)
    +stroke('M-132 -2Q-87 -81 0 -93Q87 -81 132 -2 M-48 0Q-34 -66 0 -95Q34 -66 48 0','@brass',4)
    +pin(0,-94,13,true)+shove(0,-23,facade(9),0,.914)
  const face=(art:string)=>v.face(0,-4,-.2,art,10)
  const back=plan.dome==='solid'?vault(v):face(top)
  const edge=plan.turrets==='solid'?spire(v,0)+spire(v,1):face(shove(321,9,turret)+shove(-321,9,turret))
  const front=face(shove(201,95,turret,0,.672)+shove(-201,95,turret,0,.672))
  const pair=plan.turrets==='solid'?spire(v,2)+spire(v,3):front
  return back+face(pendulum(t))+edge+face(body)+pair
}
function walkway(v:Jig){
  const rims=v.slab(-26,-14.03,26,-13.622,5.21,'@brass',navy,.137)
  const braces=repeat(43,i=>{
    const x=(i-21)*1.2
    return v.line(x,-13.762,5.042,x,-12.63,5.042,navy,.083)
      +v.disc(x,-12.53,5.042,.109,glint)
  })
  return braces+rims+v.line(-25.431,-12.61,5.042,25.431,-12.61,5.042,'@brass',.16)
}
function dial(v:Jig,t:number,plan:StationPlan){
  const light=t>1000?round(0,0,369,'@sunUp')+round(0,-31,239,'@lightEye'):''
  if(plan.lock==='flat')return v.face(...hub,housing(t)+light,1.934)
  const {flat}=v.cam.plate(placement(hub,0),[0,0,0])
  const view=turning(([x,y,z])=>flat([x*lockUnit,-y*lockUnit,z*lockUnit]))
  return lockArt(view,t,light)
}
export function viaductArt(v:Jig,t:number,plan:StationPlan){
  const hub=hall(v,t,plan),face=dial(v,t,plan)
  const truss=suspension(v)
  const lamps=repeat(35,i=>{
    const x=(i-17)*5.8
    return v.visible(x,-3,3,6)?v.face(x,-3,3.5,jewel(0,0,4,.43)+round(0,0,13,'@cold'),9):''
  })
  return group('viaduct',hub+truss+lamps+walkway(v)+face)
}
