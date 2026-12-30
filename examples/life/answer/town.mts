/** Six districts along the canal. Window coordinates and the river are
 * stable in one drawing. The six bands of lamps wake up in succession. */
import {path,rect,round,oval,group,shove,repeat,stream,stroke,pt,star,
  type P,linear,radial,milk,tau} from '../wind/ink.mts'
import {clamp,lerp} from '../../../src/construction/space.ts'
import {ease} from '../../../src/construction/winding/spring.ts'
import type {Frame} from './score.mts'
import {bells} from './timeline.mts'
export const delta=(a:string,b:string,t:number)=>'#'+[1,3,5].map(i=>Math.round(
  lerp(parseInt(a.slice(i,i+2),16),parseInt(b.slice(i,i+2),16),clamp(t))).toString(16).padStart(2,'0')).join('')
const tea='#ffda84'
export const reflections=()=>linear('tide',[[0,'#614f83'],[.33,'#376090'],[.94,'#162947'],[1,'#101935']])
  +radial('wake-lamp',[[0,'#fff9b5'],[.132,'#ffca58',.846],[.31,'#ff773e',.51],[.73,'#fa603c',.073],[1,'#c24440',0]])
  +radial('waterbeam',[[0,'#ffe499',.88],[.337,'#e6947f',.47],[1,'#f56987',0]])
  +linear('opal',[[0,'#fcc274'],[.372,'#fb8055'],[1,'#912d55']])

const shape=(a:P[])=>'M'+a.map(p=>pt(...p)).join('L')+'Z'
function tower(width:number,h:number,kind:number,color:string,gilt:string){
  const w=width*.49
  const peak=kind===2?1.561:kind===4?1.901:1
  const y=-h
  const wall=rect(-w-.85,y,2*w+1.7,h+22,color)
  const lip=rect(-w-2,y-1.917,2*w+4,4,color)
  if(kind===0)return wall+rect(-.7*w,y-11,.62*w,12,color)+lip
  if(kind===1||kind===6){
    const a=kind===1?.678:1.083
    const dome='M'+pt(-w,y)+'C'+pt(-w*1.391,y-w*a)+' '+pt(-w*.257,y-w*a)+' '+pt(0,y-w*1.387*a)
      +'C'+pt(w*.251,y-w*a)+' '+pt(w*1.391,y-w*a)+' '+pt(w,y)+'Z'
    return wall+path(dome,color)+lip+stroke('M'+pt(0,y-w*1.387*a)+'v-15',color,1.72)
      +round(0,y-w*1.387*a-13,2.11,gilt)
  }
  if(kind===2||kind===4||kind===7){
    const p=-w*peak
    return wall+lip+shove(0,y,path(shape([[-w-1,0],[-w*.724,p*.193],[-w*.551,p*.637],[-w*.23,p*.77],[0,p*1.81],
      [w*.23,p*.77],[w*.551,p*.637],[w*.724,p*.193],[w+1,0]]),color)
      +stroke('M'+pt(0,p*1.67)+'v-23m-6 10h12',color,1.273)+round(0,p*1.67-23,1.732,gilt))
  }
  return wall+path(shape([[-w-3,y+1],[0,y-w*.854],[w+3,y+1]]),color)
    +rect(w*.495,y-w*.883,w*.205,w*.843,color)
}
function quarter(seed:number,z:number,depth:number,colour:string,lights:number,night:number){
  const rnd=stream(seed)
  let x=-320,street='',shine=''
  for(let i=0;x<2240;i++){
    const w=(22+49*rnd())*depth
    const h=(31+127*rnd())*depth
    const type=Math.floor(rnd()*9)
    const gild=type%2?milk:'#ffd5ae'
    const u=x+w*.5
    street+=shove(u,0,tower(w,h,type,colour,gild))
    if(type===6||type===1){
      const y=-h-w*(type===6?.766:.461)-14
      shine+=round(u,y,14,'@wake-lamp',undefined,0,.42)+round(u,y,2.64,'#fff0b7')
    }
    let panes='',warm=''
    const cols=Math.max(1,Math.floor(w/11))
    for(let col=0;col<cols;col++)for(let row=0;row<8;row++){
      const left=x+w*(col+.5)/cols,top=-h+6+row*14
      if(top>-5||rnd()>.62)continue
      const r=1.44+1.043*rnd(),a=.48+.468*rnd()
      panes+=rect(left-r,top,r*1.786,r*2.766,col%4?tea:'#ff9b76',undefined,0,r*.72,a)
      if(rnd()<.39)warm+=round(left,top,6+r*4,'@wake-lamp',undefined,0,a*.526)
    }
    shine+=panes+warm
    x+=w-.614
  }
  return group('quay-'+z,street+group('lamps',shine,'',.042+lights*(.53+.41*night)))
}
function spire(x:number,y:number,s:number,c:string,lamp:number,t:number){
  const mast=path('M-22 10V-128H-29V-138L-23 -149V-165Q-23 -196 -7 -209L0 -248L7 -209 Q24 -196 23 -165V-149L29 -138V-128H22V10Z',c)
    +rect(-26,-104,52,6,c)+rect(-27,-64,54,6,c)
    +stroke('M0 -227V-268 M-9 -255H9',c,2.17)
  const windows=repeat(5,i=>shove((i-2)*8.04,-152,
    path('M-1.951 0V-16C-1.951 -22 1.951 -22 1.951 -16V0Z',tea)))
  const gleam=.72+.28*Math.cos(t*.044+x)
  const lampwork=round(0,-268,27,'@candle',undefined,0,gleam)+star(0,-268,5.88,milk,gleam)
    +round(0,-163,54,'@wake-lamp',undefined,0,.345)+windows
    +repeat(4,i=>shove(0,-86+i*18,rect(-8,-4,3,8,tea)+rect(-2,-4,3,8,tea)+rect(4,-4,3,8,tea)))
  return shove(x,y,mast+group('lighthouse',lampwork,'',.139+lamp*.86),0,s)
}

function bridge(t:number,c:string,lamps:number){
  const source=repeat(17,i=>shove(156*i,0,
    path('M-1 -3H157V112H145V59C145 -4 11 -4 11 59V112H-1Z',c)
    +rect(-4,-24,8,29,c)+stroke('M-1 -5H157 M-1 -12H157',c,2.64)
    +repeat(11,j=>rect(j*14,-12,2,12,c))))
  const lights=repeat(17,i=>{
    const q=.88+.12*Math.cos(t*.066+i)
    const x=156*i
    return round(x,-26,25,'@wake-lamp',undefined,0,.828*q)
      +round(x,-26,4,'#fff9b8')+star(x,-26,7,milk,.74*q)
      +oval(x,54,19,85,'@waterbeam',.44*q)
      +repeat(9,j=>oval(x+Math.cos(j*.514+t*.034)*2,17+j*8.483,2+Math.cos(t*.047+i+j)**2*9,1.089,tea,.373*q))
  })
  return source+group('bridge-light',lights,'',.192+.804*lamps)
}
function tide(f:Frame,x:number,night:number){
  const {t}=f,rnd=stream(314)
  const sea=rect(-10,0,1940,420,'@river')+rect(-10,0,1940,420,'@tide',undefined,0,0,night)
  const gleam=oval(x,57,377,238,'@waterbeam',.8)
  return sea+gleam+repeat(126,i=>{
    const v=rnd(),r=rnd()
    const xx=x+Math.sin(t*.048+tau*r)*7+(r-.5)*(v*655+159)
    return oval(xx,4+v*169,1+rnd()*24,.77+1.66*rnd(),i%4?milk:'#ffa472',.17+.338*rnd())
  })
}
export function town(f:Frame,cx:number,y:number,night:number,near:boolean){
  const {azimuth,t}=f
  const k=(near?1.167:1.016)*(.935+clamp((9.81-f.width)/10)*.32)
  const dx=azimuth*4.847-(f.cx+1.51)*24.8
  const awaken=(i:number)=>ease(t,bells[i]!+2,bells[i]!+36)
  const c=[delta('#c16e78','#544b80',night),delta('#94536e','#343a70',night),
    delta('#78415a','#252d58',night),delta('#583558','#182147',night),delta('#382449','#101536',night)]
  const row=(i:number,weight:number,z:number,x=0)=>shove(dx*(.39+.214*i)+x,z,
    quarter(717+i*36,i,weight,c[i]!,awaken(i+(i>=2?1:0)),night))
  const city=row(0,.786,11)+spire(261+dx*.724,0,.89,c[0]!,awaken(0),t)
    +spire(1398+dx*.724,0,.819,c[0]!,awaken(0),t)
    +row(1,.68,7,-55)+spire(441+dx*.841,7,.737,c[1]!,awaken(1),t)+spire(1795+dx*.841,6,.87,c[1]!,awaken(1),t)
  const water=tide(f,cx,night)+shove(-231+dx,-6,bridge(t,c[2]!,awaken(2)))
  const banks=row(2,.609,164)+row(3,.827,236,67)+spire(855+dx*1.175,238,1.08,c[3]!,awaken(4),t)
    +row(4,1.05,358,-53)+rect(-9,362,1938,396,c[4]!)
  return shove(0,y,city+water+banks,0,1,1,k)
}
