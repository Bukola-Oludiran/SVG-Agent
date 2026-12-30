import {round,shove,oval,rect,star,rotate,repeat,group,arc,stroke,glint,snow,ice,
  path,stream,pt,navy} from '../station/style.mts'
import {ease,pulse,at} from '../station/company.mts'
import {frame} from '../lantern/stage.mts'
import {cloudDeck} from '../station/weather.mts'
import {localMetal} from './perch.mts'
import {lockArt} from './lock.mts'
import {housing} from './porthole.mts'
import {opal} from './opal.mts'
import {lacquer} from './enamel.mts'
import {company} from './dive.mts'
import {skyDyes,deep,warmth,column,cascade,flare} from './ether.mts'

type Chase=ReturnType<typeof company>

function hull(t:number,b:Chase){
  const slide=(t-1147)*24.34
  // Even the outermost tooth is inside the 990-unit sphere. Once it
  // clears the screen, discard the entire hull and its distant clips.
  const bottom=.876*(990*.84-477*Math.cos(4*Math.PI/180))
  if(slide+28>bottom)return ''
  const awning=path('M-1719 -566V-214Q-433 109 0 -26Q764 184 1677 -298V-633Z','@fuselage',navy,14)
    +stroke('M-1657 -248Q-418 73 0 -63Q769 143 1644 -338','@brass',19)
  const light=round(0,0,369,'@sunUp')+round(-32,-73,198,'@lightEye')
  const solid=b.plan.find(p=>p.id==='lock')?.mode==='solid'
  const view=localMetal(b.cam,[0,-477],.84)
  const window=solid?lockArt(view,t,light):shove(0,-477,housing(t)+light,0,.84)
  return shove(970,-28-slide,awning+window,4,.876)
}

function rush(t:number,b:Chase){
  const rnd=stream(82364),speed=-b.velocity[1]/6.81
  return repeat(31,i=>{
    const x=(rnd()-.5)*1100
    const delta=(t*.0523+rnd())%1
    const u=delta*delta,r=1+rnd()**3*7
    const v=-speed*(57+664*u)
    const a=.762*(1-u)*speed
    const y=stroke('M0 0l'+pt(-5,-92*speed),'@dayLine',1.631)
    const point=star(0,0,r,i%2?glint:ice)+round(0,0,6.017*r,'@blaze',undefined,0,.694)
    return shove(b.small.x+x*(.4+u),b.small.y+v,y+point,14,1,a)
  })
}

function falling(t:number,b:Chase){
  const d=b.cam.aim[1]*296,bright=ease(t,1164,1248)
  const l=deep(t,1170+d*.122,t*1.547)
  l.Sky+=rect(0,0,1920,1080,'@cinnabar12',undefined,0,0,bright)
    +flare(t,422+464*bright,837+d*.081)
  const girder=column(t,d)
  const bank=b.cam.roll*.39-5
  l.Deck=shove(411+125*Math.cos(t*.046),490,girder,bank,.763,.738)
    +shove(1461+263*Math.sin(t*.048),561,girder,bank+2,.443,.591)+hull(t,b)
  l.Rear=rush(t,b)
  l.Flight=b.chick.paint()
  const edge=shove(1680+359*Math.cos(t*.044),572,column(t,d*1.881),bank+4,1.993)
  l.Wind=cascade(t,d,2.353)+edge
  l.Light+=oval(295,742,727,569,'@flare',bright*.55)
  return l
}

function slipstream(t:number,b:Chase){
  const {x,y,size}=b.big
  const lines=repeat(6,i=>{
    const r=size*(.93+i*.122),u=.5+.5*Math.cos(i*.662+.061*t)
    return stroke(arc(r,53-32*u,140+i*9),i%2?ice:snow,1.15+u*4,.52*(1-i*.13))
  })
  const drift=shove(x,y,lines,35+(t-1347)*.6,1,pulse(t,1347,26,41))
  return drift+round(x,y,size*2.33,'@cold',undefined,0,.644)
}

function plunge(t:number,b:Chase){
  const d=(t-1249)*10.76
  const h=at(t)([1249,991],[1301,693],[1331,668],[1353,817],[1386,853])
  const l=warmth(t,h,d)
  l.Sky+=flare(t,635+d*.194,h-383)+oval(650,h-288,1124,462,'@blaze',.336)
  l.Shadows=cascade(t,-d*4.27,1.485)
  l.Rear=slipstream(t,b)
  const far=b.behind
  l.Middle=far?b.blue.paint():b.chick.paint()
  l.Flight=far?b.chick.paint():b.blue.paint()
  l.Wind=cloudDeck(t,h+601,d*1.34,1.413,'@claret12','#f49275',118,true)
  return l
}

function flick(t:number,b:Chase){
  const strength=Math.max(...[1403,1423,1443].map(k=>pulse(t,k,4,12)))
  const arcs=repeat(4,i=>stroke(arc(343+i*27,114,179),glint,1.55+i*.26,.814-.146*i))
  const rnd=stream(446848)
  const flecks=repeat(42,i=>{
    const k=(t*.0381+rnd())%1
    const x=163+938*k,y=-257+421*rnd()+221*k*k
    const s=2.34+11.383*rnd()**2
    return shove(x,y,round(0,0,s*5.631,'@blaze')+rotate(18,star(0,0,s,i%3?snow:ice)),0,1,1-k)
  })
  return shove(b.small.x,b.small.y,group('downstroke',arcs,'',strength)+flecks)
}

function climbing(t:number,b:Chase){
  const d=(t-1387)*16.42
  const height=911+(b.cam.aim[1]+40)*39
  const l=warmth(t,height,d)
  l.Sky+=flare(t,496+d*.201,height-368)
  l.Shadows=cascade(t,d-1327,.78)
  l.Rear=flick(t,b)
  l.Flight=b.chick.paint()
  const air=cloudDeck(t,height+718,d*1.55,1.627,'@claret12',glint,147,true)
  l.Wind=air+oval(1772,66,600,825,'@flare',.383)
  return l
}

export function preview(t:number){
  const b=company(t)
  const l=t<1249?falling(t,b):t<1387?plunge(t,b):climbing(t,b)
  return frame(l,b.cam,[],skyDyes()+opal()+lacquer())
}
