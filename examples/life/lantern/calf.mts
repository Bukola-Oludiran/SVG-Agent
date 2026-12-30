/** The calf has its own silhouette, balance wheel, heart and fin joints.
 * Parent and calf share the colour of the hull and the flukes. Use a
 * rounder cranium and a much shorter peduncle here. Coordinates run
 * aft to nose, down from the spine, then out towards the near flank. */
import {type V,type P,clamp,turn,add,rad,Z,Y,range,dot} from '../../../src/construction/space.ts'
import {at,ease,pulse,blink} from '../station/company.mts'
import {path,stroke,oval,round,shove,group,star,repeat,mask,pt,linear,radial,rotate,rim,
  ice,snow,ink,arc,coral,glint,stream} from '../station/style.mts'
import {type Map2,remap,curve,band,lightBlue} from '../keeper/paper.mts'
import {gold,edge,leaf,jewel,wheel} from '../wind/metal.mts'

export const calfColors=()=>radial('tide',[[0,'#66f3de'],[.24,'#2fabc7'],[.62,'#2267a6'],[.84,'#1d417b'],[1,'#2c2459']],.46,.08,.86)+
  linear('fluke',[[0,'#58fff0'],[.36,'#1bbac1'],[.64,'#236ba9'],[.69,'#20477a'],[1,'#292053']],.38,.8)+
  linear('peach',[[0,'#ffefd4'],[.41,'#fbffff'],[.66,'#b6efec'],[.84,'#6facd1'],[1,'#545680']],.13,1)+
  radial('lagoon',[[0,'#1a1742'],[.5,'#104575'],[.81,'#26dbef'],[.93,'#215588'],[1,'#131630']],.48,.42,.54)+
  radial('heartbeat',[[0,'#fffcda'],[.4,'#ffc23f'],[.73,'#ff623d'],[1,'#770f43']],.49,.52,.48)

const blue='#111335',deep='#132357'
const trunk='M-111 -57 C-54 -118 43 -145 140 -124 C199 -112 239 -91 252 -57 C261 -36 262 -21 260 -7 Q265 5 255 25 C236 72 166 112 83 116 C12 120 -71 89 -117 53 Q-151 -7 -111 -57Z'
const smile='M120 43 C142 55 178 56 212 42 Q248 27 260 -7'
const pale=smile+' L288 4 Q238 150 64 152 L-139 93 L-132 51 Q-57 34 17 54 Q101 78 120 43Z'
const sparks=(()=>{
  const r=stream(315559)
  return range(97,i=>({x:-142+r()*412,y:r()*164-108,r:.53+2.25*r()**2,n:i}))
})()
type State={yaw?:number,dive?:number,bank?:number,curl?:number,look?:number,kind?:string,lids?:number}
export function pup(t:number,opt:State={}){
  const c=at(t),name=opt.kind??'pup'
  const awake=ease(t,729,748)
  const blinkNow=blink(t,762,805,866,959,1047,1085,1162,1284,1341,1407)
  const rest=ease(t,1362,1367)-ease(t,1376,1385)
  const open=awake*(1-Math.max(rest,blinkNow,clamp(opt.lids??0)))
  const beat=.53+.47*Math.sin(t*.211)+.29*pulse(t,748,4,12)
  const chase=1+1.3*pulse(t,1081,48,121)
  const a=t*.109+3.42*ease(t,1044,1099)
  const wag=Math.sin(a),wave=Math.cos(a+.34)
  const curl=opt.curl??(1-ease(t,1042,1080))
  const roll=opt.bank??8*wave
  const yaw=opt.yaw??c([660,4],[732,7],[762,15],[815,8],[996,18],[1074,2],[1110,-9],[1309,17],[1412,1])
  const nose=opt.dive??(-9-4.21*Math.sin(a*.541))
  const up=turn([0,1,0],[1,0,0],roll)
  const P=(q:V):P=>{
    const v:V=[q[0],dot(q,up),-q[1]*up[2]+q[2]*up[1]]
    const p=turn(turn(v,Y,yaw),Z,nose)
    return [p[0],p[1]]
  }
  const body:Map2=(x,y)=>P([x,y,0])
  const side=(x:number,y:number,e=0)=>P([x,y,e+94*Math.sqrt(clamp(1-((x-69)/198)**2-((y+6)/119)**2))])
  const h=(d:string,f:string,s?:string,w=0,alpha=1)=>path(remap(d,side),f,s,w,alpha)
  const line=(d:string,f:string,w:number,alpha=1)=>stroke(remap(d,side),f,w,alpha)
  const center=(u:number):V=>[-78-142*u+37*u**3*curl,
    -6*u-(101*curl+48*wag)*u**2+18*Math.sin(a-u*4)*u,16*wave*u**1.7]
  const tail=(u:number,d:number,z=0):P=>{
    const b=center(u),e=center(u+.001)
    const angle=Math.atan2(b[1]-e[1],b[0]-e[0])/rad
    return P(add(b,turn([0,d*(17+62*(1-u)**1.92),z],Z,angle)))
  }
  const flank=(d:number)=>range(26,i=>tail(i/25,d))
  const hinge=center(1)
  const lobes=(sg:number)=>{
    const angle=-17*sg+18*wag+34*curl-6
    const map=(x:number,y:number)=>P(add(hinge,turn([x,y*sg,sg*x*.319],Z,angle)))
    const skin=(d:string,f:string,s?:string,w=0)=>path(remap(d,map),f,s,w)
    return skin('M7 3 C-38 -27 -90 -2 -123 48 Q-92 37 -65 45 Q-14 66 8 11Z','@fluke',blue,4.7)
      +skin('M-114 43 Q-83 21 -53 27 Q-21 33 3 11 Q-24 46 -66 31 Q-81 30 -114 43Z',gold)
      +skin('M-105 34 Q-69 -2 -21 5 Q-75 6 -105 34Z',ice)
      +stroke(remap('M-104 41 Q-69 34 -54 43 Q-11 49 0 21',map),glint,2.3)
  }
  const tailSkin=band(flank(1),flank(-1))
  const peduncle=lobes(-1)+lobes(1)+path(tailSkin,'@fluke',ink,4)+
    path(band(flank(.22),flank(.9)),deep)+path(band(flank(.7),flank(1)),'@peach',blue,1.6)+
    stroke(curve(flank(-.12)),leaf,4.2)+stroke(curve(flank(-.61)),ice,2.2)+
    repeat(3,i=>{
      const u=.55+.146*i
      return path(band([tail(u,-1),tail(u-.037,0),tail(u,1)],[tail(u+.049,-1),tail(u+.012,0),tail(u+.049,1)]),gold,blue,1.6)
    })+jewel(...P(hinge),15.6,beat)
  const fin=(s:number)=>{
    const b:V=[48+s*4,49,s*82]
    const swing=24+s*8+wave*27*chase+14*curl
    const wing=(x:number,y:number)=>P(add(b,turn([x,y,s*x*.265],Z,swing)))
    const inlay=(d:string,f:string,s?:string,w=0)=>path(remap(d,wing),f,s,w)
    return inlay('M-23 0 Q-32 20 -27 47 C-23 79 16 114 33 117 Q28 97 38 73 Q50 37 19 0Z','@fluke',blue,4)
      +inlay('M-24 23 Q-17 68 22 98 Q-11 54 -4 20Z',deep)
      +inlay('M-19 18 Q-21 64 28 109 Q-3 70 -12 15Z',gold)
      +inlay('M15 10 Q28 46 18 74 Q41 43 18 10Z',ice)
      +stroke(remap('M10 24Q14 57 22 83',wing),glint,2.1)
      +jewel(...P(b),17.5,beat)
  }
  const outline=remap(trunk,body)
  const face=mask(name+'-skin',outline,
    h('M-173 -77Q-101 18 -18 -36Q90 -99 149 -77Q214 -62 272 -99L294 70L-161 73Z',deep)
    +h('M-122 -97Q-103 -30 -20 -55Q103 -109 168 -92Q199 -87 237 -99Q210 -75 150 -82C78 -92 31 -52 -27 -40Q-87 -28 -122 -53Z',ice,undefined,0,.75)
    +h('M-42 -82C4 -137 116 -123 172 -111Q108 -118 51 -100Q4 -81 -42 -82Z',lightBlue)
    +h('M-114 18Q-63 -16 -28 14Q38 58 121 12Q156 -6 183 3Q136 1 114 24C29 91 -77 0 -117 30Z','#2d6393')
    +h('M-134 -6Q-75 -37 -20 -10Q-83 -29 -108 7Z',gold)
    +sparks.map(s=>{
      const p=side(s.x,s.y),o=.74+.26*Math.sin(s.n+t*.104)
      return s.n%14?round(...p,s.r,s.n%4?ice:glint,undefined,0,o):star(...p,s.r*4.7,glint,o)
    }).join('')
    +h(pale,'@peach',blue,2.7)+mask(name+'-belly',remap(pale,side),
        repeat(13,i=>{
          const x=229-i*16
          return line('M'+pt(x,26)+' Q'+pt(x-12,86)+' '+pt(x-72,135),'#486087',1.78,.83)
        })+h('M-110 73 Q118 167 245 53 Q153 157 -70 111Z','#765283',undefined,0,.47))
    +h('M100 -17 Q149 -61 196 -29 Q229 -14 267 -48 Q247 7 191 -12 L139 -18Z','@tide')
    +h('M78 -21 Q140 -74 196 -49 C230 -34 249 -56 265 -74 Q257 -37 220 -35 C168 -32 164 -75 78 -21Z',gold,ink,1.5)
    +line('M114 -44Q145 -59 175 -52',glint,2.2)
    +h('M98 31 Q108 24 123 36 T151 34 Q139 48 120 38 Q105 30 98 31Z',coral)
    +line(smile,blue,3.7)+line('M117 47Q120 42 129 41',blue,2.1)
    +repeat(5,i=>round(...side(218+i*8,-6+i%2*7),1.6,glint)))
  const shell=path(outline,'@tide')+face+stroke(outline,blue,4)
  const heartAt=side(-26,-7)
  const dial=round(0,1,54,blue)+round(0,0,50.5,edge,blue,2.4)+rim(46,gold,5.7)
    +round(0,0,40,'@case',blue,1.5)+shove(0,0,wheel(34,19,6,t*2.4,gold,ink,1.37),0,1,.74)
    +round(0,0,27,'@heartbeat',ink,2.4)+rim(24,gold,1.6)
    +repeat(12,i=>rotate(i*30,round(0,-38,i%3===0?2.2:1.24,i%3?ice:glint)))
    +round(0,0,52+17*beat,'@blaze',undefined,0,.53+.29*beat)+star(0,0,23+beat*7,snow)
    +stroke(arc(46,-81,15),snow,2)+stroke(arc(44,114,197),'#ff9e43',1.7)
  const eyeAt=side(159,1,7)
  const gaze=opt.look??c([716,6],[753,-8],[775,-4],[807,-8],[1002,-9],[1068,5],[1128,8],[1276,11],[1380,6])
  const e=round(0,0,34,edge,blue,3)+rim(30,leaf,4)+round(0,0,27.6,'@lagoon',blue,2)+
    round(.58*gaze,-2.4,21.23,blue)+stroke(arc(23,101,249),ice,2.74)+
    oval(-9,-12,9,6.9,'#fffef6')+round(8,-6,3.1,ice)+star(12,10,5.51,glint)
  const eye=shove(...eyeAt,shove(0,0,e,0,1,1,Math.max(.037,open))+
    path('M-37 3Q-12 '+(-5-63*open)+' 23 '+(-5-21*open)+' Q34 '+(-3-12*open)+' 41 '+(-11-8*open)+
      ' Q33 '+(2-6*open)+' 25 '+(1-17*open)+' Q-6 '+(12-68*open)+' -37 3Z',blue)
    +stroke('M-32 -38 Q-7 -54 16 -43',leaf,2.7,.98),nose-7,1)
  const vent=shove(...P([48,-120,9]),oval(0,0,31,8,blue)+oval(-1,-2,28,6,gold)
    +oval(2,-3,21,4,deep)+stroke('M-20 0Q0 5 18 1',snow,1.8),nose-3)
  return group('star calf',fin(-1)+peduncle+shell+vent+
    shove(...heartAt,dial,nose,.964,1,1)+eye+fin(1))
}
