/** The rail is suspended above a warm cloud sea. The blue upper air
 * gives way to copper at the horizon and purple in the lower gorge. */
import {linear,glow,repeat,shove,oval,round,ice,glint,star,stream,rect,stroke,group,
  navy,path,rotate,snow,rim,arc,pt} from '../station/style.mts'
import {wheel,pin,jewel} from '../wind/metal.mts'
import {cloudDeck,peaks,ringOfDay} from '../station/weather.mts'
import {blank} from '../lantern/stage.mts'

export const skyDyes=()=>linear('alcove12',[[0,'#020c2a'],[.151,'#1b2353'],[.443,'#14588d'],
    [.627,'#20aeae'],[.792,'#81dec3'],[.899,'#ffe8a9'],[1,'#fc9566']],.138,.923)
  +linear('cinnabar12',[[0,'#261f62'],[.319,'#80447c'],[.579,'#ff8c73'],[.767,'#ffca7f'],
    [.897,'#ffedaf'],[1,'#d7726c']],.05,.994)
  +linear('apricot12',[[0,'#fffcbd'],[.304,'#f9936c'],[.55,'#c55469'],[1,'#793b71']])
  +linear('claret12',[[0,'#c96278'],[.29,'#883e73'],[.717,'#302354'],[1,'#0d163c']])
  +linear('coldBank12',[[0,'#96f4d2'],[.306,'#349abc'],[.691,'#285893'],[1,'#161e59']])
  +linear('under12',[[0,'#1b6ba5'],[.393,'#214577'],[1,'#110d32']])
  +glow('cherry12','#ff686d')

export function cascade(t:number,scroll:number,speed:number){
  const rnd=stream(236)
  return repeat(105,i=>{
    const x=rnd()*2514-277
    const y=(rnd()*1842+91872+scroll*(.17+.68*rnd()))%1842-487
    const r=1.08+rnd()**4*7.044
    const a=.33+.52*Math.cos(.077*t+7*i)**2
    const tail=stroke('M0 0L'+pt(0,speed*r*17),i%2?'@dayLine':'@mistStrip',.313+r*.416,.357)
    const point=star(0,0,r,i%2?glint:ice)+round(0,0,6.9*r,i%2?'@blaze':'@cold',undefined,0,.614)
    return shove(x,y,tail+point,3+9*Math.sin(t*.021),1,a)
  })
}

export function flare(t:number,x:number,h:number){
  const sun=ringOfDay(x,h,t,149)
  const scale=1+.034*Math.sin(t*.083)
  const rays=repeat(4,i=>stroke(arc(196+i*34,-149+i*8,6+i*13),glint,1.92,.38))
  const ticks=repeat(96,i=>rotate(i*3.75,stroke('M0 -189v'+(i%8?-12:-32),glint,i%8?1.02:3.21,.716)
    +(i%8?'':star(0,-241,8,glint,.734))))
  return sun+shove(x,h,rays+rim(171,snow,1,.694)+ticks,.058*t,scale)
}

export function deep(t:number,h:number,d:number){
  const l=blank()
  l.Sky=rect(-1,-1,1922,1082,'@alcove12')+oval(1321,746,1367,744,'@cold',.686)
  const ridge=cloudDeck(t,h+39,d*.291,.865,'@coldBank12',glint,214)
  const lamps=peaks(t,h+187,d*.523,.948,'#245483','#ffbe73')
  l.Distance=ridge+group('spires',lamps,'',.746)
    +cloudDeck(t,h+282,d*.816,1.238,'@under12',ice,34,true)
  l.Light=rect(0,-1,1920,1082,'@corner')
  return l
}

export function warmth(t:number,h:number,d:number){
  const l=blank()
  l.Sky=rect(-1,-1,1922,1082,'@cinnabar12')+oval(355,h-181,1562,1008,'@flare',.72)
  const clouds=cloudDeck(t,h+94,d*.516,.833,'@apricot12','#fff9c9',309)
  const bank=peaks(t,h+298,d*.668,1.1,'#924174','#ffda7f')
  l.Distance=clouds+group('port',bank,'',.684)+cloudDeck(t,h+432,d,1.3,'@claret12','#ffbe82',66,true)
  l.Light=rect(0,-1,1920,1082,'@corner')
  return l
}

const spine=rect(-71,-3000,142,6000,'@dome',navy,9)
  +rect(-54,-3000,11,6000,'@brass',navy,4)+rect(37,-3000,11,6000,'@brass',navy,4)
const petal=path('M-64 0C-208 131 -54 334 0 432Q-42 202 -24 67Z','@fuselage',navy,6)
  +stroke('M-66 25Q-170 122 -31 355','@brass',9)
  +stroke('M-70 13Q-180 119 -70 293',ice,3)
const fan=petal+shove(0,0,petal,0,-1,1,1)+round(0,0,126,'@lacquer',navy,9)
  +rim(119,'@brass',9)+rim(95,ice,4)+jewel(0,279,17,.62)+star(0,279,20,glint)
export function column(t:number,travel:number){
  const hand=wheel(92,24,7,t*.71,'@brass',navy,4)+pin(0,0,43,true,t)
  const steps=repeat(5,i=>shove(0,((i*664+travel+66400)%3320)-1560,fan+hand))
  return spine+steps
}
