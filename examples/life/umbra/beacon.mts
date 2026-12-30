/** The signal is drawn from the same center and spindle in the
 * establishing view, the side view and the straight-on view. */
import {tracking} from '../../../src/construction/travel/course.ts'
import {frame,type Layers} from '../lantern/stage.mts'
import {ease,at,pulse} from '../station/company.mts'
import {night,ink} from '../farewell/horizon.mts'
import {wheel,pin,jewel} from '../wind/metal.mts'
import {brass,shove,round,stroke,arc,glint,repeat,star,group,ice,navy,path,
  oval,rect,rotate,snow,rim} from '../station/style.mts'
import {intaglio,border,porcelain,alloys,jolt,snap} from './escapement.mts'
import {dust} from './blue-hour.mts'

const gold='@plated11',blue='@jet11'
export type Mount={x:number,y:number,k:number,tilt:number,h:number}

function vane(i:number){
  const length=640+47*i
  const tip=' Q412 -107 '+length+' -92 Q371 41 98 13'
  const blade=path('M19 -33'+tip+'L0 0Z','@glaze11',navy,5)
  const top=stroke('M23 -33Q412 -107 '+length+' -92',gold,7)
  const spine=stroke('M28 -6 Q251 -21 '+(length-21)+' -88',brass,6)
    +stroke('M89 -16 Q307 -32 '+(length-189)+' -66',glint,1.52)
  const etch=repeat(7,n=>shove(161+n*39,-11-5*n,stroke('M0 0l-33 -31M0 0l-17 19',navy,2.47,.61)))
  const gem=shove(264,-32,oval(0,0,63,17,navy,.92,gold,4.2)+jewel(0,0,16,1),-11)
  return blade+top+etch+spine+gem
}

const quills=Array.from({length:7},(_,i)=>vane(i))
function wings(t:number){
  const twist=jolt(t)*-5+snap(t)*5
  const fold=61*ease(t,457,505)-4*pulse(t,513,9,16)-61*ease(t,1253,1335)
  const leaves=quills.map((v,i)=>rotate(fold+29-i*6.83+twist*(1+i*.217),v)).join('')
  const clock=round(0,0,212,blue,navy,9)+rim(195,gold,8)+wheel(171,54,5,t*.31,gold,navy,3)
    +wheel(145,42,7,-t*.47,brass,navy,4)+round(0,0,111,'@glaze11',navy,6)+rim(105,gold,4)
  const mount=path('M-21 -69L104 -61L201 -95Q263 -66 234 -23L113 40L84 72H-23Z',blue,navy,6)
    +stroke('M77 -61L205 -89M82 68L230 -25',gold,9)+pin(206,-58,17)
    +round(0,0,63,gold,navy,4)+jewel(0,0,53,1)+round(0,0,177,'@cold',undefined,0,.57)
  return shove(437,104,leaves+clock+mount)
}

function post(){
  const base=path('M-186 310L-117 573L-78 649L-90 1291H89L77 649L120 573L188 310Z',blue,navy,9)
    +stroke('M-117 376L-47 644V1220M117 376L47 644V1220',gold,19)
  const truss=repeat(6,i=>shove(0,593+82*i,path('M-84 -52L0 -11L84 -52V-19L0 25L-84 -19Z',gold,navy,6)))
  const crown=path('M-97 -409L-27 -510L0 -670L27 -510L97 -409Z',blue,gold,9)
    +jewel(0,-537,20,.9)+star(0,-670,18,snow)
  return base+truss+crown
}

export function clockwork(t:number){
  const side=wings(t)
  return post()+side+shove(0,0,side,0,-1,1,1)
}

export function mount({x,y,k,tilt,h}:Mount,art:string){
  return shove(x,y,art,tilt,k*h,1,k)
}

export function display(layers:Layers,t:number,m:Mount){
  const set=(art:string)=>mount(m,art)
  layers.Deck+=set(clockwork(t))
  layers.Hoist+=set(porcelain(t))
  layers.Middle+=set(intaglio(t))
  layers.Front+=set(border(t))
  layers.Crystal+=set(illumination(t))
}

function illumination(t:number){
  const f=pulse(t,445,13,28),lock=pulse(t,1339,16,23)
  const over=round(0,0,318,'#fffee9')+round(0,0,1182,'@blaze')+star(0,0,500,snow)
    +oval(0,0,862,6,glint)+round(0,0,894,'@flare')
  const sweep=rotate(t*1.432,stroke(arc(437,-32,41),glint,4.17,.733)+star(0,-437,18,glint)
    +round(0,-437,91,'@flare'))
  const energy=round(0,0,886,'@flare')+rim(336+132*snap(t),ice,7,.7)
    +oval(0,0,1333,55,'@blaze',.622)+round(0,0,483,'@blaze')
  return group('flash',over,'',f)+sweep+group('turn',energy,'',lock)
}

function lens(t:number):Mount{
  const c=at(t)
  const k=c([243,.418],[274,.742],[339,1.062],[444,1.051],[479,.952],[541,.889],
    [732,.927],[786,1.037],[836,1.117],[1132,1.239],[1178,1.346],[1254,1.291],
    [1278,1.286],[1279,1.012],[1328,.997],[1357,.813])
  const tilt=c([250,-8],[335,-.3],[485,-.17],[730,2.7],[842,-2],[1140,-1.76],[1231,0],[1322,0],[1367,5])
  const x=c([250,1115],[334,960],[736,942],[785,1051],[833,1079],[1141,1032],[1231,954],[1272,960])
  return {x,y:542+7*Math.sin(t*.049),k,tilt,h:1-.143*(1-ease(t,243,336))}
}

export function preview(t:number){
  const m=lens(t),d=t*.647+m.tilt*19
  const layers=night(2100+t,d,76)
  const cam=tracking([0,0,0],0,0,71,1920/m.k,m.tilt)
  layers.Distance+=layers.Wind+rect(0,0,1920,1080,navy,undefined,0,0,.286)+round(m.x,m.y,911,'@cold',undefined,0,.372)
  display(layers,t,m)
  layers.Wind=dust(t,d)
  layers.Light+=rect(0,0,1920,1080,glint,undefined,0,0,.571*pulse(t,445,7,14))
  return frame(layers,cam,[],ink()+alloys())
}
