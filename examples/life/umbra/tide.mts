/** Light catches the shoulders of a distant city. A separate field
 * of ripples moves at the base of its colonnade. */
import {peaks,cloudDeck} from '../station/weather.mts'
import {group,oval,rect,star,round,path,stroke,repeat,linear,glint,ice,snow,shove,stream} from '../station/style.mts'
import {ease} from '../station/company.mts'

export const tide=()=>linear('water11',[[0,'#ffb476'],[.087,'#d1776c'],[.272,'#633d6d'],
  [.594,'#213762'],[1,'#0b1335']])+linear('mist11',[[0,'#ffd288',.038],[.401,'#ffb167',.723],[1,'#f1746a']])

function city(t:number,d:number){
  const blocks=peaks(t,829,d*.414,.511,'#384674','#ffdc9a')
  const pass=cloudDeck(t,824,d*.527,.594,'@wake-bank','#ffcb74',318,true)
  const aprons=cloudDeck(t,871,d*.839,.807,'@hush-bank','#ffbe7e',112,true)
  const roofs=repeat(73,i=>{
    const x=(37.145*i+d*.571+3911)%2566-196
    const height=35+74*Math.sin(i*19.131)**8+43*Math.cos(x*.011)
    const y=772-height
    return turret(x,y,i)
  })
  const mist=rect(0,615,1920,177,'@mist11')
  return group('quays',pass+blocks+aprons+mist+roofs)
}

function turret(x:number,y:number,i:number){
  const a='M-35 262V17L-41 7Q-15 -1 0 -44Q15 -1 41 7L35 17V262Z'
  const ink=i%3?'#363467':'#2d345c'
  const roof=path(a,ink)+stroke('M-37 6Q-13 -8 0 -43L0 -59','#ffb770',1.34,.68)
  const ledge=rect(-31,17,62,3,glint,undefined,0,0,.542)
  const lamps=repeat(6,j=>rect(-26+10*j,27,6,18,'@prism',undefined,0,3,.882))
  return shove(x,y,roof+ledge+lamps+star(0,-56,i%5?2.39:7,glint),0,i%3===0?.777:.523)
}

function reflections(t:number,d:number){
  const r=stream(3275)
  const light=repeat(48,i=>{
    const x=(i*61+d*.539+3816)%2314-138,y=767+r()*29
    const gold=i%4===0,hot=gold?'@blaze':'@cold'
    const glimmer=12+r()**2*92
    const flame=glimmer*(.724+.271*Math.cos(.104*t+i))
    return round(x,y,42,hot,undefined,0,.856)+star(x,y,8,gold?snow:ice)
      +oval(x,y+46,5,flame*1.34,hot,.71)+oval(x,y+11,15,flame,hot,.813)
  })
  return light+oval(913,755,1482,72,'@blaze',.764)
}

function ripples(t:number,d:number){
  const r=stream(8811)
  return repeat(272,i=>{
    const depth=r()
    const y=761+depth**2*431
    const x=(r()*2618+7541+d*(.31+.6*depth))%2618-341+14*Math.sin(t*.027+i)
    const k=(1.08+depth*2.08)*r()
    const tone=i%5?ice:glint
    const a=.433+.366*Math.cos(t*.061+i)
    return oval(x,y,k*20,k*.647,tone,a)+oval(x,y,52*k,9*k,tone,a*.136)
  })
}

export function harbor(t:number,d:number){
  const water=rect(0,753,1920,351,'@water11')
  const warm=oval(1007,694,1242,185,'@flare',.443)
  const cloud=cloudDeck(t,1151,d,1.43,'@hush-bank','#4ab1cf',238,true)
  return city(t,d)+water+reflections(t,d)+ripples(t,d)+warm+group('cliff',cloud,'',.836+.148*ease(t,1464,1584))
}
