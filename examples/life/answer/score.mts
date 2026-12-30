/** On the Sixth Stroke. Scripted marks in world space, in head units.
 * A retime belongs to an actor. A camera belongs to a cut. Neither one
 * controls the clock, another actor's performance or the sound. */
import {type V,mix,dot,add} from '../../../src/construction/space.ts'
import {type Aim,camera} from '../../../src/construction/life/model.ts'
import {type Beat,type FaceKey} from '../../../src/construction/response/acting.ts'
import {ease} from '../../../src/construction/winding/spring.ts'
import {springs} from '../wind/score.mts'
import {dial} from '../wind/dial.mts'
import {pt} from '../wind/ink.mts'
import {ama} from './ama.mts'
import {oru} from './oru.mts'
import {flight} from './flight.mts'
import {beat,blink,lens,type Take,direction} from './timeline.mts'

const bright:FaceKey[]=[
  [1,'hush',.321,.064],[75,'question',.41,.117],[115,'question',.5,.139],[128,'question',.853,.03],
  [143,'wry',.43,0],[154,'hush',.438,.027],[164,'alarm',.61,.213],[173,'hush',.792,.395],
  [183,'hush',.724,.348],[197,'alarm',.965,.55],[217,'alarm',1,.742],[230,'worry',.836,.391],
  [237,'worry',.731,.102],[251,'alarm',.68,.45],[267,'hush',.67,.332],[278,'question',.718,.116],
  [288,'question',.644,.031],[296,'wry',.42,0],[303,'smile',.391,.082],[315,'smile',.569,.193],
  [334,'question',.466,.111],[343,'hush',.631,.148],[350,'hush',.831,.062],[360,'alarm',.701,.454],
  [372,'hush',.689,.376],[380,'question',.361,.232],[398,'smile',.461,.078],[419,'wry',.495,.096],
  [449,'question',.378,.007],[461,'question',.955,.021],[471,'wry',.723,.08],[484,'smile',.96,.395],
  [496,'smile',.892,.26],[506,'hush',.238,.17],[519,'question',.681,.04],[529,'wry',.543,.05],
  [542,'smile',.933,.12],[554,'smile',1,.584],[562,'smile',.983,.432],[570,'smile',.974,.554],
  [581,'smile',.888,.256],[600,'smile',.861,.08]]
const steady:FaceKey[]=[
  [1,'smile',.517,.124],[25,'question',.63,.034],[37,'alarm',.412,.169],[57,'hush',.62,.316],
  [73,'question',.811,.103],[84,'wry',.359,.039],[90,'hush',.365,0],[96,'alarm',.98,.341],
  [104,'alarm',.853,.579],[114,'hush',.71,.414],[138,'smile',.398,.107],[164,'question',.62,0],
  [187,'worry',.33,.213],[195,'alarm',.87,.417],[214,'alarm',1,.66],[227,'alarm',.752,.493],
  [246,'worry',.452,.303],[271,'question',.847,.013],[299,'smile',.283,.117],[328,'worry',.314,.206],
  [346,'hush',.632,.13],[356,'alarm',.55,.244],[364,'hush',.721,.39],[381,'question',.511,.167],
  [391,'hush',.382,.163],[401,'question',.501,.068],[410,'question',.811,.014],[421,'wry',.616,.071],
  [434,'smile',.793,.297],[440,'smile',.94,.452],[450,'smile',.977,.326],[469,'smile',.83,.107],
  [485,'wry',.548,.07],[498,'smile',.661,.164],[511,'question',.402,.062],[529,'smile',.72,.224],
  [547,'smile',.873,.294],[556,'smile',1,.572],[565,'smile',.976,.351],[577,'smile',.935,.416],[600,'smile',.751,.124]]
export type Options={edit?:Take,quality?:Aim['quality'],pass?:Aim['pass'],density?:number,plain?:boolean}
export function framing(t:number,edit:Take={}){
  const {id,view:[a,e,x,y,width]}=lens(t),{data}=direction(edit)
  const azimuth=a+(id==='catch'?data.orbit:0),elevation=e+(id==='catch'?data.height:0)
  const view=camera(azimuth,elevation),normal=camera(a,e)
  const point:V=[-1.636,6.674,1.04]
  const cx=x+(dot(point,view.x)-dot(point,normal.x))
  const cy=y+(dot(point,view.y)-dot(point,normal.y))
  const scale=19.2/width,px=960-100*cx*scale,py=540+100*cy*scale
  const transform='translate('+pt(px,py)+') scale('+scale.toFixed(8)+')'
  const screen=(p:V):[number,number]=>{const [u,v]=view.pt(p);return [px+u*scale,py+v*scale]}
  return {t,id,azimuth,elevation,view,transform,px,py,scale,screen,width,floor:cy-width*.28125-.174,cx,cy}
}
export type Frame=ReturnType<typeof framing>
export function act(t:number,opt:Options={}){
  const {data,response}=direction(opt.edit),frame=framing(t,data)
  const {azimuth,elevation}=frame,view={azimuth,elevation,quality:opt.quality??'detailed',pass:opt.pass??'color'}
  const s=response(t),k=beat(s)
  const o=oru(s,view,data.energy),a=ama(t,view)
  const q=flight(t,o.pads),drive=springs.state(t+539)
  const easeTo=(time:number,x:number,y:number,out:number,end:number)=>ease(time,x,y)-ease(time,out,end)
  const person=(v:typeof a.v)=>add(v.get('head'),v.head.z,.302)
  const check=easeTo(s,278,284,296,301)
  const notice=easeTo(s,452,456,494,498),returnLook=easeTo(t,400,405,488,492)
  const listen=mix(dial,q.eye,ease(s,119,125))
  const drop=k([118,0],[139,-7],[148,6],[156,-2],[164,6],[179,-4],[226,11],[233,-17],
    [241,18],[248,-9],[255,8],[267,-4],[284,6],[309,-5],[331,4],[352,0],[361,-8],[370,12],
    [376,-6],[386,3],[405,0],[470,7],[487,-3],[499,3],[535,0],[545,14],[553,-12],[561,7],[570,-3],[589,1])
  const oBeat:Beat={time:s,keys:bright,lead:'right',drop,blink:blink(s,53,149,233,265,298,358,396,444,506,542,546,575),
    focus:mix(mix(listen,o.pads[1],check),person(a.v),notice)}
  const aBeat:Beat={time:t,keys:steady,lead:'left',blink:blink(t,22,81,135,220,262,307,376,414,498,554,558),
    focus:mix(mix(q.eye,dial,easeTo(t,62,67,78,83)),person(o.v),returnLook)}
  return {t,frame,o,a,q,oBeat,aBeat,drive}
}
export type Action=ReturnType<typeof act>
