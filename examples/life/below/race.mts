import {preview as leaving,pair} from '../umbra/ends.mts'
import {onGlass} from '../umbra/opal.mts'
import {at,ease,pulse,blink} from '../station/company.mts'
import {glint,ice,snow,shove,round,stream,star,repeat,group} from '../station/style.mts'
import {pip} from './pip.mts'

const start=pair(1800)
function blue(t:number){
  const c=at(t),a=start.bird
  const x=c([-6,a.x+55],[1,a.x],[24,1155],[48,1209],[69,1453],[89,1488])
  const y=c([1,a.y],[15,434],[32,518],[49,488],[67,554],[91,416])
  const bank=c([1,a.bank],[19,27],[30,14],[52,4],[74,-27],[89,1])
  const wing=c([1,a.wing],[25,514],[40,521.4],[88,526])
  const look=c([1,0],[24,-9],[44,9],[53,2],[68,33],[81,41])
  return {x,y,bank,wing,look,size:a.size+1.37*(t-1),fold:ease(t,22,41),shut:blink(t,37,66)}
}

export function race(t:number){
  const c=at(t),a=start.echo
  const bird=blue(t),lead=pip(bird)
  const x=c([-6,a.x+55],[1,a.x],[22,476],[40,471],[58,534],[84,264],[100,-229])
  const y=c([1,a.y],[15,731],[34,801],[49,755],[71,833],[89,761])
  const wing=a.wing+.83*(t-1)
  const bank=c([1,a.bank],[26,10],[51,21],[73,-9],[90,11])
  const echo={x,y,bank,wing,size:a.size+.375*(t-1)}
  const second=pip(echo)
  const span=Math.max(...lead.tips)-Math.min(...lead.tips)
  return {bird,echo,lead,second,span,tips:second.tips[7]!}
}

function independent(t:number,b:ReturnType<typeof pip>){
  const [x,y]=b.eye,shade=b.paint(true)
  const heat=pulse(t,54,13,22)
  const edge=shove(0,5,shade.replaceAll('#1c1632','#ed7c34'),0,1,.532)
  const body=group('stowaway',shade.replaceAll('#1c1632','#11133a'),'',.939)
  return edge+body+round(x,y,74+117*heat,'@blaze')+round(x,y,12,'@lightEye')
    +star(x,y,17+63*heat,snow)
}

function drift(t:number,p:ReturnType<typeof blue>){
  const r=stream(77434)
  return repeat(63,i=>{
    const k=(r()+(1799+t)*.0113)%1
    const x=p.x+p.size*.55+1103*k
    const y=p.y+50+(r()-.5)*(67+144*k)+63*Math.sin((1799+t)*.055-4.13*k)
    const scale=r()**3*15+1.8
    return round(x,y,scale*4.37,'@cold',undefined,0,1-k)+star(x,y,scale,i%3?ice:glint,.856*(1-k))
  })
}

export function preview(t:number){
  const drawing=leaving(1799+t)
  if(t===1)return drawing
  const {bird,lead,second}=race(t)
  drawing.layers.Shadows=onGlass(t+1799,independent(t,second))
  drawing.layers.Rear=drift(t,bird)
  drawing.layers.Flight=lead.paint()
  return drawing
}
