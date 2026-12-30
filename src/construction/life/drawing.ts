import {type LifeInput,stage,type Stage} from './model'
import {pair,tools,group} from './ink'
import {bones} from './guide'
import {dressDrawing} from './costumed'
import {uniform} from './uniform'
import {form} from './form'
import {armOverlap} from './overlap'
import {suit,torso,collar,tails,suitBack} from './torso'
import {head} from './head'
import {sides} from './cues'
import {sleeves,hand} from './sleeve'
import {cloth} from './drape'
import {trousers,gaiter} from './trousers'
import {last,shoe} from './last'
import {furniture} from './seat'
import {cup} from './cup'
import {mix,add} from '../space'

/** A separately constructed portrait can include the neck in its own
 * depth pass. In that case the collar supplies only the cloth. */
export type LifePortrait={art:string,hasNeck:boolean}
export function drawStage(v:Stage,portrait?:LifePortrait){
  const g=tools(v)
  if(v.job.pass==='structure')return bones(g)
  if(v.job.pass==='form')return form(g)
  const fitted=v.job.shoulders==='fitted'
  if(v.job.actor==='sena'&&fitted)return dressDrawing(v)
  const q=suit(v),support=furniture(g)
  const {depth}=v
  const chest=depth(mix(v.get('spine'),v.get('chest')))
  const facing=depth(v.chest.z)
  const knot=depth(v.get('neck'))-facing*.534
  const cover=armOverlap(v)
  const coat=fitted?uniform(g,q,{},cover.read):torso(g,q)
  const layers=[
    ...support.layers,
    {z:facing>0?Math.min(chest-.025,knot):Math.max(chest+.025,knot),art:tails(g)},
    {z:chest,art:coat},
    {z:Math.max(depth(v.get('neck'))+.131,chest+.018),art:cover.collar(collar(g,q,portrait?!portrait.hasNeck:v.job.neck==='classic'))},
    {z:Math.max(depth(v.skull)+.176,depth(v.get('neck'))+.14,chest+.02),art:cover.face(portrait?.art??head(g))}
  ]
  for(const s of sides){
    const leg=cloth(v,v.limb(s,'Leg'))
    const {a:hip,b:k}=leg.q
    const rise=depth(k)-depth(hip)
    const seat=depth(add(v.pelvis,v.hip.y,.24))
    const high=k[1]>hip[1]+.012
    const dz=depth(mix(hip,k,.45))-seat
    const layer=chest+((high&&rise>.9&&v.depth(v.hip.z)>.458)?dz+.111:Math.min(-.17,dz-.635))
    const end=last(v,s)
    const step=depth(end.tip)-depth(k)
    const boot=gaiter(g,leg),foot=shoe(g,s)
    const shaft=boot.leather()+boot.folds
    const toe=foot.leather()+foot.detail
    const front=group(s+'-boot',foot.behind+boot.leather(3.9)+foot.leather(3.87)+
      (step>-.4?shaft+toe:toe+shaft)+boot.trim+foot.front)
    layers.push({z:layer,art:trousers(g,leg)+front})
    const arm=cloth(v,v.limb(s,'Arm'))
    const {a,b,c}=arm.q
    const upperZ=depth(mix(a,b,.317)),lowerZ=depth(mix(b,c,.278))+.02
    const joined=(upperZ-chest)*(lowerZ-chest)>0
    const parts=fitted?{upper:'',lower:''}:sleeves(g,arm,joined)
    layers.push({z:upperZ,art:parts.upper},
      {z:lowerZ,art:parts.lower},
      {z:depth(add(c,arm.q.along,.174)),art:(s==='left'?cup(g):'')+hand(g,arm)})
  }
  return support.base+suitBack(g,q)+layers.sort((a,b)=>a.z-b.z).map(x=>x.art).join('')
}
export function onPaper(v:Stage,marks:string){
  const {width:w,height:h}=v.job
  const pos=pair([-v.center[0],-v.center[1]])
  return group('paper',marks,`transform="translate(${w/2} ${h/2}) scale(${(v.zoom/100).toFixed(6)}) translate(${pos})"`)
}
export function lifeSvg(input:LifeInput,portrait?:LifePortrait){
  const v=stage(input)
  const {width:w,height:h,actor,method,azimuth,elevation}=v.job
  const title=`${actor[0]!.toUpperCase()+actor.slice(1)} · ${method} · ${azimuth}° / ${elevation}°`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" stroke-linejoin="round" stroke-linecap="round" role="img"><title>${title}</title>${onPaper(v,drawStage(v,portrait))}</svg>`
}
