/** Lantern dust, tiny specular accents and the release of the spring.
 * Register the reflections to the crystals, including the one on the
 * reverse of the key. Keep them separate from the silhouettes. */
import {type P,type V,group,repeat,shove,star,stream,rotate,oval,round,rect,
  path,radial,milk,tau} from './ink.mts'
import {type Acting,cues} from './score.mts'
import type {Frame} from './scene.mts'
import {broochAt} from './bird.mts'
import {dial,onDial} from './dial.mts'
import {ease} from '../../../src/construction/winding/spring.ts'
import {dot} from '../../../src/construction/space.ts'
export const airDefs=()=>radial('silk-bloom',[[0,'#fffac4',.954],[.118,'#fff79e',.82],[.31,'#ffc747',.606],[.746,'#fb8737',.168],[1,'#f95838',0]])
  +radial('lilac',[[0,'#828afa',.442],[.567,'#5b62da',.214],[1,'#642c89',0]])
const pulse=(t:number,a:number,b:number)=>Math.exp(-(((t-a)/b)**2))
export function gleam([x,y]:P,weight:number,r:number,d:number,cold=false){
  if(weight<.006||x<-.5*r||x>1920+.5*r||y<-.5*r||y>1080+.5*r)return ''
  const light=cold?'@ice':'@silk-bloom'
  const whitish=cold?'#cafffb':'#fffae7'
  const fine=weight*r
  const spark=(k:number)=>shove(0,0,path('M-1.14 0C-.083 -.039 -.026 -.044 0 -1C.028 -.047 .089 -.032 1.14 0C.097 .036 .039 .081 0 1C-.031 .084 -.092 .03 -1.14 0Z',whitish,undefined,0,.884*weight),0,k)
  return shove(x,y,round(0,0,r*4.989,light,undefined,0,.496*weight)
    +round(0,0,r*.582,'@white',undefined,0,.933*weight)
    +oval(0,0,7.13*r,.072*r,light,.488*weight)
    +rotate(d,spark(fine*1.247)+rotate(46,spark(fine*.553))))
}
function specks(f:Frame){
  const random=stream(190733),{t,lens}=f
  const detail=lens==='socket',large=lens==='rise'||lens==='coda'
  const amount=large?137:detail?31:68
  const q=1+(detail?.671:0)
  return repeat(amount,i=>{
    const z=.306+.714*random(),speed=(.323+z*.624)*q
    const phase=tau*random()
    const x=-33+1961*random()+Math.cos(phase+.019*t)*37*q+f.azimuth*1.61*z
    const y=-7+((1357*random()+1600-t*speed+19*Math.sin(phase+.049*t))%1357)
    const size=1.031+2.437*random()
    const w=q*(i%8?size*.682:size*1.389)
    const a=(.286+.473*Math.sin(phase+t*.048)**2)*(.54+z*.411)
    const cool=i%4===1
    return round(x,y,w*8.2,cool?'@cool-dust':'@bloom',undefined,0,.649*a)
      +(i%11?round(x,y,w,cool?'#83ffe2':'#ffdc87',undefined,0,a):star(x,y,w*1.9,milk,a))
  })
}
export function air(s:Acting,f:Frame){
  const {t,grip,drive}=s,{view,scale,px,py,lens}=f
  const screen=(p:V):P=>{
    const [x,y]=view.pt(p)
    return [px+x*scale,py+y*scale]
  }
  const intensity=(...list:number[])=>Math.max(...list.map(a=>pulse(t,a,5.6)))
  const n=dot(grip.basis.z,view.eye)
  const front=grip.at([-.309,.039,(n>=0?1:-1)*.078])
  const catchLight=gleam(screen(front),ease(Math.abs(n),.347,.812)*intensity(9,32,81,116,158,186,225,277,330,373,408,429,524),
    8.851*scale,16-t*.34)
  const start=gleam(screen(grip.at([.619,.16,.014])),.857*intensity(177,202,400),7.9*scale,-21+t*.274)
  const wake=pulse(t,cues.unlock+5,6)
  const stroke=gleam(screen(grip.at([.381,.033,.03])),.856*wake,15*scale,-8,true)
  const chime=pulse(t,cues.six+3,5.783)
  const [u,v]=screen(dial)
  const timepiece=lens==='chime'||lens==='coda'||lens==='wind'||lens==='end'
  const halo=timepiece?round(u,v,scale*116,'@ice',undefined,0,.142*drive.lit+.273*chime)
    +gleam([u,v],.883*chime,24.1*scale,t*.693,true)
    +repeat(12,i=>{
      const h=t-cues.six-1-1.37*Math.min(i,12-i)
      const a=pulse(h,3.2,4.1)
      const theta=i*tau/12
      return gleam(screen(onDial(135*Math.sin(theta),-135*Math.cos(theta))),a,10.182*scale,47+i*14.14)
    }):''
  const wing=gleam(screen(broochAt(t)),.725*intensity(419,439,492),11.4*scale,33+t*.21,true)
  const cast=lens==='socket'?oval(466,156,821,792,'@lilac',.357):oval(1890,234,1247,1136,'@lilac',.154)
  const rays=path('M-28 -39 L473 -39 L-15 643Z','#c0e3ff',undefined,0,.039)
    +path('M513 -46 L585 -46 L-41 906V758Z','#c0e3ff',undefined,0,.029)
  return group('atmosphere',cast+rays+rect(0,0,1920,1080,'@vignette',undefined,0,0,.79)
    +specks(f)+catchLight+start+stroke+halo+wing)
}
