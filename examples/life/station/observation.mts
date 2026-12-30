/** Look in from just beyond the prow, through two different rows of
 * glass. The opposite mullions are 6.5 units behind the outer sill. */
import {type Camera} from '../../../src/construction/travel/course.ts'
import {sample} from '../../../src/construction/space.ts'
import {jig,axes} from './projection.mts'
import {bolt,badge,spindle,wing} from './metalwork.mts'
import {daybreak} from './weather.mts'
import {type P,loop,stroke,round,shove,glint,navy,brass,coal,gilt,ice,snow,path,mask,oval,group,repeat,star,
  pt,rect} from './style.mts'
import {ease,pulse} from './company.mts'

export function interior(c:Camera,t:number){
  const u=ease(t,779,853)
  const q=jig(c,axes([0,0,-4.17]))
  let s=daybreak(t,(t-781)*2.779,393,true)
  s+=q.slab(-11,-2,11,3.822,0,'@rafter',coal,.065)
   +q.slab(-11,3.799,11,3.943,.07,brass,navy,.06)+q.slab(-11,3.174,11,3.409,.07,'@indigo')
  for(const x of [-6.962,-2.213,2.213,6.962]){
    const support=[[-.27,9],[-.163,8],[-.139,5],[-.26,3.727],[.26,3.727],[.139,5],[.163,8],[.27,9]]
    s+=q.part(support.map(([a,h])=>[x+a!,h!,0]),'@rafter',navy,.05)
      +q.slab(x-.057,3.811,x+.057,8.891,.059,'@ramp',navy,.036)
      +q.line(x-.025,3.811,.059,x-.018,8.87,.059,glint,.026)
    s+=q.face(x,7.819,.118,badge(true),.647)
  }
  s+=q.slab(-11,8.215,11,12,0,'@jet')+q.slab(-11,8.107,11,8.301,.049,brass,navy,.052)
    +q.slab(-11,7.903,11,7.992,.038,brass,navy,.032)
  for(let i=0;i<3;i++){
    const x=(i-1)*4.543
    s+=q.part([[x-2.26,8.192,.062],[x-.73,8.133,.062],[x-2.184,7.076,.062]],'@copper',navy,.035)
    s+=q.part([[x+2.26,8.192,.062],[x+.73,8.133,.062],[x+2.184,7.076,.062]],'@copper',navy,.035)
    s+=q.line(x-2.159,7.133,.07,x-1.02,7.997,.07,brass,.064)+q.line(x+2.159,7.133,.07,x+1.02,7.997,.07,brass,.064)
  }
  return s+rect(-16,-16,1952,1112,'#421434',undefined,0,0,.131)+round(875+873*u,331,975,'@milkVeil',undefined,0,.221)
}
export function glass(c:Camera,t:number){
  const v=jig(c,axes([0,0,2.33]))
  const outline=(distance:number,depth=0)=>{
    const a=5.828+distance,b=3.692-distance,h=8.479+distance
    const cap=(u:number)=>h-.28*u**2-.942*u**10
    const foot=(u:number)=>b+.166*u**6
    return [...sample(76,u=>v.p(a*(2*u-1),cap(2*u-1),depth)),
      ...sample(54,u=>v.p(a*(1-2*u),foot(1-2*u),depth))]
  }
  const edge=(d:number,z:number,color:string,w:number)=>stroke(loop(outline(d,z)),color,w,1)
  const hull=(r:number,z:number,color:string)=>{
    const points:P[]=[[-262,-262],[2182,-262],[2182,1342],[-262,1342]]
    return path(loop(points)+loop(outline(r,z).reverse()),color)
  }
  const z=0
  const speed=ease(t,781,845)
  const stripe=repeat(6,i=>{
    const x=((i*1109+speed*2178+5100)%3900)-720
    const w=i%2?103:19
    const p=(u:number,h:number)=>pt(x+u-.383*h,h)
    return path('M'+p(0,-372)+'L'+p(w,-372)+'L'+p(w,1292)+'L'+p(0,1292)+'Z',snow,undefined,0,i%2?.064:.141)
  })
  let s=mask('outer-glass',loop(outline(0,z)),stripe+oval(1011,831,1117,284,'@cold',.118))
  s+=hull(-.063,-.048,'@rafter')+hull(-.011,.043,'@ramp')
    +hull(.088,.062,navy)+hull(.142,.138,'@warmStrip')+hull(.219,.153,'@lacquer')
    +hull(.449,.172,'@goldLeaf')+hull(.509,.195,'@fuselage')
  s+=edge(0,.032,snow,2.76)+edge(.072,.059,coal,3.117)+edge(.316,.154,ice,2.494)
    +edge(.53,.201,navy,5.491)+edge(.632,.212,'@brass',3.117)
  for(const dx of [-1,1]){
    s+=v.face(6.289*dx,5.026,.209,badge(),.816)
    s+=v.slab(6.764*dx,0,6.884*dx,11,.075,'@ramp',navy,.039)
      +v.slab(6.932*dx,0,7.01*dx,11,.078,'@graticule',navy,.022)
    for(let i=1;i<5;i++)s+=v.face(dx*(1.914+i*.766),3.372+.153*(i/5)**6,.193,bolt(7))
  }
  const annulus=wing(t,9)+shove(0,0,wing(t,9),0,-1,1,1)+spindle(63+t*.798,true)
  const crest=v.face(0,3.022,.206,annulus,.866)
  const strike=pulse(t,834,7,6)
  const [x,y]=v.p(0,3.022,.232)
  s+=oval(x,y,1083,9.67,'@blaze',strike)+star(x,y,123*strike,glint,.94)
  s+=repeat(2,j=>v.part([[-11,2.868-.219*j,.139],[11,2.868-.219*j,.139],[11,2.946-.219*j,.139],[-11,2.946-.219*j,.139]],gilt,coal,.018))
  return group('observation-window',s+crest)
}
