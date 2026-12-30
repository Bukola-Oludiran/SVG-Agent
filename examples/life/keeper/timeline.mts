/** The Last Minute of Night. A row is the same instant in all levels. */
import {z} from 'zod'
import {tracking} from '../../../src/construction/travel/course.ts'
import {road} from '../passage/route.mts'
import {framing as runner} from '../passage/score.mts'
import {oru,ama,level,anchor,start} from './crossing.mts'
import {beat,ease,pulse,soft} from './paper.mts'
export const fps=30,frames=1080
export const shots=[
  ['door',1,70,'Through the moon gate'],
  ['arrival',71,150,'The last step'],
  ['roofs',151,210,'Above the clouds'],
  ['reveal',211,306,'The sleeping city'],
  ['jam',307,390,'One minute short'],
  ['answer',391,465,'Ama has an idea'],
  ['offer',466,520,'The brass key'],
  ['whistle',521,596,'Oru calls'],
  ['spark',597,672,'A gift of light'],
  ['flight',673,738,'Out over the roofs'],
  ['unlock',739,800,'Six at last'],
  ['eye',801,866,'She sees them'],
  ['fountain',867,937,'The fountain'],
  ['laugh',938,1002,'A little sunlight'],
  ['morning',1003,1080,'The city swims east']
] as const
export type Shot=typeof shots[number][0]
export const shotAt=(t:number)=>{
  if(!(t>=1&&t<=frames))throw Error('Choose a row from 1 to '+frames)
  return shots.find(([,i,j])=>t>=i&&t<j+1)!
}
const selectable=shots.slice(1).map(s=>s[0]) as [Shot,...Shot[]]
export const recipe=z.object({
  only:z.array(z.enum(selectable)).min(1).max(selectable.length).refine(a=>new Set(a).size===a.length,'Select each shot once').optional(),
  format:z.literal('six-keeper/v1').default('six-keeper/v1'),
  orbit:z.number().finite().min(-13).max(13).default(0),
  lift:z.number().finite().min(-6).max(7).default(0),
  tide:z.number().finite().min(.54).max(1.32).default(1),
  yaw:z.number().finite().min(-8).max(8).default(0),
  wing:z.number().finite().min(-18).max(18).default(0),
  shoal:z.number().int().min(6).max(48).default(32)
}).strict()
export type Take=z.input<typeof recipe>
export type Control=z.output<typeof recipe>
export const alternate:Take={orbit:-9,lift:4,tide:1.18,yaw:6,wing:-12,shoal:22}
export function settingsFor(edit:Take,id:Shot){
  const active=recipe.parse(edit)
  return id==='door'||(active.only&&!active.only.includes(id))?recipe.parse({}):active
}
export const second:Control=recipe.parse({only:['answer','offer','whistle','spark'],orbit:11.8,lift:-5,wing:13})
export const previous=runner(750)
export function frameAt(t:number,edit:Take={}){
  const k=beat(t),cut=shotAt(t),[id,i,j,title]=cut
  const d=settingsFor(edit,id),w=t+start,u=(t-i)/(j-i)
  // Keep all marks in the same set. The bridge leads onto a landing
  // under the eye of the city. Look just above the actors in the wide.
  const climb=oru.run.sAt(Math.min(115,t)),walk=ama.run.sAt(Math.min(124,t))
  type Glass=[s:number,x:number,y:number,angle:number,elevation:number,distance:number,width:number,roll:number]
  const lens=():Glass=>{
    switch(id){
      case 'door':return [climb+k([1,3.25],[34,3.91],[51,3.247],[70,-1.65]),
        k([1,-.29],[24,.214],[51,.223],[70,.071]),k([1,7.93],[28,6.88],[58,5.24],[70,5.49]),
        k([1,175],[35,181],[63,179.65],[70,180]),k([1,7.4],[36,4.35],[54,-1.32],[70,-.71]),
        k([1,49],[31,39.57],[56,19.86],[70,15]),k([1,41.48],[20,35.734],[41,22.34],[58,15.687],[70,12.065]),k([1,0],[46,-2.1],[70,.41])]
      case 'arrival':return [(climb+walk)/2+.352+ease(t,104,133)*.514,
        k([71,-.25],[112,.28],[150,.017]),k([71,3.865],[95,3.811],[109,4.153],[124,5.59],[140,6.08],[150,6.197]),
        k([71,16],[99,12.28],[150,-7])+d.orbit*ease(t,71,141),k([71,5],[109,-4],[150,-8.94])+d.lift*ease(t,91,144),
        k([71,32],[105,25],[150,16]),k([71,16.94],[98,15.816],[112,14.57],[134,7.5],[150,6.39]),k([71,1],[96,-1],[150,0])]
      case 'reveal':case 'morning':{
        const last=id==='morning',z=ease(t,i-9,j+8)
        return [anchor+.44,last?-8.248-1.559*z:8.297+1.408*z,last?7.227+1.335*z:7.401+1.461*z,
          (last?203-7*z:156+7*z)+d.orbit*.56,(last?4.15+1.27*z:7.4-4.16*z)+d.lift*.22,42+11*z,last?25+7*z:25.016+7.46*z,0]
      }
      case 'answer':return [anchor+.82,.013,k([391,6.218],[413,6.232],[438,6.154],[465,6.089]),
        k([391,13],[412,8.937],[465,-5])+d.orbit,-1.842+4.197*u+d.lift,18-2.267*u,7.032-.643*u,-.698+u]
      case 'whistle':return [anchor+.94,-1.047,k([521,6.753],[545,6.795],[576,6.786],[596,6.894]),
        -18+8*u+d.orbit,3.748-4.99*u+d.lift,15.6,2.934-.53*ease(t,523,582),0]
      case 'offer':case 'spark':{
        const gift=id==='spark',x=gift?.205:.296
        return [anchor+1.246,x+(gift?.03-.238*u:.081*u),
          gift?6.37+.062*u:k([466,6.122],[494,6.426],[520,6.454]),
          (gift?-14.81+7*u:-24.48+11*u)+d.orbit,(gift?-.91-1.357*u:8.14-6.37*u)+d.lift,16.828,
          gift?4.647-.611*soft(t,600,629,640,657):4.782+.189*u,gift?-1.48+u:1.37-1.61*u]
      }
      case 'laugh':return [anchor+.78,.103,6.314-.074*pulse(t,963,11,17),-10.89+19.653*u+d.orbit,
        -5.79+6.142*u+d.lift,16.43,6.32-.478*u,-1.036+2*u]
      default:return [anchor,0,5.9,0,0,30,12,0]
    }
  }
  const [s,x,height,angle,vertical,distance,width,roll]=lens(),here=road(s,x,level+height)
  const camera=tracking(here.p,here.yaw+angle,vertical,distance,width,roll)
  return {cut,id,title,i,j,t,u,w,d,x,height,s,here,camera,width,angle,vertical,roll}
}
export type Frame=ReturnType<typeof frameAt>
export const involves=(id:Shot)=>['door','arrival','reveal','answer','offer','whistle','spark','laugh','morning'].includes(id)
export const foreground=(id:Shot)=>['offer','whistle','spark','answer','laugh'].includes(id)
export const departing=(id:Shot)=>id==='reveal'||id==='morning'
export function inBridge(f:Frame){
  const {t,s,w,x,height,camera,width,angle}=f
  return {...previous,t:t+749,s,w,angle,x,height,level,camera,width}
}
