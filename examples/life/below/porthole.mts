import {tracking} from '../../../src/construction/travel/course.ts'
import {ice,navy,snow,glint,stroke,rect,path,round,group,shove,mask,
  rotate,repeat,rim,arc,oval,pt,stream,type P} from '../station/style.mts'
import {ease,pulse} from '../station/company.mts'
import {wheel,jewel} from '../wind/metal.mts'
import {frame,blank} from '../lantern/stage.mts'
import {dust} from '../umbra/blue-hour.mts'
import {marks} from './answer.mts'
import {ask,contact,reaction} from './taps.mts'
import {surround,waves,opal,bank,cataract} from './opal.mts'
import {exposure} from './score.mts'

const disk='M-385 0A385 385 0 1 0 385 0A385 385 0 1 0 -385 0'
const edge=path('M-134 658Q-217 591 -279 632C-340 667 -450 517 -457 382Q-466 300 -426 220Q-393 192 -393 426Q-351 566 -134 658Z','@fuselage',navy,6)
  +stroke('M-171 639Q-302 582 -364 445Q-397 365 -397 333',glint,4)+jewel(-407,419,22,.554)
function teeth(t:number){
  const turn=18*ease(t,886,927)
  const front=wheel(138,29,7,t*.24+turn,'@brass',navy,4.431)
  const back=wheel(192,41,9,-t*.17-turn*.707,'@lacquer',navy,5)
  return shove(-636,92,front)+shove(-729,-207,back)
}

export function lockParts(t:number){
  const curl=path('M-730 -40Q-543 -126 -475 -436Q-442 -547 -533 -497Q-593 -435 -541 -417Q-550 -455 -520 -456Q-499 -441 -526 -398Q-558 -349 -664 -369Q-575 -402 -559 -511Q-532 -586 -447 -587C-326 -585 -323 -428 -421 -271Q-541 -80 -730 -40Z','@lacquer',navy,6)
    +stroke('M-666 -67Q-540 -110 -455 -400T-588 -424','@brass',5)
  const band=round(0,0,568,'@iron',navy,7)+rim(556,'@brass',9)+rim(527,navy,4)
  const ribs=repeat(8,i=>rotate(i*45,edge+curl))
  const gems=repeat(24,i=>rotate(i*15,jewel(0,-541,i%3?6:14,.44)))
  const cogs=repeat(4,i=>rotate(i*90,teeth(t)))
  return {cogs,ribs,face:band+gems+surround(t)}
}

export function housing(t:number){
  const {cogs,ribs,face}=lockParts(t)
  return cogs+ribs+face
}

function silk(t:number){
  const r=stream(1207)
  return repeat(53,i=>{
    const x=r()*894-447,y=470-((r()*960+t*1.779)%960)
    const radius=1.54+4.16*r()**3
    return round(x,y,radius*1.14,i%3?ice:snow,undefined,0,.55)+round(x,y,radius*9,'@cold',undefined,0,.45)
  })
}

function patina(t:number){
  const marks=repeat(44,i=>rotate(i*8.182,stroke('M0 -335v'+(i%2?-9:-19),ice,2.335,.68)))
  const beam=path('M-465 -242L407 -27V103L-459 -160Z M-412 -132L408 137V152L-413 -118Z','@glisten12')
  const luster=stroke(arc(368,-77,16),snow,9,.67)+stroke(arc(362,-61,21),ice,2.481,.66)
  const edge=rim(360,'#5afbf4',8,.189)+rim(338,ice,3,.413)+rim(332,navy,2,.168)
  return rotate(t*.28,marks)+luster+edge+mask('silk12',disk,beam+silk(t))
}

function marksOnGlass(t:number,a:number,eye:P){
  if(t<640)return shove(...contact,waves(t-marks.question)+waves(t-marks.again))
  const struck=shove(0,0,waves(a-marks.tap,62)+waves(a-marks.second,56))
  const beam=shove(...eye,waves(a-marks.reply,32,ice))
  const catchLight=pulse(a,marks.reply,9,32)
  const line=stroke('M0 0 Q'+pt(eye[0]-100,eye[1]+32)+' '+pt(...eye),glint,3.07,catchLight)
  return struck+beam+line
}

function close(t:number){
  const u=t<640?ease(t,500,665):ease(t,822,950)
  const scroll=t<640?143-172*u:6+47*u
  const distance=t<640?1.119+.334*u:1.626-.562*u
  const cam=tracking([scroll,0,0],0,0,40,1920/distance,-6+u*9)
  const place=(art:string)=>shove(960+scroll,558,art,-cam.roll,distance)
  return {cam,place}
}

export function preview(t:number,_pass='color',delay=0){
  const {action}=exposure(t,{answerDelay:delay})
  const {cam,place}=close(t),layers=blank()
  const bird=t<640?ask(t):reaction(t,action)
  const silhouette=group('shape',bird.paint(true),'',.91)
  const edge=shove(0,4,bird.paint(true).replaceAll('#141336','#fc7451'),0,1,.69)
  layers.Sky=bank(t)
  layers.Distance=cataract(t,127)
  layers.Deck=place(housing(t))
  layers.Shadows=place(mask('dark12',disk,edge+silhouette))
  layers.Crystal=place(mask('ring12',disk,marksOnGlass(t,action,bird.eye)))
  layers.Flight=place(patina(t))
  layers.Wind=dust(t,t*4.291)
  layers.Light=rect(0,0,1920,1080,'@corner')+oval(0,179,576,443,'@cold',.31)
  return frame(layers,cam,[],opal())
}
