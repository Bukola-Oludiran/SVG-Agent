/** Leave the school in sunlight. Drop with the train into the shadow of the cloud. */
import {type P} from '../../../src/construction/space.ts'
import {tracking} from '../../../src/construction/travel/course.ts'
import {axes} from '../station/projection.mts'
import {at,ease,pulse} from '../station/company.mts'
import {cloudDeck,peaks,rush} from '../station/weather.mts'
import {enamel,ribbon} from '../station/leap.mts'
import {express} from '../station/train.mts'
import {shove,group,rect,round,oval,glint,ice} from '../station/style.mts'
import {animal} from '../keeper/hull.mts'
import {town} from '../keeper/roost.mts'
import {whole} from '../keeper/enamel.mts'
import {pup} from '../lantern/calf.mts'
import {blank,frame,type Layers} from '../lantern/stage.mts'
import {afterglow,spindrift,day,expanse,kingfisher,towardSun,motes} from '../lantern/sky.mts'
import {range as previous} from '../lantern/shots.mts'

const first=previous.end
export const landfall=219
export const outsidePart=(t:number)=>t<109?'flight':'descent'

export function outside(t:number){
  if(t===1)return expanse(first)
  if(outsidePart(t)==='flight')return crossing(t)
  return train(t)
}

function whale(l:Layers,n:number){
  const k=at(n),a=119+n
  const x=k([-16,821],[0,826.423],[23,908],[65,1277],[115,1814])
  const y=k([-13,537],[0,530.93],[23,515],[57,394],[117,239])
  const z=k([0,.889],[28,.846],[68,.592],[114,.334])
  const pitch=k([-23,-8.1],[0,-6.595],[21,-.3],[60,-14],[100,-5.9])
  const gaze={x:8-12*ease(n,26,61),y:-1,size:.858-.836*pulse(n,37,6,9)}
  const w=animal(1287+.914*a,1,-1.93+8*Math.sin(.042*a),gaze,
    {pitch,roll:2.48+3.1*Math.sin(.051*a)})
  l.Deck=shove(x,y,town(w,1),0,z)
  l.Shadows=shove(x,y,whole(w).replaceAll('url(#copper)','url(#bellyCopper)'),0,z)
}

function calf(l:Layers,n:number){
  const k=at(n),t=first+n
  const x=k([-16,1530],[0,1596.874],[30,1676],[62,1794],[103,2132])
  const y=k([-16,573],[0,527.284],[21,413],[42,496],[84,275],[111,250])
  const size=k([0,.496062],[32,.449],[65,.367],[112,.278])
  const dive=k([-11,-31],[0,-24.184],[23,6],[43,-8],[64,-33],[88,-15],[115,-5])
  const yaw=k([0,9],[27,4],[49,26],[98,8])
  const bank=3.56*Math.sin((119+n)*.1)+13*pulse(n,59,21,25)
  l.Middle=spindrift(t,x,y,size,dive)+round(x,y,size*337,'@cold',undefined,0,.926)
  l.Front=shove(x,y,pup(t,{yaw,bank,dive}),0,size)
}

function crossing(t:number){
  const n=t-1,h=first+n,a=119+n,k=at(n)
  const c=tracking([0,0,0],-3,6,741,384)
  const sky=afterglow(h,1661-1.3*a,474-1.24*a,174,-3.997*a,62-167*ease(n,26,115))
  const l=blank()
  l.Sky=sky.sky
  l.Distance=sky.tiers
  whale(l,n)
  calf(l,n)
  l.Flight=towardSun(h)
  const high=k([0,1742],[43,1216],[79,868],[106,447],[114,270])
  l.Wind=sky.edge+cloudDeck(h,high,7.4*n,1.54,'@nectar','#fff9aa',728,true)
  l.Light=motes(h)+round(1491,287,474,'@blaze',undefined,0,.73*pulse(n,42,27,26))
  return frame(l,c,[],enamel()+day())
}

function pass(t:number){
  const k=at(t),u=t-109
  const c=tracking([0,0,0],-6,6,248,k([104,141],[139,113],[180,76],[222,34]),k([108,-8],[169,3],[222,-7]))
  const p=axes([k([101,42],[127,19],[161,-6],[189,-16],[223,-45]),
    k([106,9],[132,.6],[164,-8],[184,-5],[225,-4]),.071*u],
    k([108,24],[146,43],[180,21],[220,3]),
    k([108,9],[156,6],[198,-2],[222,-7]),k([106,-3],[158,8],[220,4]))
  return {c,p}
}

function transit(t:number){
  const k=at(t)
  const p:P=[k([98,1164],[139,703],[172,352],[198,214],[221,-562]),
    k([99,179],[129,331],[171,396],[194,311],[212,116],[227,-245])]
  const size=k([109,85],[139,113],[174,154],[214,239])
  return kingfisher(346+t,...p,size,k([107,11],[162,3],[189,-2],[218,4]),3)
}

function train(t:number){
  const l=blank(),h=first+t,u=t-109,drift=u*9
  const {c,p}=pass(t)
  const air=afterglow(h,1214-u*3.2,82-u*2.34,168,drift,-104-u*2.53)
  l.Sky=air.sky
  l.Distance=air.tiers+peaks(h,964-u*3.618,drift,.85,'#52235c',glint)
  l.Deck=air.edge+cloudDeck(h,1047-u*3.3,1.26*drift,1.34,'@dusk',glint,563,true)
  l.Shadows=ribbon(c,p,t,193,false)+ribbon(c,p,t,194,true)
  l.Hoist=express(c,p,h,53*h,0,1,4)
  l.Flight=transit(t)
  l.Wind=cloudDeck(h,1454-u*2.14,2*drift,1.183,'@storm',ice,1535,true)
  l.Light=group('falling-air',rush(h,drift*5.1,-5*u,true),'',.314)+
    oval(861,78,1314,332,'@blaze',.61*(1-ease(t,109,166)))+
    rect(0,0,1920,1080,'@corner')
  return frame(l,c,[],enamel()+day())
}
