/** A lens of spun sea glass. Two engraving planes share the point of impact. */
import {type P,type V,add,pt,group,glint,navy,radial,linear,stroke,arc,rim,round,
  shove,oval,repeat,rotate,star,ice,snow,stream,rect,path} from '../station/style.mts'
import {pin} from '../wind/metal.mts'
import {ease,pulse} from '../station/company.mts'
import {marks,port} from './answer.mts'

export const opal=()=>radial('verre12',[[0,'#ffecac'],[.338,'#91ebce'],[.554,'#47d3cd'],[.817,'#155988'],[1,'#18234d']],.48,.53,.557)
  +linear('lagoon12',[[0,'#0b1635'],[.218,'#14244f'],[.649,'#19588a'],[.91,'#39becc'],[1,'#ffe9a6']],.366,.824)
  +linear('glisten12',[[0,'#83ffef',.018],[.481,'#a6fffa',.135],[.531,'#dcffff',.59],[.63,'#7bffeb',.16],[1,'#235ea1',0]],.23,.9)
  +linear('aile12',[[0,'#22235e'],[.52,'#82e6db'],[.816,'#fce9aa'],[1,'#f77e59']],.1,.962)

export function cataract(t:number,x:number){
  const rand=stream(3856)
  return repeat(48,i=>{
    const u=(rand()+t*.00074)%1,y=1197-u*1453
    const j=rand()*2413-220+x,r=4+rand()**3*49
    const c=i%5?ice:'#ffac61'
    return round(j,y,r*2.83,i%5?'@cold':'@blaze',undefined,0,.47)
      +round(j,y,r,c,undefined,0,.048+rand()*.082)+round(j,y,r*.97,'none',c,r*.031,.254)
  })
}

export function bank(t:number){
  const drift=(t-640)*2.8
  const sky=rect(0,0,1920,1080,'@lagoon12')+oval(970,992,1532,933,'@cold',.456)
  const r=stream(728)
  const windows=repeat(21,i=>{
    const x=((i*176+drift+3696)%3696)-749,y=r()*240-118
    const pane=rect(0,0,94,898,'@fuselage',navy,9,43)+rect(12,29,70,804,'@sunroom',navy,4,35)
      +rect(26,39,4,711,glint)+rect(47,19,4,803,navy)+rect(6,356,85,7,navy)
    const rail=path('M-13 496Q50 406 108 496V543Q45 432 -13 543Z','@brass')
    return shove(x,y,pane+rail+star(47,440,11,glint),-8,.622,.341+.219*r())
  })
  return sky+group('gaslight',windows,'',.869)+viaduct(t)
}

const minute=repeat(120,i=>rotate(i*3,stroke('M0 -410V'+(i%5?-422:-435),glint,i%5?1.7:3.35)))
const petal=path('M-30 -454Q-30 -404 0 -371Q30 -404 30 -454Q0 -508 -30 -454Z','@lacquer',navy,4)
  +stroke('M-17 -461Q-28 -424 0 -399Q25 -421 17 -444',ice,2)+pin(0,-438,13,true)

export function surround(t:number){
  const skin=round(0,0,521,'@brass',navy,7)+rim(501,navy,5)+round(0,0,463,'@lacquer',navy,8)
    +round(0,0,399,'@verre12',navy,7)+rim(391,ice,6)+rim(377,'#247986',4)+rim(347,ice,2,.681)
  const teeth=repeat(12,i=>rotate(i*30,petal))
  const track=rotate(t*.21,minute)+rim(453,'@edge',13)+rim(466,glint,3)
  const edge=stroke(arc(517,-114,28),glint,4)+stroke(arc(386,-85,31),snow,4)
  return skin+track+teeth+edge
}

export function waves(delta:number,life=42,colour=glint){
  if(delta<0||delta>=life)return ''
  const u=delta/life,progress=1-(1-u)**1.27
  const r=18+364*progress
  const opacity=1-ease(delta,life*.46,life)
  const blink=pulse(delta,1,3,10)
  const trail=rim(r,colour,13*(1-u)+1,.962)+rim(.84*r,colour,3,.826)+rim(.948*r,'@brass',6,.687)
  const shards=repeat(9,i=>rotate(i*40+delta*3.46,star(0,-r,13*(1-u)+4,colour)))
  const core=round(0,0,170,'@blaze')+star(0,0,83,snow)+rotate(42,star(0,0,57,snow))
  return group('ripples',trail+shards+group('spark',core,'',blink),'',opacity)
}

type Project=(v:V)=>P
export function lens(project:Project){
  const [x,y]=project(port.center)
  const axis=(direction:V,span:number)=>{
    const [i,j]=project(add(port.center,direction,span))
    return pt((i-x)/372,(j-y)/372)
  }
  const u=axis(port.basis.z,-.928),v=axis(port.basis.y,-.928)
  return (art:string)=>group('plate',art,'matrix('+u+' '+v+' '+pt(x,y)+')')
}

export function answer(a:number,spot:P){
  const heat=Math.max(pulse(a,marks.tap,1,9),pulse(a,marks.second,1,12))
  return shove(...spot,round(0,0,242,'@blaze')+star(0,0,134,snow)+oval(0,0,385,4,'@dayLine'),0,1,heat)
}

function viaduct(t:number){
  const roof=rect(-970,-40,3950,256,'@fuselage',navy,7)
    +rect(-970,192,3950,18,'@brass',navy,3)+rect(-970,218,3950,7,ice)
  const span=repeat(10,i=>{
    const body=path('M-44 213H479Q85 228 41 519L17 778L-13 738L-28 381Z','@lacquer',navy,5)
    const braces=stroke('M14 492Q46 207 438 224','@brass',13)
      +stroke('M17 461Q38 242 343 231',ice,4)
    return shove(i*503-898,0,body+braces+pin(16,302,23,true))
  })
  const h=594+58*Math.sin(t*.013)
  const step=shove((t*2.28*.827)%415.981-60,h,roof+span,-6,.827,.62)
  return step+oval(1578,746,1122,612,'@flare',.232)
}
