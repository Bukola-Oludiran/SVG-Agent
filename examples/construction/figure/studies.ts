import {type ConstructionPlan,type ConstructionItem} from '../../../src/construction'
import {type V,rotate} from '../../../src/construction/space'

type Hand=Extract<ConstructionItem,{type:'hand'}>
type Foot=Extract<ConstructionItem,{type:'foot'}>
export function partStudy(kind:'hand'|'foot',i=0):ConstructionPlan{
  const hand=kind==='hand'
  const turn:V=hand?[0,0,[-52,-63,22][i]!] : [0,0,0]
  const pose:Hand={type:'hand',id:'hand',rotate:turn,cup:.41,side:'left',spread:.89,
    thumb:[25,41,13,11],bends:[[4,6,2],[12,14,4],[23,27,13],[30,38,23]]}
  if(i===1)Object.assign(pose,{spread:.558,thumb:[43,28,19,12],
     bends:[[14,24,8],[31,42,17],[39,59,24],[45,61,26]]})
  if(i===2)pose.grasp={radius:.096}
  const foot:Foot={type:'foot',id:'foot',side:'left',load:i===2?.34:.89,arch:1.095}
  const items:ConstructionItem[]=[hand?pose:foot]
  if(hand&&i===2)items.push({type:'loft',id:'handle',mount:{item:'hand',pin:'grip-axis'},
     sections:[-5.84,5.84].map(x=>({x,low:-1,high:1,halfWidth:1})),
     contours:[-5.258,-4.815,4.815,5.258],around:52,along:7})
  const center:V=hand?(i===2?[0,.314,.105]:[.036,.418,.117]):[0,-.001,.261]
  const azimuth=(hand?[24,142,43]:[-74,-61,53])[i]!
  const elevation=(hand?[12,21,-26]:[9,-53,27])[i]!
  return {items,camera:{projection:'orthographic',azimuth,elevation,target:rotate(center,turn),span:1.62},
     size:1856,weight:.897,ink:'#211e2b',paper:'#ffffff',layers:['ink'],
     spot:{pass:'contour',line:'brush'}}
}
