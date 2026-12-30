/** Painted distances. Angle moves the sky. Travel moves the banks,
 * then the parapets. Stars and windows have stable addresses. */
import {rad,clamp} from '../../../src/construction/space.ts'
import {type Frame} from './score.mts'
import {rect,group,shove,rotate,path,stroke,round,oval,rim,arc,repeat,star,stream,linear,radial,glow,
  milk,sun} from '../wind/ink.mts'
import {delta} from '../answer/town.mts'
import {jewel} from '../wind/metal.mts'
export const foam='#ceffef',pear='#fff9c3',night='#141334',jade='#53e6d5'
export const skyDefs=()=>
  linear('canal-lapis',[[0,'#0f1036'],[.19,'#171d51'],[.34,'#153770'],[.54,'#1a6492'],[.685,'#428eaa'],[.796,'#927eab'],[.923,'#e5867d'],[1,'#ffca74']])
  +linear('ocean-sky',[[0,'#0a1435'],[.19,'#102153'],[.42,'#0f4e80'],[.568,'#208e9f'],[.747,'#6acdc7'],[.89,'#f1b9a0'],[1,'#ffd28c']])
  +linear('haze',[[0,'#3e70b7',0],[.344,'#6eb1cc',.36],[.636,'#fba18b',.442],[1,'#ffcb86',.91]])
  +linear('swoop',[[0,'#a8d7ef',0],[.18,'#61f4d8',.536],[.65,'#36b4ff',.377],[1,'#8eb5ff',0]],1,.064)
  +linear('ray',[[0,'#fffedb',.748],[.48,'#6ef2ee',.34],[1,'#40b7ff',0]])
  +linear('pink',[[0,'#fac096',0],[.47,'#ffdfab',.84],[1,'#f3b872',0]],1,0)
  +linear('swan',[[0,'#d1fff1'],[.326,'#b9f6e4'],[.58,'#ffebac'],[.877,'#ffa95f'],[1,'#ff8660']])
  +radial('glacier',[[0,'#c1fff3',.886],[.28,'#60ffef',.52],[.575,'#21b4f2',.334],[1,'#1495ff',0]])
  +radial('helios',[[0,'#ffffcf'],[.11,'#ffe694',.88],[.395,'#ffab56',.49],[.83,'#fd4f49',.086],[1,'#d14363',0]])
  +radial('lumen',[[0,'#ffffed'],[.383,'#ffec9c'],[.762,'#ffc161'],[1,'#f17047']])
  +glow('aqua-glow','#29ffe1')+glow('signal-glow','#fff582')
export function atmosphere(f:Frame){
  const {id,w,s,angle,camera}=f
  const far=id==='gate'||id==='ascent',portrait=id==='look'||id==='above'
  // A long lens compresses the sky relative to the paving.
  const sky=clamp(camera.focal*Math.tan(camera.elevation*rad),-305,1490)
  const y=clamp(604-.642*sky+(far?35:0),-201,802)
  const bay=y+(far?136:93)
  const scene={gallery:39,boots:69,skim:87,look:15,leap:68,stones:58,ascent:180,above:0,gate:180}[id]??0
  const turn=angle-scene
  const drift=angle-f.shot.keys[0]![1]
  const lane=({gallery:-97,boots:-69,skim:-46,look:-13,leap:3,stones:21,ascent:49,above:70,gate:96}[id]??0)
  const progress=(s-lane)*Math.sin(rad*angle)
  const pan=(distance:number)=>turn*10.61+drift*2.33+progress*distance
  const moonX=({gallery:416,boots:711,skim:1321,look:831,leap:412,stones:1663,ascent:946,above:1198,gate:951}[id]??600)+pan(.42)
  const moonY=y-(far?360:375)
  return {w,s,angle,camera,y,bay,far,portrait,pan,moonX,moonY}
}
export type Sky=ReturnType<typeof atmosphere>
function sailcloth(a:Sky){
  const {w,pan,y}=a
  const x=pan(.317),t=w*.0121
  const light=(d:string,k=1)=>path(d,'@swoop',undefined,0,.276*k)+stroke(d.split('C').slice(0,2).join('C'),'#acfffe',1.131,.26*k)
  let ribbons=''
  for(let i=0;i<3;i++){
    const shift=44*Math.sin(t*.39+i)
    const top=-165-106*i+shift
    const d='M-643 '+top+' C-124 '+(top+300)+' 528 '+(-878+shift*.81)+' 1154 '+(top-401)+
      'C1568 '+(top-151)+' 2111 '+(top-872)+' 2694 -374L2729 -296C2001 -892 1623 '+(top-91)+' 1078 '+(top-283)+
      'C573 '+(-901+shift)+' 111 '+(top+321)+' -643 '+(top+6)+'Z'
    ribbons+=light(d,1-i*.215)
  }
  const d=repeat(9,i=>{
    const h=-196-i*15.833
    return path('M-718 '+h+'Q1198 '+(h-239-i*1.514)+' 2920 '+(h-43)+'Q1032 '+(h-219)+' -718 '+h+'Z',
      '@swoop',undefined,0,.069+.037*(i%4))
  })
  return shove(.427*x,y,ribbons+d,0,1,.918)
}
function nebula(a:Sky){
  const {pan,y,w}=a,r=stream(16286)
  const blips=repeat(604,i=>{
    const x=r()*3356-730+pan(.27),u=r()*907-906+y,h=.352+1.593*r()**2
    const tw=.504+.412*Math.sin(w*.044+r()*6.28)**2
    const hot=r()>.734
    if(x< -80||x>2000||u< -40||u>976)return ''
    const f=clamp((y-u-44)/329)
    return round(x,u,h,hot?milk:foam,undefined,0,tw*f)+(i%14?'':star(x,u,h*5.68,hot?milk:foam,tw*f)
      +round(x,u,h*16,hot?'@helios':'@glacier',undefined,0,tw*f*.71))
  })
  return group('northern-lights',sailcloth(a)+blips)
}
export function chronometer(w:number,r:number,bright:boolean){
  const loop=(d:number,i:number,j:number)=>stroke(arc(d,i,j),foam,.82,.67)
  const index=repeat(60,i=>{
    const h=i%5?3.62:8.012
    return rotate(i*6,stroke('M0 -125v'+h,i%5?foam:pear,i%5?.748:1.89,.736)
      +(i%5?'':round(0,-128,2.55,pear)))
  })
  const stars=rotate(w*.023,repeat(12,i=>rotate(i*30,star(0,-92,3+i%3,foam,.77))))
  const moon=path('M-14 -71C-64 -56 -88 4 -46 49Q-8 89 42 59Q67 44 71 12C46 37 12 37 -12 13Q-43 -17 -14 -71Z','@swan',pear,1.316)
    +stroke('M-32 -58 Q-88 0 -36 49Q-10 73 23 61',pear,1.12,.783)
    +star(12,-26,12.3,milk)+star(47,-37,5,foam)+star(28,-8,4.3,foam)
  const orbits=rotate(-w*.11,index+rim(125,foam,.714,.53)+rim(130.71,sun,1.131,.688))
    +loop(86,72,259)+loop(86,-87,26)+loop(143,-117,59)+stars
    +rotate(w*.135,jewel(0,-143,6)+round(0,86,3.133,milk))
  return shove(0,0,round(0,0,365,'@glacier',undefined,0,.998)+round(-23,19,118,'@helios',undefined,0,.418)
    +orbits+rim(79.1,foam,.771,.87)+rotate(-12,moon),0,r/75,bright?.972:.875)
}
function clouds(a:Sky){
  const {w,pan,y,far}=a
  const r=stream(783124)
  const strip=repeat(26,i=>{
    const x=-955+r()*3920+pan(.911)+w*(.023+r()*.042)
    const v=y-316+r()*282
    const z=.57+1.378*r()
    const col=i%3===0?'#8ce6ef':i%3===1?'#dda2b5':'#fbc393'
    const art=path('M-36 0Q194 -9 220 -26C254 -44 283 -30 310 -43C338 -58 406 -50 456 -35Q513 -11 675 -9L531 -6L587 -2L225 1L260 -4Z',col,undefined,0,.248)
      +path('M3 -2C220 -8 209 -20 240 -31C264 -41 284 -30 307 -43 C322 -52 363 -65 417 -49Q348 -54 314 -42Q290 -31 279 -31Q230 -34 226 -24Q191 -4 3 -2Z',pear,undefined,0,.612)
      +path('M-109 4L178 1L333 5Z M341 1L578 1L391 4Z M47 13L471 5L324 11L265 10Z','@pink')
    return shove(x,v,art,0,z,.333+r()*.361,.431+.42*r())
  })
  const floor=far?'#90dbd2':'#efa38c'
  return strip+oval(884,y,1782,266,'@helios',.373)+oval(787,y+18,1347,132,floor,.131)
}
function constellation(a:Sky){
  const {moonX:x,moonY:y,w,far}=a
  const wheel=shove(x,y,chronometer(w,far?67:43,far))
  const fan=repeat(10,i=>rotate(18*i-81,path('M0 78L-54 1160L-5 921L31 1338L25 638Z','@ray',undefined,0,i%3?.098:.164)))
  return shove(x,y,fan,8*Math.sin(w*.012),1,far?.89:.451)+wheel
}
export function heavens(f:Frame,a:Sky){
  const {y,far,portrait,pan}=a
  const tint=far?'@ocean-sky':'@canal-lapis'
  const hi=clamp(y+38,318,920)
  const sky=rect(-380,-179,2780,hi+179,tint)+rect(-390,hi-.1,2740,1490,'#d07d83')
  const glow=oval(847+pan(.349),y-201,1196,573,'@glacier',far?.43:.28)
  const distant=nebula(a)+clouds(a)+(['gallery','leap'].includes(f.id)?constellation(a):'')
  const haze=rect(-392,y-238,2816,371,'@haze',undefined,0,0,portrait?.65:.414)
  const dawn=delta('#faae81','#79eed9',far?.5:.012)
  return group('firmament',sky+glow+distant+haze+oval(1163,y+58,1776,112,dawn,.193),
    'rotate('+f.camera.roll+' 960 540)')
}
