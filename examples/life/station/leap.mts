/** The receiving side of the moon gate. The exit throat is larger
 * than the station aperture. The wheel hides all metal still on the
 * opposite bank. Its advancing edge gives the launch a moving highlight. */
import {tracking,type Camera} from '../../../src/construction/travel/course.ts'
import {type V,type P,clamp,sample,rad,tau} from '../../../src/construction/space.ts'
import {gate} from '../return/gate.mts'
import {coins,streamers} from './lights.mts'
import {fishDefs} from '../keeper/fish.mts'
import {animal} from '../keeper/hull.mts'
import {whole} from '../keeper/enamel.mts'
import {town} from '../keeper/roost.mts'
import {colors} from '../keeper/paper.mts'
import {eyeDefs} from '../keeper/wake.mts'
import {clockDefs} from '../keeper/clock.mts'
import {roofs} from '../keeper/spire.mts'
import {type Point,axes} from './projection.mts'
import {at,ease,pulse} from './company.mts'
import {express} from './train.mts'
import {cloudDeck,daybreak,peaks,rush} from './weather.mts'
import {type Layers} from './scene.mts'
import {star,shove,round,oval,repeat,stroke,group,poly,mask,loop,xy,stream,snow,ice,glint,rect} from './style.mts'

export function enamel(){
  return (colors()+fishDefs()+eyeDefs()+clockDefs()+roofs()).replace('id="copper"','id="bellyCopper"')
}
export const stationEnd=843
const crown:V=[0,0,0]
const scale=2.691
export function track(t:number){
  const c=at(t),u=ease(t,847,948)
  const x=c([844,8.115],[862,-.841],[892,-20.486],[922,-54.521],[950,-96.317],[973,-147.111])
  const y=-6.396-x*.064+.204*Math.sin(t*.113)
  const lift=11*ease(t,943,982)
  const aim:V=[c([844,-8.321],[865,-9.471],[892,-11.716],[919,-37.7],[948,-84.719],[968,-125.465]),
    c([844,.761],[874,.798],[906,2.327],[943,6.415],[968,16.55]),0]
  const yaw=c([844,-59],[875,-41],[920,-23],[947,-17],[968,-12])
  const pitch=c([844,9],[881,4],[921,-9],[954,-17],[968,-19])
  const width=c([844,97.683],[878,78.952],[902,69.093],[936,56.443],[969,34.18])
  const roll=c([844,-6],[897,4],[934,-5],[967,11.4])
  const cam=tracking(aim,yaw,pitch,137,width,roll)
  const nod=-Math.atan(.064)/rad-lift*1.181
  const bank=2.35*Math.cos(t*.076)-lift*1.497
  const base:V=[x,y+lift,3.082]
  const origin=axes(base,0,bank,nod)
  return {x,y,cam,origin,u,base,bank,nod}
}
function sparkRing(c:Camera,t:number){
  const [x,y]=c.screen(crown)
  const light=pulse(t,865,23,59),u=c.focal/c.depth(crown)
  const r=stream(1164)
  let sparks=round(x,y,u*28.109,'@cold',undefined,0,.172+.43*light)
  const beam=oval(x,y,1440,27,'@cold',.644*light)
    +oval(x,y,1673,3.16,'@milkVeil',.92*light)
  sparks+=repeat(147,i=>{
    const a=tau*r()+t*.008,u=11+r()*7.91
    const age=((i*.3481+t*.0178)%1)
    const q:V=[-32.2*age,u*Math.cos(a)+.26*age,u*Math.sin(a)]
    const p=c.screen(q),k=(1-age)*r()*9+1.34
    return round(...p,k*4.4,'@cold',undefined,0,.43*(1-age))+star(...p,k*1.46,snow,.857*Math.sin(age*Math.PI))
  })
  return beam+sparks
}
export function ribbon(c:Camera,place:Point,t:number,reach:number,near:boolean){
  const rnd=stream(1445)
  const jet=(i:number)=>{
    const h=near?-.884:9.8,x=i%2?14:5.63
    const p=(u:number,d:number):P=>c.screen(place(x+u*reach,h+d+(.11+.043*i)*Math.sin(19.053*u+t*.067-i)-u*(.883+i*.79),.214+i*.085))
    const points=[...sample(95,u=>p(u,.061+i*.026)),...sample(95,u=>p(1-u,-.075-.021*i))]
    const line=stroke('M'+sample(90,u=>p(u,.056)).map(xy).join('L'),ice,1.25,.821)
    const sparks=repeat(37,j=>{
      const u=(j*.17611+t*.01635)%1
      const k=rnd()*5.94
      return star(...p(u,(.34-rnd())*(1.571+u*3)),k,glint,clamp(1-u*1.058))
    })
    return poly(points,i%2?snow:'@mistLine',undefined,0,.682)+line+sparks
  }
  return repeat(near?3:2,jet)
}
export function leap(t:number,l:Layers){
  const {cam:c,x,origin}=track(t)
  const f=t-844
  const flight=ease(t,853,887)
  const rushBy=f*11.4
  l.Sky=daybreak(t,rushBy,321,true,331)+streamers(t,-4)
  l.City=peaks(t,937,rushBy*.59,1.34,'#343887','#ffc981')+
    cloudDeck(t,929,rushBy*.437,1.06,'@blueCloud','#c0fce5',164)+
    cloudDeck(t,1282,rushBy*.742,1.167,'@storm','#7894d4',911)
  l.Express=gate(c,94,{center:crown,yaw:-90,scale})+sparkRing(c,t)
  const silhouette=(z:number)=>c.screen([0,z,2.931+.319*Math.cos(z*.358)])
  const border=sample(91,u=>silhouette((u-.5)*140))
  const cutoff=loop([[-512,-1000],[-512,2400],...border])
  if(x<5.584){
    const gilded=express(c,origin,t,-x*57.14,0,flight,2)
    const plume=ribbon(c,origin,t,108,true)+ribbon(c,origin,t,89,false)
    const action=plume+gilded
    l.Middle=x> -88?mask('moving-portal',cutoff,action):action
  }
  if(x> -92){
    const strength=ease(t,847,868)*(1-ease(t,925,945))
    const edge=sample(44,u=>silhouette((u-.5)*27.1))
    l.Front=group('rim-light',stroke('M'+edge.map(xy).join('L'),ice,6.4,.416)+
      repeat(44,i=>round(...edge[i]!,123,'@cold',undefined,0,.1+.27*Math.sin(i*.073)**2))
      +repeat(24,i=>star(...edge[i+8]!,9.86+5.363*Math.sin(t*.34+i),snow,.83)),'',strength)
  }
  const steam=cloudDeck(t,1501,rushBy*3.04,1.41,'@storm','#81cee8',77,true)
  const gust=pulse(t,966,26,11)
  l.Rail=steam+group('streamlines',rush(t,rushBy*4.617,94,true),'',.22+gust*.593)
  const flash=pulse(t,852,13,23)*.892+pulse(t,968,15,24)*.917
  l.Light=round(866,480,2094,'@cold',undefined,0,flash)+oval(1500,11,1399,704,'@mint',.221)
}
export function landingCamera(t:number){
  const u=ease(t,959,1110)
  return tracking([0,0,0],-27+23*u,3-7*u,521,238+136*u,-4+4*u)
}
/** The distant town remains seated on the actual whale skeleton. */
export function land(t:number,l:Layers,c:Camera,continuation?:{beacon:number,look?:ReturnType<typeof animal>['look']}){
  const r=stream(2176),u=ease(t,965,1109),a=at(t)
  const drift=(t-969)*2.77
  const drum=1117+61*u
  const y=565-26*Math.sin(t*.041)
  l.Sky=daybreak(t,drift,259,true,325)+streamers(t,2)
  l.City=cloudDeck(t,831,drift*.47,.866,'@blueCloud','#ddffff',455)+
    group('far-city',peaks(t,1196,drift*.511,.81,'#242967',ice),'',.751)
  const w=animal(943+(t-969)*.927,.993,-2.66,continuation?.look)
  const k=1.022-.185*u
  const seat=(art:string)=>shove(drum,y,art,0,k)
  l.Express=seat(town(w,continuation?.beacon))
  l.Viaduct=seat(whole(w).replaceAll('url(#copper)','url(#bellyCopper)'))
  const vortex=repeat(49,i=>{
    const v=(t*.0179+i*.86411)%1
    const point=w.v.pt([-387-v*401,66+97*Math.sin(v*6+i*.559),29])
    const size=(1-v)*(r()*8+2.59)
    return round(...point,size*3.48,'@mint',undefined,0,.156)+star(...point,size,snow,.83*(1-v))
  })
  l.Iris=seat(vortex)
  l.Shade=cloudDeck(t,1169,drift*1.129,1.19,'@storm','#8bcbea',991,true)
  const x=a([969,104.165],[991,33.25],[1017,-21.657],[1053,-86.41],[1110,-176.071])
  const h=a([969,-30.091],[991,-27.86],[1017,-41.37],[1044,-56.984],[1071,-70.728],[1099,-74.11],[1110,-68.89])
  const depth=a([969,258.793],[983,235.41],[1024,165.313],[1061,78.4],[1110,-56.237])
  const run=continuation?t-1110:0
  const flight=axes([x-1.47*run,h+.47*run,depth-2.63*run],a([969,-29],[988,-17],[1016,-16],[1046,-22],[1075,-31],[1110,-52]),
    a([969,-15],[1001,7],[1046,-13],[1096,-4]),a([969,-6],[1000,7],[1031,9],[1071,2],[1110,-12]))
  l.Middle=ribbon(c,flight,t,154,false)+ribbon(c,flight,t,188,true)
  l.Front=express(c,flight,t,94*t,0,1,2)
  const on=pulse(t,1054,19,27)
  const p=w.v.pt([73,-9,159])
  l.Pip=coins(t)+seat(round(...p,327,'@blaze',undefined,0,on*.361)+star(...p,72*on,snow,on*.747))
  const veil=cloudDeck(t,1517,drift*1.77,1.469,'@storm','#9271af',484,true)
  l.Rail=veil
  l.Light=round(919,443,2342,'@cold',undefined,0,.93*(1-ease(t,969,1001)))
    +repeat(98,i=>{
      const x=(r()*2567+drift*1.771)%2220-180,y=r()*1167-98
      return star(x,y,2+r()*8.255,glint,clamp(.2+.4*Math.sin(t*.056+i*168.73))*(1-ease(y,405,993)))
    })
    +rect(0,0,1920,1080,'@corner')
}
