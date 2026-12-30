/** The sprung signal arm turns about a vertical spindle above Sena.
 * Positive z is toward the platform. The lamp stays on its own rail. */
import {type V,rad} from '../../../src/construction/space.ts'
import {tracking} from '../../../src/construction/travel/course.ts'
import {plant} from '../../../src/construction/performance/feet.ts'
import {block,cast,loose,arc,motion,placement,at,blink,ease,pulse,type FaceKey} from '../station/company.mts'
import {study} from './score.mts'

export type Swing=ReturnType<typeof swing>
export function swing(t:number){
  const n=t-study.first,steady=t>study.last
  const lamp=pendulum(n)
  const body=stance(n,steady)
  const left=arc(-9+3*Math.sin(n*.051),27,.271,.116,5,.312)
  const actor=loose(body,left,glove(n))
  const sena=cast(body,actor,expression(n))
  const camera=lens(n,steady)
  return {sena,lamp,camera,t,steady}
}

export function pendulum(n:number){
  const theta=at(n)([-8,102],[11,88],[36,18],[71,-87],[94,-130],[106,-128],
    [126,-92],[164,25],[190,76],[208,87],[236,70])
  const elevation=at(n)([0,.23],[37,.049],[73,.117],[98,.187],[133,.078],[166,.04],[210,.12],[240,.17])
  const radius=1.115,angle=theta*rad
  const center:V=[radius*Math.sin(angle),7.016+elevation,.077+radius*Math.cos(angle)]
  return {center,angle}
}

function stance(n:number,steady:boolean){
  const k=at(n),breath=Math.cos(n*.076),lean=pulse(n,93,46,57)
  const yaw=k([0,-13],[24,3],[43,8],[68,-12],[97,-23],[128,-21],[159,-3],
    [180,2],[200,-6],[231,-13],[300,-16],[315,-2],[350,8],[370,3],[390,-4])
  const nod=k([1,7],[35,-1],[63,-5],[99,-8],[133,-4],[172,5],[190,2],[210,-2],
    [301,1],[330,-6],[348,2],[357,-2],[378,1])
  const pad=(s:number)=>({start:plant(.538*s,.174*s,9*s),steps:[]})
  const walk={left:pad(1),right:pad(-1)}
  const place=placement([-.05*lean+.017*breath,0,-.114*lean],0)
  const tilt=k([0,-3],[40,1],[92,5],[160,-2],[209,-4],[300,2],[350,-3],[382,0])
  return block({who:'sena',t:n,place,walk,height:4.153-.037*lean+.009*breath,
    pelvis:[0,.53,-.69],ribs:[yaw*.326,1.531*breath-lean*2.6,tilt*.36],head:[yaw,nod,tilt],
    phase:n*.024,air:steady?.376:.24,flutter:.184+.137*breath})
}

const faces:FaceKey[]=[
  [1,'worry',.645,.08],[18,'hush',.632,.038],[37,'alarm',.634,.178],
  [61,'question',.637,.145],[93,'question',.897,.25],[118,'hush',.872,.094],
  [145,'hush',.932,.014],[171,'question',.567,.157],[200,'alarm',.554,.255],
  [216,'question',.714,.191],[296,'question',.586,.184],[331,'wry',.882,.074],
  [348,'smile',.709,.117],[365,'hush',.89,.003],[386,'wry',.633,.011]
]

function expression(n:number){
  const k=at(n)
  const focus:V=[k([0,-2],[11,1.6],[26,2.7],[43,-.5],[63,-5],[117,-4],[143,-2.38],[159,.1],
    [174,2.1],[188,-2.9],[298,-3],[311,2.4],[346,2],[359,-1.6],[390,-3]),
    k([0,6.55],[25,7.34],[65,7.61],[105,7.79],[160,7.18],[185,6.64],[210,7.43],[300,7.6],[335,6.71],[380,7.42]),5.2]
  return {time:n,keys:faces,focus,levelGaze:true,blink:blink(n,8,42,133,186,316,349),eyeTravel:.336}
}

function glove(n:number){
  return motion(n,[[0,7,61,.283,.093,7,.475],[54,11,75,.361,-.147,11,.503],
    [103,17,96,.357,-.183,17,.437],[141,19,99,.426,-.092,19,.33],
    [155,27,108,.462,-.12,22,.232],[172,51,124,.458,-.191,34,.143],
    [187,61,119,.442,-.279,47,.05],[195,60,119,.435,-.253,49,.035],
    [213,53,122,.384,-.21,42,.096],
    [298,28,112,.312,-.381,22,.238],[321,48,119,.437,-.116,39,.131],
    [339,62,111,.736,.18,112,-.095],[369,52,112,.739,.043,116,-.071],[390,47,109,.632,.062,38,.012]])
}

function lens(n:number,steady:boolean){
  if(steady)return tracking([-.474,6.637,.39],-23+8*ease(n,286,410),-3,16,4.592,2.37)
  const u=ease(n,-17,229)
  const x=at(n)([0,.08],[41,-.084],[81,-.323],[117,-.281],[151,-.116],[212,-.35])
  return tracking([x,6.909-.104*u,.15],22.5+5.5*u,1.5-4.682*u,17.4,3.933-.386*u,-1.838+2.46*u)
}
