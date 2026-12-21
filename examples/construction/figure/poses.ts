/** All plates use editable SVG Agent plans. Each study changes the
 * actual pose or the lens. The original head controls stay attached. */
import {example,type ConstructionPlan} from '../../../src/construction'
import type {V} from '../../../src/construction/space'
export type Actor=Extract<ConstructionPlan['items'][number],{type:'figure'}>
export function oruBody():Actor{
   const h=example('oru-head').plan.items[0]!
   if(h.type!=='head')throw Error('Expected a head model.')
   const {type,id,at,scale,rotate,mount,bust,color,neck,...face}=h
   return {type:'figure',id:'oru',color,face,faceDetail:'portrait',heads:7.24,
      build:.912,hips:1.274,shoulders:1.57,neck:{width:.982},handSize:.786,
      story:'Oru listens for the cue.',leftArm:{spread:14},rightArm:{spread:14}}
}
export function lens(actor:Actor,azimuth:number,elevation=0,weight=.335):ConstructionPlan{
   return {items:[actor],layers:['ink'],paper:'#ffffff',ink:'#191724',
       camera:{projection:'orthographic',span:9.05,target:[0,0,0],azimuth,elevation},size:3150,
       spot:{pass:'contour',features:'portrait',line:'brush'},weight}
}
export const neckPoses:[string,number,number,V,Partial<Actor>?][]=[
    ['side',-90,0,[0,0,0]],['listening',-9,3,[41,-8,-6]],
    ['nape',169,6,[-3,10,-4]],['chin-up',-83,-4,[12,-29,4]],['chin-down',-81,4,[6,28,-4]],
    ['turned',-38,7,[9,-6,-5]],['reply',-22,-7,[39,-17,-4]],
    ['rear-raise',141,11,[-20,7,-9],{leftArm:{spread:123,bend:65},rightArm:{spread:32,bend:15}}],
    ['blade',173,2,[-23,6,3],{leftArm:{spread:138,bend:62},rightArm:{spread:26,bend:14}}],
    ['reach-front',-6,5,[-28,4,0],{leftArm:{spread:138,bend:62},rightArm:{spread:26,bend:14}}],
    ['rest-front',-6,5,[-28,4,0],{leftArm:{spread:18,bend:13},rightArm:{spread:26,bend:14}}],
    ['rest-back',173,2,[-23,6,3],{leftArm:{spread:18,bend:13},rightArm:{spread:26,bend:14}}],
]
export function* neckPlans(){
   for(const [id,az,el,head,opts] of neckPoses)yield {id,plan:lens({...oruBody(),head,...opts},az,el)}
}

export type Model='male'|'female'|'neutral'
export function mannequin(template:Model='neutral',options:Partial<Actor>={}):Actor{
    return {type:'figure',id:'model',heads:7.72,shoulders:1.68,hips:1.316,build:1,physique:{template},
      neck:{},faceDetail:'compact',face:{hair:'none',planes:{},eyeModel:'sphere',smile:.3},
      story:'Check the shoulder span against the cage and pelvis.',
      leftArm:{spread:18,bend:14,pronation:58},rightArm:{spread:18,bend:14,pronation:58},
      leftLeg:{stance:-1,swing:3,bend:6,foot:[7,0,0]},rightLeg:{stance:-1,swing:3,bend:6,foot:[-7,0,0]},
      ...options}
}
export function liftPose(template:Model='female',spread=141,arm:Actor['leftArm']={},opts:Partial<Actor>={}):Actor{
   return mannequin(template,{leftArm:{spread,swing:0,bend:18,swivel:0,pronation:54,...arm},
      head:[-15,1,0],story:'Raise one arm and leave the opposite shoulder at rest.',...opts})
}
export function wideLens(body:Actor,az:number,el:number,weight=.625){
   const plan=lens(body,az,el,weight)
   plan.camera!.span=10.68
   plan.camera!.target=[0,.788,0]
   return plan
}
export function* adultPlans(){
  for(const template of ['male','female'] as const){
    for(const [az,el,side] of [[0,1,'front'],[-32,4,'angle'],[-90,1,'side'],[137,6,'back']] as const)
       yield {id:template+'-'+side,plan:lens(mannequin(template),az,el,.759)}
    for(const angle of [18,72,101,139,168])for(const [az,el,view] of [[13,-4,'front'],[157,8,'back']] as const){
       yield {id:template+'-'+view+'-'+angle,plan:wideLens(liftPose(template,angle),az,el)}
    }
  }
}
export function* figurePlans(){
   yield* neckPlans()
   yield* adultPlans()
   yield* limbPlans()
   yield* reachingPlans()
   for(const [id,az,el,angle] of [
     ['underarm',82,-23,139],['high-side',66,-9,168],['under-low',71,-37,107],['pec-rise',26,-9,143],
   ] as const)yield {id,plan:wideLens(liftPose('female',angle),az,el,.55)}
}

export function forearmExample(pronation=38,bend=94):Actor{
   return mannequin('female',{leftArm:{spread:18,bend,swing:-17,swivel:-71,pronation,
     hand:{cup:.224,spread:.426}},head:[17,11,-4],rightArm:{spread:20,bend:14},
     story:'Turn the radius over a steady ulna. Follow the thumb to the wrist.'})
}
export function legExample(bend=94):Actor{
   return mannequin('male',{leftLeg:{swing:bend*.709,bend,stance:10,foot:[9,40,3]},
     rightLeg:{stance:-3,swing:6,bend:12,foot:[-7,0,0]},rightArm:{swing:44,bend:54},
     leftArm:{spread:31,swing:-43,bend:27},phase:'travel',support:'right',
     story:'Lift the knee past the standing leg. Carry the foot out of the ankle fork.'})
}
export function* limbPlans(){
   for(const u of [0,87,166])
     yield {id:'rotate-'+u,plan:lens(forearmExample(u),-17,12,.497)}
   for(const bend of [0,55,91,137])
     yield {id:'elbow-'+bend,plan:lens(mannequin('female',{leftArm:{spread:43,swing:0,bend,swivel:-23,pronation:63},
       story:'Compare the axis across the elbow with the point of the ulna.'}),174.85,4.79,.489)}
   for(const [az,bend] of [[52,11],[57,72],[77,107],[133,99],[160,17],[16,62]] as const)
     yield {id:'knee-'+az,plan:lens(legExample(bend),az,5,.567)}
}

/** Equal elevation. The outer tip of the clavicle slides forward
 * as the arm comes around. Use one lens for each row. */
export function reaching(template:Model,plane:number,elevation=94,opts:Partial<Actor>={}){
  return mannequin(template,{leftArm:{raise:{plane,elevation},bend:9,swivel:19,pronation:103,
      hand:{spread:.475,bends:[[7,7,6],[8,13,8],[13,18,7],[18,21,12]]}},
    rightArm:{spread:16,swing:-4,bend:23},head:[-16,0,-2],story:'Raise one arm and bring it around toward the front.',...opts})
}
export function* reachingPlans(){
   for(const plane of [0,42,90])for(const [az,el,name] of [[-28,-7,'front'],[167,8,'back']] as const)
     yield {id:'arc-'+name+'-'+plane,plan:lens(reaching('male',plane),az,el,.738)}
   const both:Actor['rightArm']={raise:{elevation:156,plane:12},bend:27,swivel:46,pronation:74}
   for(const [az,el,name,style] of [[-22,-11,'both-reach','male'],[151,8,'both-back','male'],[32,-9,'both-turn','female'],[77,-9,'both-side','female']] as const)
     {
       const plan=wideLens(reaching(style,28,167,{rightArm:both,
         story:'Reach both arms up and follow the raised hands with the eyes.',head:[19,-23,-5]}),az,el,.837)
       plan.camera!.span=11.64
       plan.camera!.target=[0,1.134,0]
       yield {id:name,plan}
     }
}
