import {type Frame} from './score.mts'
import {atmosphere,heavens,foam,pear,skyDefs,type Sky} from './sky.mts'
import {shoreline,fireboats,bankDefs} from './terrace.mts'
import {clamp} from '../../../src/construction/space.ts'
import {rect,group,shove,path,stroke,oval,repeat,star,stream,linear,pt,tau} from '../wind/ink.mts'
export const canalDefs=()=>skyDefs()+bankDefs()
  +linear('current',[[0,'#2c5082'],[.087,'#214476'],[.273,'#153566'],[.513,'#0d2958'],[.776,'#104466'],[1,'#126776']])
  +linear('current-gold',[[0,'#ff9956',.047],[.375,'#ffb962'],[.597,'#fff0aa'],[1,'#ff9987',0]],1,.02)
  +linear('current-foam',[[0,'#83ffde',0],[.257,'#3ce4de'],[.597,'#c4ffed'],[1,'#1eb4e7',0]],1,0)
  +linear('slip',[[0,'#103467',0],[.219,'#87e1ea',.746],[.719,'#8ad9ff',.727],[1,'#30b5eb',0]],1,0)
function canal(a:Sky,id:string){
  const {bay,w,pan,moonX,far}=a
  const start=bay+3,h=1372-start
  const r=stream(2382371)
  const water=rect(-371,start,2673,h,'@current')
    +rect(-368,start,2649,2,'@slip',undefined,0,0,.873)
    +oval(729,start+181,1318,297,'@glacier',far?.253:.228)
    +oval(moonX,start+h*.312,162,h*.883,'@glacier',.449)
  const reflections=repeat(42,i=>{
    const x=i*71-766+pan(2.614)
    const span=79+r()*238,H=.387+.456*r()
    const c=i%6===2?'@current-foam':'@current-gold'
    const marks=repeat(18,k=>{
      const u=(k+.7)/18
      const y=u*span+Math.sin(.061*w+i*.82+k)*3.45
      const l=4+(.33+r()*.81)*u*63
      const dx=Math.sin(.035*w+i*.717+k*.879)*(2.041+u*9.8)
      const power=.414+.42*Math.cos(.054*w+k*.896+i*.7)**2
      return path('M'+pt(dx-l,y)+'l'+pt(l,-1.131-u*1.7)+'l'+pt(l,.913)+'l'+pt(-l*.716,1.452+u*1.46)+'Z',c,undefined,0,power*(1-.82*u))
    })
    if(x< -120||x>2040)return ''
    return shove(x,start,oval(0,3,36,span*.932,i%6===2?'@glacier':'@waterbeam',.535)+marks,0,1,H)
  })
  const gloss=repeat(364,i=>{
    const u=r(),x=r()*3693-1010+pan(1.2+u*4.601)
    const v=u*u*h,y=v+start
    const wide=(.471+1.48*r())*(8+u**1.854*99)
    const phi=r()*tau+w*(.024+.055*u)
    const alpha=(.142+r()*.362)*(.583+.417*Math.cos(phi)**2)
    const hue=i%7===2?'#41eed3':i%7===3?'@current-foam':i%5===2?'#0d1e4a':'@slip'
    if(x< -196||x>2120||y< -14||y>1158)return ''
    const line=path('M-1 0Q-.32 -1 0 -.41L.45 -.69L1 .09L.114 .4L.001 .807Z',hue,undefined,0,alpha)
    return shove(x+10.148*Math.cos(phi),y+1.737*Math.sin(phi),line,0,wide,1,1.537+3.4*u)
  })
  const shard=repeat(83,i=>{
    const u=i/83,x=moonX+Math.sin(.056*w+i*1.92)*(7+u*83)
    const y=start+u*h
    const d=(.3+u)*Math.cos(i*.85+w*.046)**2,opacity=clamp(.74-u*.554)
    const blade=oval(x,y,3+d*57,.663+d*2.3,i%4?'@current-foam':pear,opacity)
    return blade+(i%9===0?star(x,y,14*d,foam,opacity):'')
  })
  const wake=id==='stones'||id==='leap'?repeat(7,i=>{
    const y=309+129*i+41*Math.sin(.043*w+i)
    return shove(-318,y,stroke('M-612 -7 C522 -114 692 81 1174 -54S1927 -79 2811 -22',i%3?'#51d1d9':'#13caf8',3+i*1.6,.134)
      +path('M-393 0C45 0 44 -37 545 -43S1102 74 1529 -105Q1172 26 764 -39Q206 -129 -393 0Z','@slip',undefined,0,.214),0,1)
  }):''
  return group('canal',water+reflections+gloss+shard+wake+fireboats(a))
}
// The two rotated gradients meet on a subpixel line. Cover the
// whole field under them before feathering the water against the sky.
export const ground=rect(0,0,1920,1080,'#d07d83')
export function district(f:Frame){
  const a=atmosphere(f)
  return ground+heavens(f,a)+shoreline(f,a)+group('ripple',canal(a,f.id),'rotate('+f.camera.roll+' 960 540)')
}
