/** Enamel bands wrap both cheeks. Features on the far side vanish behind
 * the skull as the beak passes through the line of sight. */
import {tau,range} from '../space'
import {type FinishMap,type Point,type Face,along,skin} from './form'
import type {Build,Species} from './bird'

const blue='#1eced3',ice='#affffc',ivory='#fff9d8',navy='#121331',night='#071c39'
const gold='#ffce69',amber='#f87837',copper='#852048'
export function facePaint(kind:Species):FinishMap{
  const pip=kind==='pip'
  return (x,y,h)=>{
    const cheek=y-.34*x-.174*x*x
    if(cheek<-.547)return pip?'@downy':'@pearl12'
    if(cheek<-.477+.064*x)return h<.1?gold:ivory
    if(cheek<-.414)return navy
    if(cheek<-.276&&x>-.6)return pip?amber:'@brass'
    if(cheek<.057)return speckles(x,cheek)
    if(y>.49+x*.165-.068*Math.cos(x*6)&&y<.78-.285*x*x)return h>.72?ivory:gold
    if(y>.405+.163*x&&y<.502+.196*x)return pip?ice:'#ff8b4c'
    if(h>.899)return pip?ice:'#ffba7a'
    if(h<.04)return pip?'#0b2048':'#541c43'
    return ''
  }
}

function speckles(x:number,y:number){
  if(x>.259&&x<.923&&((x-.27)%.106-.053)**2+(y+.122)**2<.00088)return ice
  return night
}

export function chestPaint(kind:Species):FinishMap{
  const pip=kind==='pip'
  return (a,y,h)=>{
    const x=-Math.cos(a)*Math.sqrt(Math.max(0,1-y*y))
    const bib=x-.282+.364*y-.191*y*y
    if(bib>0)return h>.8?(pip?blue:'#fd755b'):''
    const neck=y-.135*x*x-.128*x
    if(neck>.477)return navy
    if(neck>.418)return gold
    if(neck>.19+.052*Math.cos(26*x))return pip?'@collar':'@king'
    if(neck>.155+.052*Math.cos(26*x))return navy
    if(y<.09&&y>-.483&&a<1.226&&fleck(a,y))return pip?ivory:'#b04242'
    if(h>.89)return ivory
    return pip?'@downy':'@pearl12'
  }
}

function fleck(x:number,y:number){
  const v=(-y+.078)*5.43
  const u=x*5.63+.5*(1-Math.floor(v)%2)
  const a=u-Math.floor(u)-.5,b=v-Math.floor(v)-.5
  return b>.081-2.64*a*a&&a*a+b*b<.081
}

export function bill(m:Build){
  const base=m.kind==='pip'?'@king':'@brass'
  const upper={name:'upper-bill',base,pattern:ridge,weight:.83}
  const lower={name:'lower-bill',base:'@brass',pattern:jaw,weight:.84}
  return [skin(m.plot,upper,beak(m,false)),skin(m.plot,lower,beak(m,true))]
}

function beak(m:Build,lower:boolean):Face{
  const pip=m.kind==='pip',tip=pip?61:66,base=pip?13:19
  const surface=(s:number,t:number):Point=>{
    const a=tau*s,slope=(pip?11:8)*(.41+.59*t**1.55)
    const width=(1-t)**.695,curve=Math.sin(a)
    const x=-base-(tip-base-(lower?2:0))*t
    const lift=lower?-4.26-7*t*m.q.gape:5.2
    const y=-slope+width*(lift+(lower?3.21:5.626)*curve)-(lower?7*t*t*m.q.gape:0)
    const at=along(m.head,[x,y,Math.cos(a)*(lower?8.1:9.9)*width])
    return {at,uv:[t,curve]}
  }
  return {surface,columns:30,rows:22}
}

const ridge:FinishMap=(t,v,h)=>{
  if(v<-.349)return night
  if(t<.951&&v>.21&&v<.537)return ivory
  if(h>.835)return gold
  return ''
}
const jaw:FinishMap=(_,v)=>v>.49?navy:v>-.07?copper:''

export function crest(m:Build){
  return range(3,i=>{
    const base=m.kind==='pip'?'@king':'@sunset12'
    return skin(m.plot,{name:'crest',base,pattern:sweep,weight:.711},plume(m,i))
  })
}

function plume(m:Build,i:number):Face{
  const side=i-1,pip=m.kind==='pip'
  const surface=(s:number,t:number):Point=>{
    const f=Math.sin(s*tau),width=Math.sin(t*Math.PI)**.746
    const x=-16+((pip?59:65)-Math.abs(side)*5)*t
    const y=(pip?16:21)+3*t+13*t**4-6*Math.abs(side)*t
    const z=side*(9.5+6*Math.sin(Math.PI*t))
    const at=along(m.head,[x,y+(side?7:8)*width*f,z+10*width*Math.cos(s*tau)])
    return {at,uv:[t,f]}
  }
  return {surface,columns:24,rows:36}
}
const sweep:FinishMap=(u,v,h)=>{
  if(v>.391&&v<.601&&u>.186)return ivory
  if(v<-.48)return navy
  if(h>.87)return gold
  return ''
}
