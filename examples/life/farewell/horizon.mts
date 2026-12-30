/** A clock in the unlit half of the sky. Parallax separates the banks of clouds. */
import {type P,range} from '../../../src/construction/space.ts'
import {linear,glow,group,shove,rect,round,oval,repeat,rim,arc,rotate,path,stroke,
  star,glint,ice,snow,stream,pt} from '../station/style.mts'
import {cloudDeck,peaks} from '../station/weather.mts'
import {curve} from '../keeper/paper.mts'
import {enamel} from '../station/leap.mts'
import {day} from '../lantern/sky.mts'
import {blank} from '../lantern/stage.mts'

const moon='#9dfaf6'
export const ink=()=>enamel()+day()+
  linear('violet-hour',[[0,'#080e2e'],[.165,'#15215a'],[.347,'#22438a'],[.494,'#167ba0'],
    [.616,'#50c2bd'],[.695,'#f1db9e'],[.784,'#ffa775'],[1,'#4f3066']],.09,.976)+
  linear('hush-bank',[[0,'#215988'],[.114,'#20356c'],[.257,'#151e50'],[.92,'#0a0d2c']])+
  linear('wake-bank',[[0,'#60ddda'],[.171,'#3b739c'],[.232,'#345a8a'],[.724,'#15254f']])+
  linear('opal-sail',[[0,'#7ee8db',0],[.54,'#7efde9',.286],[.84,'#58e4ff',.83],[1,'#c7ffff']])+
  glow('moon-sheen','#57faed')+glow('honey','#ffb348')

function crescent(t:number){
  const r=104
  const starHours=repeat(60,i=>rotate(i*6,stroke('M0 -130V'+(i%5?-136:-144),moon,i%5?.83:2,.71)
    +(i%5?'':star(0,-154,i%15?4:11,snow,.96))))
  const clock=rim(127,ice,1.5,.574)+rim(123,moon,.72,.637)+stroke(arc(168,-122,36),ice,1.37,.576)+starHours
  return round(0,0,r*3.9,'@moon-sheen',undefined,0,.3)+rim(r,ice,1.3,.7)+
    round(0,0,r,ice,undefined,0,.071)+rotate(-32,
      path('M0 -104A104 104 0 0 0 0 104C-82 63 -78 -59 0 -104Z',snow)+
      round(-83,4,120,'@moon-sheen',undefined,0,.63)+star(-61,76,24,snow))+
    rotate(-t*.106,clock)+rotate(t*.25,stroke(arc(116,-166,68),glint,1.41,.65)+star(116,0,8,snow))
}

function aurora(t:number){
  const ray=(u:number):P=>[2144*u-102,237+114*Math.sin(t*.014+u*4.784)+153*Math.sin(u*3.41)]
  const sail=curve(range(81,i=>ray(i/80)))
  const upper=sail+'L2110 -45H-126Z'
  const lines=repeat(132,i=>{
    const [x,y]=ray((i+.46)/132),v=.45+.4*Math.sin(.259*i-.04*t)
    return stroke('M'+pt(x,y)+'l'+pt(118*v,-217*v),'@opal-sail',1.732+v*11,.27*v)
  })
  return group('borealis',path(upper,'@opal-sail',undefined,0,.196)+lines+
    stroke(sail,moon,1.64,.195)+shove(2,13,stroke(sail,moon,5.74,.041)),'',.72)
}

function field(t:number,d:number){
  const random=stream(19547)
  return repeat(585,i=>{
    const x=(random()*2210+d*.047+4420)%2210-133
    const y=random()**1.72*695-25
    const scale=1.3*random()**3+.368
    const q=.28+.566*Math.sin(t*.047+i)**2
    const tone=i%3===0?ice:glint
    if(i%18)return round(x,y,scale,tone,undefined,0,q)
    return round(x,y,26*scale,'@cold',undefined,0,q*.58)+star(x,y,6.918*scale,tone,.92)
  })
}

function bells(t:number,d:number){
  const random=stream(491)
  return repeat(39,i=>{
    const x=(random()*2170+4340+d*.39)%2170-134,y=694+random()*129
    const k=7+21*random(),s=i%7===0?ice:glint
    return round(x,y,k,i%7?'@flare':'@moon-sheen',undefined,0,.68)+
      star(x,y,k*.231,s,.62+.37*Math.cos(i+t*.116))
  })
}

export function night(t:number,d:number,h=0){
  const layers=blank()
  const close=t>=1465&&t<1577
  const x=t<1465?397+.05*d:225+.239*d
  const y=232+59*Math.sin(t*.01)+h*.34
  layers.Sky=rect(0,-33,1920,1170,'@violet-hour')+group('nightwatch',
    aurora(t)+field(t,d)+(close?'':shove(x,y,crescent(t),0,1.067))+
    oval(1467,701+h,965,281,'@blaze',.474))
  const ridges=cloudDeck(t,832+h,.37*d,.654,'@wake-bank','#ffe3a8',71)
  const towers=peaks(t,842+h,.44*d,.494,'#285180','#ffdda6')
  layers.Distance=ridges+group('far-lamps',towers,'',.66)+bells(t,d)+
    cloudDeck(t,967+h,.724*d,.951,'@wake-bank','#adffff',112,true)
  layers.Wind=cloudDeck(t,1163+h,d,1.23,'@hush-bank','#49afcd',873,true)+
    cloudDeck(t,1351+h,d*1.411,1.518,'@storm','#308db8',669,true)
  layers.Light=rect(0,0,1920,1080,'@corner')
  return layers
}

export function scintilla(t:number,position:P,size:number){
  const [x,y]=position
  return round(x,y,size*2.2,'@blaze',undefined,0,.79)+
    shove(x,y,rotate(t*2.17,star(0,0,size,glint))+
      rotate(36*Math.sin(t*.041),star(0,0,size*.842,snow)),0,1)
}
