/** The Zephyr. A flying post train with a bell-shaped nose, a lenticular
 * headlamp, geared pinion wings and a pair of sliding pocket doors.
 * Carriage coordinates are relative to the middle of the landing sill. */
import {type Camera} from '../../../src/construction/travel/course.ts'
import {type V,add,sample,tau,lerp} from '../../../src/construction/space.ts'
import {type Jig,type Point,axes,jig} from './projection.mts'
import {door} from './blocking.mts'
import {travel,half,panel} from './check.mts'
import {ease,pulse} from './company.mts'
import {badge,spindle,wing,dome,louver,bolt} from './metalwork.mts'
import {group,path,repeat,rect,stroke,oval,star,shove,navy,ice,brass,gilt,snow,
  glint,coal,stream,butter} from './style.mts'

const wine='#571a37'
const width=6.164
const halfWidth=width*.5
const room=8.496
const stop=23.64
const low=-.917,high=9.572
const aperture='M-116 209V-78 C-116 -247 116 -247 116 -78L116 209Z'
/** Leaded panes. Entries along the side are separate bays. */
function bay(i:number,t:number,blue=false){
  const light=blue?'@moonGlass':'@litGlass'
  const color=blue?'#a7fffb':glint
  const outline=(k:number,fill:string,edge:string,d:number)=>shove(0,0,path(aperture,fill,edge,d),0,k)
  let s=outline(1.174,navy,coal,2.7)+outline(1.125,brass,navy,2.4)+outline(1.073,'@indigo',snow,1.27)
    +outline(1.013,'@goldLeaf',navy,4)+outline(.961,light,wine,2)
  s+=path('M-107 157L-107 -93 Q-99 -172 -44 -182L-71 101L-96 119L-24 196H-111Z','@rafter',wine,3)
    +path('M107 157L107 -93 Q99 -172 44 -182L71 101L96 119L24 196H111Z','@rafter',wine,3)
    +path('M-41 -162L48 -139L81 -174Q0 -219 -81 -174Z',brass,coal,3.46)
    +path('M-76 -5L61 -149L75 -85L-83 74Z',snow,undefined,0,.37)
    +path('M-51 102L58 -6L85 4L-24 112Z',color,undefined,0,.338)
    +stroke('M-112 77H111M-110 103H110M-110 -71H111M0 -188V-74',navy,8.59)
    +stroke('M-112 75H111M-110 101H110M-110 -73H111M-2 -188V-74',brass,4)
    +shove(0,-74,badge(),0,.338)
  s+=rect(-144,226,288,21,'@warmStrip',navy,3.4,4)
  const fire=.147+.081*Math.sin(i*3.366+t*.043)
  return s+oval(0,-37,171,266,blue?'@cold':'@blaze',fire+.23)
}
function signboard(){
  return path('M-185 -6L-71 -87L-9 -83L0 -107L9 -83L71 -87L185 -6L92 52L0 63L-92 52Z',brass,navy,3.4)
   +path('M-166 -9L0 -68L166 -9L91 43L0 51L-91 43Z','@jet',coal,3.6)
   +path('M-130 -7L-39 -26L-36 -15L-98 -3L-54 8L-40 21Z M130 -7L39 -26L36 -15L98 -3L54 8L40 21Z',gilt)
   +shove(0,-19,badge(),0,1.07)
}
function liftGate(v:Jig,t:number,slide:number,carNo:number){
  const {slab,area,face,part,line}=v
  const w=half,h=room
  const arch=slab(-w,0,w,h,-.81,'@atrium',coal,.141)
  let out=arch
  // A deep, luminous cabin recedes behind the two shutters.
  out+=slab(-w,0,w,h,-.329,'@atrium')+slab(-w,.318,w,7.931,-.312,'@sunroom')
  for(const sign of [-1,1]){
    out+=part([[sign*w,0,0],[sign*w,h,0],[sign*1.31,7.579,-.26],[sign*1.31,.695,-.26]],'@rafter',coal,.036)
    out+=slab(sign*1.353,.695,sign*1.409,7.579,-.26,brass)
  }
  out+=part([[-w,0,.003],[-1.31,.695,-.26],[1.31,.695,-.26],[w,0,.003]],'@warmStrip')
  out+=line(-1.31,.74,-.25,1.31,.74,-.25,snow,.048)
  for(const sign of [-1,1]){
    const a=sign*w*slide,b=a+sign*w
    const x=(a+b)*.5
    const piece=slab(a,0,b,h,.016,'@fuselage',coal,.052)
     +slab(a,.257,b,.319,.019,'@brass')+slab(a,1.925,b,2.084,.018,gilt)
     +slab(a+.003*sign,.02,a+.084*sign,h,.027,'@warmStrip')
     +slab(a+.13*sign,.11,a+.162*sign,h,.026,'@inset')
     +face(x,5.486,.048,bay(sign,t,true),.676)+face(x,2.238,.06,badge(),.854)
     +face(x,1.126,.054,louver(),.799)
     +face(a,-.106+h/2,.084,sign===1?shove(-3,0,spindle(0,true,true),0,.397):'')
    out+=area('sliding-leaf-'+carNo+'-'+(sign+1),[[-w,0,.144],[w,0,.144],[w,h,.144],[-w,h,.144]],piece)
  }
  for(const s of [-1,1]){
    const a=s*w,b=(k:number)=>a+s*k
    out+=slab(a,-.02,b(.32),h+.242,.153,'@indigo',coal,.047)
    out+=slab(b(.058),-.02,b(.171),h+.19,.196,'@ramp',navy,.024)
    out+=line(b(.079),.014,.203,b(.079),h+.197,.203,snow,.018)
    out+=slab(b(.233),.14,b(.272),h,.191,'@fresh')
    for(const k of [1.19,6.76,8.182])out+=face(b(.125),k,.242,bolt(10.5))
    out+=face(b(.112),h-.164,.261,spindle(t*.6,true,true),.307)
  }
  out+=slab(-w-.33,h,w+.33,h+.361,.242,'@warmStrip',navy,.044)
    +face(0,h+.324,.374,signboard(),.936)
  return group('clear-doorway',out)
}
function roof(q:Jig,a:number,b:number){
  const {part,line}=q
  const ends=(x:number,h:number,r=halfWidth):V=>[x,high-.53+Math.sin(h)*1.872,-halfWidth+Math.cos(h)*r]
  const arc=(x:number,k:number,d:number)=>sample(22,t=>ends(x,lerp(k,d,t)))
  let s=part([...arc(a,.032,Math.PI),...arc(b,Math.PI,.032)],'@lacquer',coal,.068)
  const band=(v:number,w:number,color:string)=>part([ends(a,v),ends(a,w),ends(b,w),ends(b,v)],color)
  s+=band(.034,.212,'@jet')+band(.147,.274,gilt)+band(.026,.088,'@brass')+band(.32,1.092,'@lacquer')
     +band(1.196,2.04,'@jet')+band(.881,.916,ice)+band(1.28,1.537,brass)
     +line(a,10.911,-3,b,10.911,-3,snow,.046)
  for(let j=0;j<9;j++){
    const x=a+.04+(b-a-.22)*j/8
    s+=part([...arc(x,.014,2.9),...arc(x+.158,2.9,.014)],brass,navy,.028)
  }
  return s
}
/** Main trucks. The lamps and spoked rotors have separate angular speeds. */
function truck(v:Jig,x:number,phase:number,stretch:boolean){
  const {face,slab,visible,part}=v
  if(!visible(x,-.271,.27,5.41))return ''
  let s=part([[x-3.232,.186,-.52],[x+3.232,.186,-.52],[x+1.341,-1.635,-.52],[x-1.341,-1.635,-.52]],'@iron',coal,.121)
  s+=slab(x-1.7,-1.672,x+1.7,-1.436,-.49,brass,coal,.061)
  s+=face(x,-1.66,-.43,oval(0,0,277,91,'@cold',.744)+oval(0,0,205,7,'@milkVeil',.914))
  for(const u of [-1,1])s+=face(x+u*1.957,-.544,-.116,spindle(phase*1.62,false,true),.654)
  const blades=stretch?wing(-phase*.04,5)+shove(0,0,wing(-phase*.04,5),0,-1,1,1):''
  s+=face(x,.23,.047,blades,.952)+face(x,.162,.351,spindle(phase),1.147)
  return s
}
function side(q:Jig,t:number,phase:number,open:number,coach:number){
  const {part,slab,face,visible,line}=q
  const a=-2.731,b=stop
  let s=part([[a,low,0],[a,high,0],[b,high,0],[b,low,0]],'@fuselage',coal,.087)
  s+=slab(a,low,b,.295,0,'@iron',coal,.043)+slab(a,.351,b,2.151,0,'@jet',navy,.038)
    +slab(a,2.21,b,2.683,0,'@lacquer',navy,.039)+slab(a,2.799,b,7.79,0,'@indigo')
  for(const [i,y] of [low+.07,-.215,.116,.291,1.883,2.11,2.249,2.58,2.749,7.821,8.079,8.805,9.19].entries())
    s+=slab(a,y,b,y+(i%3?.074:.167),.023,i%3===1?'@graticule':gilt,coal,.013)
  s+=line(a,8.282,.012,b,8.282,.012,snow,.032,.7)
  for(let i=5;i>=0;i--){
    const x=4.351+3.417*i
    if(!visible(x,5.21,.11,5.21))continue
    const u=x-1.702
    s+=slab(u-.097,2.641,u+.098,7.827,.067,'@ramp',coal,.037)
      +slab(u-.188,7.569,u+.204,7.839,.069,gilt,navy,.039)
      +face(u,5.416,.107,bolt(11.2))
      +face(x,5.203,.089,bay(i,t,i===1&&coach>0),.939,'bay-'+i)
    s+=face(x,1.12,.122,i%2?badge():louver(),i%2?.868:1.04)
    for(const z of [-1,1])s+=face(x+1.586*z,1.693,.143,bolt(7.128))
  }
  s+=truck(q,19.493,phase+44,true)+truck(q,5.729,phase,true)
  if(visible(0,4.26,0,6.8))s+=liftGate(q,t,open,coach)
  return s
}
/** The front of the bonnet is a ring of swept sections. The circular
 * lamp is mounted in a separate plane facing down the rails. */
function bonnet(v:Jig,t:number,phase:number,flight:number){
  if(!v.visible(-3.457,5.142,-2.167,10.795))return ''
  const {part,cord,face}=v
  const arch=(i:number,r:number):V=>{
    const y=Math.cos(i)*5.912,z=Math.sin(i)*halfWidth
    const round=.814+.177*(y/6)**2
    return [-2.713-r*(1.254+.641*Math.sin(i)**2),4.998+y*(1-r*.097),-halfWidth+z*(r?round:1)]
  }
  let s=''
  const band=(r:number,d:number,color:string,edge?:string,w=0)=>part([...sample(63,u=>arch(u*tau,r)),...sample(63,u=>arch((1-u)*tau,d))],color,edge,w)
  const hemi=(a:number,b:number)=>sample(27,i=>arch(lerp(a,b,i),1))
  s+=part(hemi(0,Math.PI*2),'@fuselage',coal,.09)
  for(let i=22;i>=0;i--){
    const a=(i-4)*Math.PI/18,b=a+Math.PI/18+.006
    s+=part([arch(a,0),arch(a,1),arch(b,1),arch(b,0)],i<4?'@jet':i%2?'@lacquer':'@china',navy,.018)
  }
  s+=band(.912,1,'@warmStrip',navy,.036)+band(.023,.104,brass,navy,.018)
  for(const a of [.302,.756,1.085,2.169,2.426,2.917])s+=cord([arch(a,0),arch(a,1)],snow,.038)
  const head=jig(v.cam,(u,h,z=0)=>v.base(-4.146-z,4.846+h,-halfWidth+u))
  const facing=ease(v.cam.depth(v.base(-2,5,0))-v.cam.depth(v.base(-5,5,0)),0,.347)
  if(facing>0&&head.visible(0,0,.067,4.91)){
    let lamp=head.disc(0,0,.053,2.742,'@brass',coal,.043,1,4.28)
      +head.disc(0,0,.077,2.596,'@fuselage',navy,.07,1,4.061)
      +head.face(0,2.89,.184,badge(),1.27)+head.face(0,-2.94,.084,louver())
      +head.face(0,0,.271,dome(phase*.235),1.371)
    const [x,y]=head.p(0,0,.29),u=head.scale(0,0,.29)
    lamp+=oval(x,y,u*6.41,u*.115,'@blaze',.943)+oval(x,y,u*2.67,u*2.545,'@milkVeil',.608)
      +star(x,y,u*.633,snow,.978)
    s+=group('headlight',lamp,'',facing)
  }
  const down=ease(t,78,109)*(1-flight)
  const rise=12-41*flight-8*Math.sin(.156*t)*flight
  s+=face(-3.486,6.682,-.159,wing(t,rise-15),.88)
  s+=face(-3.547,6.781,-.037,spindle(phase*.433,false,true),.735)
  s+=face(-3.397,2.114,-.19,spindle(phase*.915,false,true),.664)
  const feather=wing(t,rise-23+down*14)
  const top=shove(69,-3,feather,-9,2.67)
    +shove(11,-6,feather,-24,2.073)
    +shove(33,-14,feather,7,1.651)
  s+=face(-1.731,10.054,-3.731,top,.922)
  s+=face(-1.924,9.86,-2,spindle(-phase*.572,true,true),.844)
  return s
}
export function express(c:Camera,at:Point,t:number,phase:number,open:number,flight=0,coaches=0){
  const primary=jig(c,at)
  let art=''
  for(let i=coaches;i>=0;i--){
    const x=i*(stop+3.875)
    const car=i?jig(c,(a,h,z)=>at(a+x,h,z)):primary
    if(!car.visible(9,5,-halfWidth,23.84))continue
    if(i)art+=car.slab(-4.517,1.393,-2.67,8.12,-1.334,'@iron',coal,.14)
    const back=car.part([[-2.712,low,-width],[-2.712,high,-width],[-2.712,high,0],[-2.712,low,0]],'@indigo',coal,.084)
      +car.part([[-2.712,low,-width],[stop,low,-width],[stop,low,0],[-2.712,low,0]],'@jet',coal,.083)
    const cowling=car.part([[stop,low,-width],[stop,high,-width],[stop,high,0],[stop,low,0]],'@china',coal,.068)
    const window=side(car,t,phase+i*61,i?0:open,i)
    const head=i?'':bonnet(car,t,phase,flight)
    const lead=c.depth(car.base(-4.2,5,-2))<c.depth(car.base(stop,5,-2))
    art+=back+cowling+roof(car,-2.731,stop)+(lead?'':head)+window+(lead?head:'')
  }
  return group('zephyr',art)
}
export function approach(t:number):Point{
  const u=travel(t),float=1-ease(t,71,103)
  const heave=.286*float*Math.sin(.113*t)+.00136*u+.166*pulse(t,89,12,9)-.058*pulse(t,99,6,9)
  const base=add(door,[u,heave,0])
  return axes(base,0,0,float*(.834+1.03*Math.sin(.063*t)))
}
export function onTime(c:Camera,t:number){
  if(t<54)return ''
  if((t>=345&&t<=390)||(t>=723&&t<749))return ''
  const at=approach(t)
  const phase=travel(t)*57.14+1.337*Math.min(100,t)+.212*t
  return express(c,at,t,phase,panel(t),0,1)
}
export function step(c:Camera,t:number){
  if(t<93||t>252||c.width<11.26)return ''
  const d=jig(c,axes(door)),{slab,part,line}=d
  const u=ease(t,93,111)
  const r=half+.153,l=u*1.314
  return group('extending-step',
    slab(-r,-.321,r,0,.01,brass,navy,.028)+part([[-r,0,0],[r,0,0],[r,.011,l],[-r,.011,l]],'@ramp',navy,.039)
     +part([[-r,.011,l],[r,.011,l],[r,-.136,l],[-r,-.136,l]],'@jet',coal,.021)
     +line(-r,.012,l,r,.012,l,snow,.036)
     +repeat(17,i=>line(-r+i*.267,.019,.011,-r+i*.267,.019,l,wine,.032,.612)))
}
/** Vapour is made of rings that expand into the slipstream. */
export function vapour(c:Camera,t:number,at=approach(t)){
  if(t<56||t>172)return ''
  const r=stream(76372),v=jig(c,at),speed=1-ease(t,65,121)
  let s=''
  for(let i=0;i<68;i++){
    const u=(r()+(t-52)*.016)%1
    const x=-3.724+24*r()+3*speed*u,y=-1.532+u*.766+1.917*r()**2+.437*Math.sin(11.1*u+i),z=.821+r()*.447
    const [a,b]=v.p(x,y,z),k=v.scale(x,y,z)
    const amount=(.64+r()*.94)*Math.sin(u*Math.PI)**2*ease(t,56,69)*(1-ease(t,109,162))
    s+=oval(a,b,k*(.352+u*1.664),k*(.174+u*.542),i%3?'@cold':'@milkVeil',amount*.722)
    if(i%5===0)s+=star(a,b,k*.063,butter,amount*.833)
  }
  return s
}
