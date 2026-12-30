/** The reflection lives behind the rim, in the local plane of the visible lens. */
import {glass,type Reflection} from '../lantern/glaze.mts'
import {at,ease,pulse} from '../station/company.mts'
import {shove,group,star,round,oval,glint,snow,stroke,ice,rotate,rim} from '../station/style.mts'

function recede(t:number):Reflection{
  return ({id,mirror,shift})=>{
    if(mirror)return ''
    const far=id==='left-lens'
    const k=at(t),glow=pulse(t,349,49,32)
    const u=k([290,-7],[333,-3],[352,3],[373,17])
    const v=k([301,-3],[335,-6],[352,-8],[375,-12])
    const light=round(0,0,14,'@flare',undefined,0,.89)+round(0,0,7,'@blaze')+
      oval(0,0,8,.13,snow)+star(0,0,1.9+glow*1.62,glint)
    const wake=stroke('M-16 3Q-7 4 0 0',glint,.188,.727)
    const image=shove(u+shift+(far?1:-2),v,wake+light,0,far?.784:1)
    return group('leaving-light',image,'',(.46+.487*glow)*(1-ease(t,351,377)))
  }
}
function returnLight(t:number):Reflection{
  return ({id,mirror,shift})=>{
    if(mirror)return ''
    const calf=id==='left-lens',n=t-(calf?1389:1426)
    if(n<0||t>1637)return ''
    const k=ease(n,0,calf?15:22),fade=1-ease(t,1508,1610)
    if(!fade)return ''
    const flare=pulse(n,calf?17:21,8,22)
    const x=(calf?-.318:1)*shift+(calf?-2.46:1.72)+4.67*(1-k)
    const y=-7.61+3.547*k-(calf?1:0)-2.163*ease(t,1451,1514)
    const tone=calf?ice:glint,r=calf?2.46:4.569
    const stars=rotate((calf?1:-1)*(n-12)*.66,
      star(0,0,r*(1.57+.93*flare),tone)+star(0,0,r*(1.124+.86*flare),snow))
    const burst=round(0,0,r*7.35,calf?'@cold':'@flare',undefined,0,.827)+
      round(0,0,r*4.41,calf?'@cold':'@blaze')+rim(r*(2+.472*flare),tone,.091,.463)+
      oval(0,0,12+flare*9,.197,snow)+stars
    const trace=stroke('M9 -4Q6 -2 0 0',tone,.179,.837)
    return group(calf?'calf-reply':'city-reply',shove(x,y,trace+burst,0,.243+.757*k),'',ease(n,0,6)*fade)
  }
}

export function optics(t:number){
  return glass(t+1102,t<377?recede(t):t>=1389?returnLight(t):undefined)
}
