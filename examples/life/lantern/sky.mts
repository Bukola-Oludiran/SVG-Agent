/** The tower light, the express and the school of six. The first frame
 * continues the previous camera, swim cycle and all twelve drawing layers.
 * Seat the beacon on the spire until it breaks free. */
import {type P,type V,sub,clamp,lerp2,range,rad} from '../../../src/construction/space.ts'
import {tracking,onPlatform,type Camera} from '../../../src/construction/travel/course.ts'
import {eye} from '../../../src/construction/keeper/leviathan.ts'
import {star,shove,round,oval,repeat,stroke,group,pt,stream,snow,
  ice,glint,rect,linear,rotate,rim,arc} from '../station/style.mts'
import {curve} from '../keeper/paper.mts'
import {at,ease,pulse} from '../station/company.mts'
import {cloudDeck,daybreak,peaks,ringOfDay} from '../station/weather.mts'
import {streamers} from '../station/lights.mts'
import {type Layers as Crossing,levels as crossing} from '../station/scene.mts'
import {land,landingCamera,enamel,ribbon} from '../station/leap.mts'
import {bird,printBird} from '../station/pip.mts'
import {type Point,axes,jig} from '../station/projection.mts'
import {express} from '../station/train.mts'
import {goldfish} from '../keeper/fish.mts'
import {animal,type Whale} from '../keeper/hull.mts'
import {town} from '../keeper/roost.mts'
import {lidAt} from '../keeper/wake.mts'
import {whole} from '../keeper/enamel.mts'
import {pup} from './calf.mts'
import {act,type Frame} from './score.mts'
import {socket} from './motion.mts'
import {lip} from './check.mts'
import {blank,frame,levels,compose,type Credit,type Layers} from './stage.mts'
import {ring,sparkTrail} from './light.mts'

function fixture(w:Whale,x:number,y:number,k:number,p:V=[12,-476,65]):P{
  const a=w.v.pt(p)
  return [x+k*a[0],y+k*a[1]]
}
function address(t:number){
  const h=t+1109
  return fixture(animal(943+(h-969)*.927,.993,-2.66),1178,565-26*Math.sin(h*.041),.837)
}
function first(t:number){
  const l=blank(),h=t+1109,c=landingCamera(h)
  const k=at(t),old=Object.fromEntries(crossing.map(x=>[x,''])) as Crossing
  const look={x:k([1,-4.18],[25,-4.18],[34,-10.7],[66,-9.4]),y:k([1,-1.475],[24,-1.475],[35,-7],[62,4]),
    size:k([1,lidAt(943+(1110-969)*.927).size],[8,.78],[17,.82],[26,.02],[33,.96],[49,1],[80,.779])}
  land(h,old,c,{beacon:1-ease(t,23,32),look})
  for(const [j,b] of levels.entries())l[b]=old[crossing[j]!]!
  const ember=(s:number):P=>{
    if(s<27)return address(s)
    const a=at(s)
    return [a([27,1143.121],[35,1114],[51,909],[71,583],[90,183],[97,42]),
      a([27,151],[36,103],[44,125],[62,424],[74,692],[90,828],[97,844])]
  }
  const [x,y]=address(t),f=pulse(t,25,21,19)
  if(t>1){
    l.Flight+=round(x,y,361,'@blaze',undefined,0,f)+oval(x,y,458,37,'@blaze',f)+star(x,y,104*f,glint,f)
    l.Flight+=ring(x,y,t-23,215,39)+ring(x,y,t-27,137,32,ice)
    if(t>=18)l.Flight+=sparkTrail(t,ember,k([15,16],[26,36],[36,41],[63,52],[89,68]),ease(t,18,28),20)
    const u=ease(t,34,90)
    if(u>0)for(const n of levels)if(n!=='Light')l[n]=shove(-26*u,-91*u,l[n],0,1+.129*u)
  }
  return frame(l,c,[],enamel())
}
function kingfisher(h:number,x:number,y:number,size:number,tilt=0,yaw=0){
  const q=bird(h,[[0,0,0],[0,0,0]])
  const cam=tracking(q.here,yaw,1,71,1920/size,tilt)
  return shove(x-960,y-540,printBird(q,cam))
}
function gust(t:number,dx:number,dy:number,strong=1){
  const p=stream(40749)
  return repeat(111,i=>{
    const s=.26+p()*.739,f=(p()+t*.0121*s)%1
    const x=dx>0?-350+2480*f:2110-2490*f
    const y=p()*1180-80+dy*f*1.14
    return stroke('M'+pt(x,y)+'l'+pt(dx*s,dy*.14*s),i%2?ice:glint,1.3*s,
      strong*(.207+.37*p())*Math.sin(f*Math.PI)**2)
  })
}
export function trainPath(t:number){
  const k=at(t),h=t-91
  const unit=k([91,143],[128,117],[164,74],[187,42])
  const c=tracking([0,0,0],-7,3,268,unit,k([91,-8],[125,1],[173,5],[186,7]))
  const car=axes([k([91,-18],[120,-37],[149,-40],[168,-68],[186,-88]),
    k([91,-32],[123,-21],[147,-19],[168,-12],[186,-5]),-.4*h],
    k([91,-44],[117,-23],[148,-12],[182,15]),k([91,-6],[134,3],[167,4],[184,-4]),
    k([91,-11],[132,-2],[159,5],[175,-4],[187,-6]))
  return {c,car}
}
function pursuit(t:number,f?:Frame){
  const l=blank(),k=at(t),h=t-91
  const trail=(q:number):P=>{
    const a=at(q)
    return [a([64,2514],[88,1676],[110,909],[131,525],[149,403],[168,581],[184,1213],[203,2263]),
      a([64,-341],[88,99],[114,411],[135,467],[149,443],[165,362],[182,312],[199,478])]
  }
  const [x,y]=trail(t),scale=k([91,68],[128,84],[162,104],[186,163])
  const pan=h*12
  l.Sky=daybreak(t,pan,198,true,-136)+streamers(t,-9)
  l.Distance=cloudDeck(t,696,pan*.517,1.12,'@blueCloud','#b7fff4',854)+
    group('high-city',peaks(t,1024,pan*.771,.85,'#292951',ice),'',.621)
  l.Deck=cloudDeck(t,1168,pan*1.422,1.316,'@storm','#aadfee',227,true)
  const {c,car}=trainPath(t)
  l.Shadows=ribbon(c,car,t,147,false)+ribbon(c,car,t,187,true)
  l.Hoist=express(c,car,t,73*t,0,1,2)
  const cast:Credit[]=[]
  saloon(t,c,car,cast,l,f)
  l.Hoist+=gust(t,293,-41,.51)
  l.Flight=round(x,y,scale*4,'@blaze',undefined,0,.74)+sparkTrail(t,trail,scale,1,15)
  const a=at(t)
  l.Flight+=kingfisher(451+h,a([91,2295],[109,1666],[132,1101],[152,889],[163,653],[175,117],[187,-391]),
    a([91,20],[117,289],[135,316],[154,185],[164,77],[175,-72],[191,-108]),
    a([91,107],[124,206],[148,218],[171,284],[189,404]),
    a([91,21],[113,-3],[136,7],[158,13],[176,17],[186,2]),7)
  l.Wind=cloudDeck(t,1433,pan*1.818,1.52,'@storm','#94ddff',387,true)
  l.Light=round(x,y,scale*6,'@flare',undefined,0,.433)+oval(x,y,scale*4.2,scale*.197,'@blaze',.671)+
    rect(0,0,1920,1080,'@corner')
  return frame(l,c,cast,enamel())
}
export function expanse(t:number,f?:Frame){
  if(t<=90)return first(t)
  if(t<=186)return pursuit(t,f)
  if(t>=1231&&t<1321)return swim(t)
  if(t>=1321&&t<=1440)return home(t)
  throw Error('Invalid exterior exposure')
}

const day=()=>linear('apricot',[[0,'#172459'],[.127,'#423a81'],[.268,'#934f91'],[.46,'#ed787b'],
    [.61,'#ffb464'],[.758,'#ffe495'],[.923,'#e79ba1'],[1,'#683876']],.086,.966)+
  linear('nectar',[[0,'#fffcc7'],[.126,'#ffcf8d'],[.399,'#f99088'],[.63,'#b34f83'],[.94,'#654678']])+
  linear('dusk',[[0,'#d85d6c'],[.111,'#8a3c69'],[.454,'#483464'],[.862,'#281d51'],[1,'#14123e']])
function afterglow(t:number,x:number,y:number,r:number,drift:number,high=0){
  const rand=stream(61443)
  const sparks=repeat(481,i=>{
    const x=(rand()*2158+drift*.23+2158)%2158-116,y=Math.pow(rand(),1.41)*852-71
    const strength=(1-ease(y,223,829))*(.391+.408*Math.sin(i+t*.057)**2)
    const s=.77+rand()**3*3.09
    return i%17?round(x,y,s,i%2?glint:ice,undefined,0,strength*.879):
      star(x,y,s*3.4,snow,strength)+round(x,y,36,'@blaze',undefined,0,strength*.684)
  })
  const rimlight=ringOfDay(x,y,t,r)+shove(x,y,
    rotate(t*.065,rim(r*1.263,glint,1.824,.723)+
    repeat(72,i=>rotate(5*i,stroke('M0 '+(-1.29*r)+'V'+(-r*(i%6?1.324:1.411)),glint,i%6?1.03:2.07,.824)+
      (i%6?'':star(0,-1.452*r,8.34,snow)))))+
    stroke(arc(r*1.483,173,315),glint,1.52,.528)+stroke(arc(r*1.52,201,284),glint,.965,.883))
  const flare=oval(x,y-76,r*5.4,r*2.46,'@flare',.769)
  const far=cloudDeck(t,786+high,drift*.634,.69,'@nectar','#ffffcb',69)+
    group('violet-spires',peaks(t,852+high,drift*.703,.491,'#c74d66',glint),'',.621)
  const haze=oval(x,y+135,r*4.928,r*1.629,'@blaze',.737)
  const near=cloudDeck(t,905+high,drift*.971,1.026,'@billow','#fff5c4',891)
  const buildings=peaks(t,1031+high,drift*1.248,1.012,'#4f285d','#ffdb9e')
  const sky=rect(0,-48,1920,1200,'@apricot')+sparks+round(31,254,1117,'@cold',undefined,0,.469)+
    group('aurora',streamers(t+773,-8),'',.603)+flare+rimlight
  const tiers=far+haze+near+buildings+round(x,y,r*2.493,'@blaze',undefined,0,.894)+
    cloudDeck(t,1198+high*.7,drift*1.381,1.233,'@dusk','#ffcf8e',433,true)
  const edge=cloudDeck(t,1477+high*.46,drift*1.918,1.624,'@storm','#ffac94',542,true)
  return {sky,tiers,edge}
}
function school(t:number,f:(s:number,i:number)=>P,scales:number[],frames=7){
  return repeat(6,i=>{
    const path=(h:number)=>f(h,i)
    const s=scales[i]!,[x,y]=path(t),p=i*2.321,q=path(t+1),v=path(t-1)
    const angle=Math.atan2(q[1]-v[1],Math.max(1,q[0]-v[0]))/rad
    const fish=goldfish(t,p,21*Math.sin(p+t*.084))
    const way=curve(range(24,j=>path(t-frames*(1-j/23))))
    return stroke(way,'#fff8a9',7*s,.2)+stroke(way,snow,2.28*s,.811)+
      repeat(11,j=>{
        const u=(i*.413+j*.353+t*.036)%1,[a,b]=path(t-frames*u)
        return star(a,b+u*s*23*Math.sin(j*6.97+t*.1),s*9.7*(1-u),glint,.779)
      })+shove(x,y,round(0,0,149,'@blaze',undefined,0,.808)+fish+star(23,-17,12,glint),angle*.667,s)
  })
}
function spindrift(t:number,x:number,y:number,k:number,pitch:number,strength=1){
  const r=stream(13521),a=t*.109
  const pos=(u:number,j:number):P=>[-196-862*u,26*Math.sin(a-4.71*u)+u*(98+113*Math.sin(a*.489-u*6+j*.5)+51*j)]
  const ribbon=repeat(4,i=>{
    const u=i-1.5
    const d=curve(range(58,j=>pos(j/57,u)))
    return stroke(d,i%2?ice:glint,3.193-i*.518,.413)
  })
  const water=repeat(153,i=>{
    const u=(r()+t*.01117)%1
    const [a,b]=pos(u,(r()-.5)*3.31),s=1+r()**3*8
    const f=clamp(u*7)*(1-u)**1.456
    const q=b+67*(r()-.5)
    return i%4?star(a,q,s,i%2?ice:snow,f)+round(a,q,s*3.75,'@cold',undefined,0,.68*f):
      round(a,q,s*1.385,'none',ice,s*.241,f*.913)
  })
  return shove(x,y,ribbon+water,pitch,k,strength)
}
function swim(t:number){
  const l=blank(),h=t-1231,k=at(t)
  const air=afterglow(t,1471-1.52*h,601-h*1.58,234,-5.14*h,79)
  l.Sky=air.sky
  l.Distance=air.tiers
  const c=tracking([0,0,0],-3,4,360,191+h*1.651,-6+h*.061)
  const flight=axes([-46-h*1.958,-39-h*.68,-h*.93],-42,-11,-14)
  if(t<1299){
    l.Deck=ribbon(c,flight,t,171,true)+express(c,flight,t,231*t,0,1,2)
  }
  const x=k([1211,-85],[1231,391],[1251,773],[1276,981],[1296,1183],[1320,1693],[1331,1994])
  const y=k([1211,1197],[1231,722],[1259,423],[1273,383],[1291,416],[1318,239],[1331,102])
  const z=k([1221,.765],[1247,1.307],[1277,1.783],[1298,1.491],[1330,.638])
  const dive=k([1220,-56],[1248,-31],[1267,-12],[1281,3],[1294,-13],[1310,-25],[1327,-18])
  const bank=k([1220,0],[1244,9],[1266,-9],[1286,-4],[1311,5],[1322,2])
  l.Shadows=group('shear',gust(t,-182,155,.678),'',.583)
  l.Rear=school(t,(s,i)=>{
    const a=s-1231,d=a-5.288*i
    return [441+20.32*d+181*Math.sin(d*.055+i*.146),553-6.473*d-154*Math.sin(d*.066+i*.316)+i*57]
  },[.653,.67,.843,.985,.849,1.216],10)
  l.Middle=spindrift(t,x,y,z,dive,.887)+round(x,y,z*427,'@cold',undefined,0,.694)
  l.Front=shove(x,y,pup(t,{dive,bank,yaw:k([1220,4],[1246,18],[1269,13],[1294,-8],[1324,2])}),0,z)
  l.Wind=air.edge
  l.Light=oval(827,622,1157,41,'@flare',.297)+rect(0,0,1920,1080,'@corner')
  return frame(l,c,[],enamel()+day())
}

/** The calf rests its forehead on the cheek plate. Compute both ends
 * of the returning light on this frame's hull, including its pitch. */
function home(t:number){
  const l=blank(),a=t-1321,k=at(a)
  const g=1-ease(a,24,104)
  const air=afterglow(t,1661-1.3*a,474-1.24*a,174+45*g,-3.997*a,62)
  const c=tracking([0,0,0],-3,6,741,384)
  l.Sky=air.sky
  l.Distance=air.tiers
  const seat=ease(a,8,45)-ease(a,55,91)
  const w=animal(1287+.914*a,1,-1.93+8*Math.sin(.042*a),{
    x:k([0,-9],[29,-11],[49,-4],[83,3],[119,8]),
    y:k([0,1],[14,8],[52,5],[87,10],[116,-1]),
    size:k([0,.83],[19,1],[36,.91],[46,.023],[55,.03],[64,.92],[89,.87],[119,.858])},
    {pitch:k([0,-6.8],[38,2.7],[51,2],[94,-9],[129,-6]),roll:2.48+3.1*Math.sin(.051*a)})
  const x=k([-9,1183],[21,1014],[51,950],[94,816],[129,829])
  const y=k([-5,626],[28,604],[46,621],[72,588],[100,544],[133,527])
  const z=k([0,1.291],[27,1.184],[44,1.132],[70,.934],[107,.889])
  const body=(art:string)=>shove(x,y,art,0,z)
  const [u,v]=fixture(w,x,y,z)
  const shine=ease(a,71,77)
  const [ex,ey]=fixture(w,x,y,z,eye)
  l.Deck=body(town(w,shine))
  l.Shadows=body(whole(w).replaceAll('url(#copper)','url(#bellyCopper)'))
  const chord=pulse(a,74,8,24)
  l.Hoist=round(u,v,346,'@blaze',undefined,0,.857*chord)+oval(u,v,527,47,'@blaze',chord)+
    ring(u,v,a-73,347,37)+ring(u,v,a-76,236,32,snow)+star(u,v,88*chord,snow,chord)+
    round(ex,ey,108,'@blaze',undefined,0,.529*pulse(a,64,4,21))
  const fixed=fixture(w,x,y,z,[419,187,154])
  const roam:P=[k([-12,-24],[3,353],[31,982],[49,1191],[76,1408],[98,1517],[133,1621]),
    k([-9,1038],[8,883],[28,761],[51,824],[79,754],[104,595],[123,514],[137,482])]
  const [cx,cy]=lerp2(roam,fixed,seat)
  const size=z*(.558-.046*seat)-.057*g
  const pitch=k([0,-25],[17,-14],[34,-21],[51,-14],[76,4],[98,-12],[117,-25],[133,-6])
  const glow=pulse(a,47,12,16)
  l.Middle=spindrift(t,cx,cy,size,pitch,.756-.53*seat)+
    round(cx,cy,size*337,'@cold',undefined,0,.926)+round(cx+size*175,cy-75,123,'@blaze',undefined,0,.76*glow)
  l.Front=shove(cx,cy,pup(t,{yaw:9-11*seat,bank:3.56*Math.sin(a*.1),dive:pitch}),0,size)
  // The small flame goes back. The calf stays.
  if(a>=44&&a<86){
    const back=(s:number):P=>{
      const h=at(s)
      return [h([44,cx],[51,cx-9],[64,u+258],[71,u+43],[75,u]),
        h([44,cy],[53,cy-86],[63,v+141],[70,v-8],[75,v])]
    }
    l.Crystal=sparkTrail(a,back,29,(ease(a,44,50)-ease(a,74,83)),8)
  }
  l.Flight=towardSun(t)
  l.Wind=air.edge
  l.Light=motes(t)
  return frame(l,c,[],enamel()+day())
}

export function towardSun(t:number){
  return school(t,(r,i)=>{
    const d=r-1321-4.41*i
    return [84+14.27*d+53*Math.sin(.064*d+i),841-1.224*d+91*Math.sin(.1*d+i*.506)+33*i]
  },[.362,.49,.68,.51,.579,.81],10)
}
export function motes(t:number){
  const a=t-1321
  const p=stream(41879)
  return repeat(197,i=>{
    const u=(p()-a*.00371+1)%1,x=u*2206-114,y=p()*1138-45
    const f=clamp(.489+.45*Math.sin(t*.086+i*2.124))*(.356+.633*ease(y,478,868))
    const d=2.67+p()**3*7.3
    return star(x,y,d,glint,f)+round(x,y,3.2*d,'@blaze',undefined,0,f*.72)
  })+rect(0,0,1920,1080,'@corner')
}

export {fixture,afterglow,spindrift,day,school,kingfisher,gust}

export function balcony(c:Camera,car:Point){
  const origin=car(88.411,0,-3.083)
  return onPlatform(c,origin,[sub(car(89.411,0,-3.083),origin),
    sub(car(88.411,1,-3.083),origin),sub(car(88.411,0,-2.083),origin)])
}
function saloon(t:number,c:Camera,car:Point,cast:Credit[],l:Layers,pose?:Frame){
  const local=balcony(c,car),j=jig(local,axes([0,0,0]))
  if(!j.visible(0,5,0,14))return
  const f=pose??act(t)
  const plate=compose(f,{},{cam:local,balcony:true})
  const {Deck,Hoist,Rear,Middle,Front,Crystal,Shadows}=plate.layers
  cast.push(...plate.cast)
  const dark='#130d31',steel='@lacquer',gold='@brass'
  const deck=j.slab(-10.104,-.823,9,-.051,lip,steel,dark,.083)+
    j.slab(-10.91,-.592,9,-.436,lip,gold)+j.line(-9,0,lip,9,0,lip,glint,.047)
  const structure=repeat(2,i=>{
    const x=i?8.89:-8.89
    return j.slab(x-.169,0,x+.169,10.639,1.51,steel,dark,.07)+
      j.slab(x-.113,0,x-.041,10.686,1.53,gold)+
      j.part([[x,8,1.5],[x*.935,9.424,1.5],[x*.707,10.35,1.5],[x,10.35,1.5]],gold,dark,.072)+
      j.disc(x,10.547,1.699,.347,'@tide',gold,.08)
  })+j.slab(-9.2,10.513,9.212,10.936,1.56,steel,dark,.069)+j.slab(-9.19,10.868,9.181,10.939,1.58,gold)+
    j.slab(socket[0]-1.403,10.375,socket[0]+1.403,11.06,1.583,'@indigo',gold,.06)
  const face=repeat(11,i=>{
    const x=(i-5)*1.727
    return j.slab(x-.084,0,x+.084,2.411,lip,steel,dark,.04)+j.disc(x,2.4,lip,.137,gold,dark,.04)
  })+j.slab(-9,.061,9,.471,lip,'@indigo',dark,.041)+j.line(-9,.403,lip,9,.403,lip,gold,.095)+
    j.slab(-9,2.246,9,2.459,lip,'@railSun',dark,.039)+j.line(-9,2.491,lip,9,2.491,lip,glint,.049)
  l.Hoist+=group('observation car',deck+Deck+Shadows+Hoist)
  l.Rear=Rear
  l.Middle=Middle
  l.Front=Front
  l.Crystal=Crystal+structure+face
}
