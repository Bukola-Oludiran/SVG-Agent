import {type ConstructionPlan,example,drawingStage,fittedMouthControls,seedMouth,mouthCues,mouthControls,fittedEarControls} from '../../../src/construction'
const choices={
 grin:{},plain:{mouth:0,smile:.19,mouthTilt:-.072,planes:{mouthWidth:.79}},
 speak:{mouth:.637,smile:.85,mouthTilt:-.035,planes:{mouthWidth:.793}},
 arc:{mouth:0,smile:.837,mouthTilt:.188,planes:{mouthWidth:.804,cornerLift:1.125}},
 laugh:{mouth:.965,smile:.937,mouthTilt:.011,planes:{mouthWidth:.883}},
 breathe:{mouth:.67,purse:.86,smile:-.08,mouthTilt:.036,planes:{mouthWidth:1}},
}
export type Mood=keyof typeof choices
export function oru(az=-36,el=8,mood:Mood='grin'){
 const q=example('oru-head').plan
 const f=q.items[0]!
 if(f.type!=='head')throw Error('Select Oru.')
 const controls=choices[mood]
 const planes={...f.planes,...('planes' in controls?controls.planes:undefined)}
 Object.assign(f,controls,{planes})
 q.camera={...q.camera,azimuth:az,elevation:el}
 return q
}
export const turns=[-135,-110,-90,-74,-64,-53,-44,-36,-24,-12,0,12,24,36,44,53,64,74,90,110,135]
export const key=(angle:number,mood:string)=>mood+'-'+(angle<0?'R':'L')+Math.abs(angle)
export function* exposures(){
 const sets: [string,ConstructionPlan][]=[
    ['36',oru()],['laugh-R90',oru(-90,0,'laugh')],['profile',oru(-90,0,'plain')],['low',oru(-25,-17,'speak')],
    ['high',oru(29,18,'speak')],['level',oru(0,0,'speak')],['low-laugh',oru(-23,-10,'laugh')],
    ['grin-down',oru(-36,19)],['grin-up',oru(-36,-17)],
    ['globe',drawingStage(oru(-33,7),'feature-map')],
    ['block',drawingStage({...oru(-36,8),camera:{...oru().camera,span:1.695}},'head-block')],
    ['ear-guide',drawingStage(oru(-90,0,'plain'),'ear-map')],
    ['lip-guide',drawingStage(oru(),'dental-arch')],
    ['eye-guide',drawingStage(oru(0,0,'plain'),'face-map')],
    ['width-guide',drawingStage(oru(0,0,'plain'),'mouth-map')],
    ['side-guide',drawingStage(example('oru-profile').plan,'profile-map')],
 ]
 for(const [id,plan] of sets)yield {id,plan}
 for(const angle of [-90,0,-36,-53,-135,-22,-70])yield {id:key(angle,'base'),plan:oru(angle,0,'plain')}
 for(const angle of [-90,-53,0,36,-24,-135,90,-36])yield {id:key(angle,'level'),plan:oru(angle,0)}
 for(const m of ['arc','speak','laugh','breathe','plain'] as const)yield {id:'36-'+m,plan:oru(-36,8,m)}
 for(const angle of turns)for(const mood of ['grin','speak','arc'] as const){
    // The whole arc uses one elevation. These are separate projections,
    // including the true profile and the elevated side view.
    yield {id:key(angle,mood),plan:oru(angle,8,mood)}
    yield {id:key(angle,'eye-'+mood),plan:oru(angle,0,mood)}
 }
 for(const a of [-90,-36,0,-135]){
    const plan=oru(a,0,'plain'),s=plan.items[0]!
    if(s.type!=='head')throw Error('Expected a head.')
    s.planes={...s.planes,...fittedEarControls}
    yield {id:key(a,'ear-fit'),plan}
 }
 // Equal view and neutral character for the learned recipe comparison.
 for(const cue of mouthCues)for(const fit of [false,true]){
    const controls=fit?fittedMouthControls(cue):mouthControls(cue,seedMouth)
    const plan:ConstructionPlan={items:[{type:'head',id:'study',bust:false,expressive:.96,
      eye:.953,nose:.93,jaw:1,roundness:.54,...controls,planes:{eyeLevel:-.014,...controls.planes}}],
      camera:{projection:'orthographic',span:1.28,azimuth:-34,elevation:10},layers:['ink'],
      spot:{pass:'contour',line:'brush',features:'portrait'},weight:1.12,size:1700,paper:'#ffffff'}
    yield {id:cue+(fit?'-fit':'-seed'),plan}
 }
}
