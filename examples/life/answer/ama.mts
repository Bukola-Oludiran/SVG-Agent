import {type V,add,clamp,rotate} from '../../../src/construction/space.ts'
import {type HandSpec} from '../../../src/construction/handoff/hand.ts'
import {spin,axes,apply,change} from '../../../src/construction/handoff/geometry.ts'
import {type Step,footAt} from '../../../src/construction/winding/step.ts'
import {windSupport,between} from '../../../src/construction/winding/grip.ts'
import {plantedPalm,spreadHand} from '../../../src/construction/winding/brace.ts'
import {wield} from '../../../src/construction/winding/reach.ts'
import {ease} from '../../../src/construction/winding/spring.ts'
import {stand} from '../../../src/construction/response/stage.ts'
import {shot} from '../poses.mts'
import {perch,steps} from '../wind/score.mts'
import {beat,free} from './timeline.mts'
import type {View} from './oru.mts'
const moveRight=.479
const pivot:Step={...steps.right,start:steps.right.stop,stop:{under:[-.414+moveRight,0,.05],yaw:-32},
  lift:189,leave:200,land:219,settle:225,push:14,rise:.187,strike:5,sideways:-.145}
const follow:Step={...steps.left,start:steps.left.stop,stop:{under:[.783+moveRight,0,.23],yaw:6},
  lift:223,leave:231,land:249,settle:254,rise:.182,push:13,strike:5,sideways:.076}

export function ama(t:number,view:View){
  const k=beat(t)
  const root:V=[
    k([1,-.117],[27,-.141],[73,-.075],[91,-.12],[102,-.186],[140,-.168],[178,-.052],[200,.132],[209,.1],[226,-.162],
      [238,-.145],[253,.126],[269,.216],[291,.108],[321,.215],[357,.157],[380,.094],[417,.214],[447,.181],[480,.22],[511,.128],[549,.204],[577,.157],[600,.141])+moveRight*ease(t,192,247),
    k([1,3.747],[36,3.707],[69,3.772],[94,3.769],[106,3.669],[127,3.741],[186,3.758],[200,3.684],[209,3.705],
      [225,3.622],[239,3.696],[250,3.667],[274,3.742],[305,3.737],[332,3.763],[360,3.663],[379,3.731],[420,3.76],[437,3.713],
      [462,3.748],[542,3.767],[555,3.692],[567,3.775],[590,3.729],[600,3.746]),
    k([1,.071],[87,.063],[121,.082],[179,.093],[213,-.052],[229,.091],[241,.163],[270,.175],[321,.12],[364,.272],[389,.187],[426,.135],[511,.208],[557,.233],[600,.183])]
  const pelvis:V=[k([1,72],[63,74],[102,70],[178,71],[207,48],[218,32],[238,11],[251,-2],[274,-14],[367,-21],[427,-14],[510,-21],[578,-15]),
    k([1,0],[98,-2],[164,1],[200,3],[226,7],[264,3],[309,0],[358,4],[400,1],[505,1],[552,3],[587,1]),
    k([1,0],[176,-2],[202,3],[212,0],[236,-3],[265,3],[340,0],[490,3],[565,-1])]
  const ribs:V=[
    k([1,-11],[60,-7],[111,-13],[154,-5],[189,-10],[208,-16],[237,-21],[258,-15],[332,-12],[368,-7],[391,-16],[434,-18],[463,-14],[510,-17],[553,-5],[600,-13]),
    k([1,-1],[24,1],[39,-1],[74,3],[88,4],[103,-4],[132,-1],[193,-3],[212,-6],[239,1],[282,-2],[324,1],[359,6],[379,3],[414,-3],[433,0],[457,-2],[488,2],[551,5],[570,-4],[600,1]),
    k([1,-2],[46,1],[72,-3],[91,-4],[105,4],[127,0],[206,3],[219,-2],[252,2],[321,0],[361,7],[403,1],[428,-4],[452,1],[482,4],[548,-2],[581,3])]
  const head:V=[
    k([1,57.52],[51,58],[70,51],[83,56],[96,62],[113,57],[148,64],[180,58],[191,61],[203,50],[218,14],
      [236,-36],[249,-49],[269,-44],[289,-50],[309,-46],[330,-40],[353,-39],[366,-46],[392,-41],[406,-44],[423,-48],[454,-46],[485,-51],[511,-41],[551,-37],[567,-41],[600,-42]),
    k([1,-14.45],[31,-8],[57,-7],[76,-11],[89,-8],[98,-14],[107,-18],[132,-8],[170,-13],[184,-5],[198,-17],
      [212,-29],[218,-31],[234,-22],[252,-11],[284,-6],[309,-11],[334,-9],[351,-4],[363,7],[378,2],[400,4],[419,-1],[431,5],[440,1],[459,1],[484,-4],[503,4],[527,5],[546,2],[555,6],[570,-2],[600,2]),
    k([1,-4.7],[14,-3],[41,4],[60,0],[80,-7],[106,6],[132,1],[177,4],[203,9],[218,4],[241,-4],[276,3],[325,5],[360,-2],[380,6],[401,9],[423,3],[448,-5],[475,4],[516,9],[554,11],[577,5],[600,6])]
  const feet={left:footAt(follow,t),right:footAt(pivot,t)}
  const job=shot('ama',22,0,{...view,stroke:.87,scarf:'none',seat:'none',prop:'none'})
  const stance=stand(job,{root,pelvis,ribs,feet,spread:4},head)
  // The bow never leaves the three bearing pads on the right hand.
  const chest=change(spin(ribs),p=>rotate(p,pelvis))
  const center=add(stance.job.pose.points.waist!,apply(chest,[
    k([1,-.18],[96,-.19],[148,-.133],[194,-.242],[229,-.193],[263,-.037],[371,-.14],[460,-.048],[543,-.093],[600,-.068]),
    k([1,1.882],[56,1.84],[89,1.768],[102,1.936],[178,1.729],[201,1.483],[228,1.2],[256,1.045],[323,1.19],[359,1.184],[400,1.291],[414,1.41],[433,1.523],[459,1.23],[485,1.124],[529,1.191],[552,1.226],[563,1.293],[600,1.157])-.662,
    k([1,1.27],[94,1.323],[143,1.232],[192,1.352],[234,1.289],[276,1.11],[348,1.178],[414,1.146],[471,1.045],[548,1.088])+.147]))
  const basis=change(spin([
    k([1,-33],[90,-41],[127,-35],[186,-44],[204,-51],[221,-39],[244,-36],[281,-31],[324,-32],[361,-34],[394,-33],[420,-43],[447,-35],[480,-27],[542,-35],[559,-38],[573,-32],[600,-34]),
    k([1,-26],[74,-30],[104,-21],[154,-27],[210,-18],[257,-23],[355,-18],[401,-24],[494,-19],[560,-26]),
    k([1,4],[77,7],[108,3],[166,4],[197,4],[215,-4],[241,-16],[305,-14],[380,-18],[441,-10],[475,-13],[537,-7],[600,-9])
  ]),p=>apply(chest,p))
  const pad=plantedPalm(perch)
  // The fingertips lift toward the mouth just after the impact.
  // The heel follows. Let the hand open on the exhale, then soften.
  const gasp=k([312,0],[344,.052],[354,.192],[372,.89],[387,1],[402,.96],[418,.774],[432,.518],[458,0],
    [491,.085],[517,.191],[538,.043],[556,.123],[580,.022],[600,0])
  const squeeze=k([172,.29],[213,.013],[239,.272],[275,.693],[326,.357],[357,.068],
    [393,.481],[412,.319],[435,.007],[462,.631],[486,.54],[513,.384],[552,.651],[585,.165],[600,.371])
  const loose:HandSpec={...pad.spec,cup:.246+.21*squeeze,tension:.133+.224*gasp,
    thumb:[23+23*squeeze,43+3*gasp,21+9*squeeze,9+6*squeeze],
    fingers:[[8,12,16,8],[1,16,20,11],[-5,21,22,11],[-11,24,25,16]].map(([s,a,b,c],i)=>
      [s!*(1-.723*squeeze),a!+squeeze*(12+i*4),b!+squeeze*(14+6*i),c!+squeeze*(9+i)]) as HandSpec['fingers']}
  const release=ease(t,free,192)
  const high=k([195,0],[226,.45],[247,.65],[281,.41],[314,.72],[351,.96],[361,1],[391,.98],[419,.903],[489,.83],[521,.958],[579,.901])
  const rising={wrist:[1.486,5.276,-.297] as V,basis:axes(21,12,146)}
  const later={wrist:add(root,apply(chest,[1.032-.224*high,1.015+.64*high,.899-.22*high])),
    basis:change(axes(119+33*high,5+40*high,122-22*high),p=>apply(chest,p))}
  const cheek={wrist:add(stance.job.pose.points.head!,[.075,-.811,.811]),
    basis:axes(182,55,108)}
  const left=t<=free?pad:{...between(between(pad,rising,release),between(later,cheek,gasp),ease(t,190,238)),spec:spreadHand(pad.spec,loose,release)}
  const brace=t<=free?{height:perch[1],load:clamp(k([1,.077],[43,.114],[90,.15],[106,.249],[145,.127],[free,0]))}:undefined
  const grip=windSupport({center,basis,share:1,bearing:0,resistance:0,open:0,cradle:0,left,brace})
  const actor=wield(stance.job,grip)
  return {...actor,stance,brace,t}
}
