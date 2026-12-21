/** Evaluate a two-subject shot with a separate depth raster. Do not
 * use the skeleton distances used by the procedure to score its work. */
import {bench,md,fix,type Row,type Rules} from './bench.mts'
import {story,scenes} from './courier.mts'
import {scene} from './solid.mts'
import {oru} from './render.mts'
import {figureItem,type Side} from '../../../src/construction/pose'
import {type ConstructionPlan} from '../../../src/construction'
import {camera,clamp} from '../../../src/construction/space'
import {compositionDrafts,composeWeights,soloView,type CompositionRule} from '../../../src/construction/composition'
const rules:Rules<CompositionRule>={
 kind:'composition',heading:'# Draw an exchange\n\nChoose a point of interest. Design the interval from the eyes through a hand to the second mass. Fit the scene after turning the lens.',
 seed:soloView,weights:composeWeights,trials:15,
 language:{
   face:{skip:'Keep the single-figure view.',turn:'Use an oblique head that faces the reader.',open:'Keep the bridge and orbit clear of the gesture.',clear:'Check an oblique face and open sight past the cheek.',light:'Prefer a readable head when other choices are close.'},
   space:{skip:'Ignore the second mass.',room:'Put its contour against paper and allow a small interval.',gap:'Check for tangents and leave a gap.',silhouette:'Keep the secondary silhouette free.',firm:'Separate the two silhouettes and check that they still belong together.'},
   line:{skip:'Follow the figure alone.',hand:'Expose the reaching hand.',gaze:'Read from the eyes into open space.',both:'Connect the eyes and active hand with an unbroken path.',soft:'Prefer a clear exchange if room allows.'},
   gesture:{skip:'Ignore the trailing shapes.',feet:'Keep both feet clear.',second:'Protect the other hand.',outline:'Check the far hand and boots together.',spread:'Choose strong openings around the feet and trailing arm.'},
   masses:{skip:'Accept a central arrangement.',read:'Keep a large and a small form in a tight group.',angle:'Let the second mass form a diagonal with the head and hand.',scale:'Keep the second form legible at thumbnail size.',cluster:'Limit dead space between the two centers.'},
 },
 metric:'PDF 106–120. Triangle masks at 240 px. Credit facial features, a clear active hand, a separated secondary mass, trailing limbs, a readable size ratio and a diagonal. A pass needs a visible eye and face, 67% of the active hand, 90% of the partner contour against paper, 59% average remaining hand and feet, plus safe framing. The same actors and poses are present in the baseline.',
 code:['composition.mts','solid.mts','courier.mts','render.mts','../figure/poses.ts',...['composition','framing','staging','apparent','board','pose','acting','flight','advance'].map(k=>'../../../src/construction/'+k+'.ts')],
}
function evaluate(plan:ConstructionPlan,lead:Side){
 const {rows,actor,group}=compositionDrafts(plan,{partner:'pip',lead})
 const subject=new Set(group)
 const mesh=scene(plan,(id,owner)=>{
   if(subject.has(owner))return 3
   if(owner!==actor)return 0
   if(id.startsWith(lead+'-arm-hand-'))return 2
   if(id.includes('-hand-'))return 6
   if(id.includes('-foot-'))return id.startsWith('left-')?7:8
   if(id.includes('eyeball')||id.includes('lash-band')||id.endsWith('-brow'))return 4
   if(id.includes('nose-bridge')||id.includes('lip-roll'))return 5
   if(id.startsWith('head-'))return 1
   return 0
 })
 return rows.map(draft=>{
   const {owner,seen,all,count,clipped,edge,size}=mesh.render(camera(draft.view),240)
   const features=count[4]!+count[5]!,visible=count[1]!+features
   const eyes=count[4]!/Math.max(1,all[1]!),detail=features/Math.max(1,all[1]!)
   const front=clamp(eyes/.042)*.59+clamp(detail/.088)*.41
   const head=clamp(visible/Math.max(1,all[1]!))*.32+.68*front
   const hand=seen(2)*.58+edge(2)*.42
   const partner=seen(3)*.42+edge(3)*.58
   const other=(seen(6)+seen(7)+seen(8))/3
   const reach=(edge(6)+edge(7)+edge(8))/3
   const contrast=Math.sqrt(count[3]!/Math.max(1,owner.length-owner.filter(q=>q<0).length-count[3]!))
   let ax=0,ay=0,bx=0,by=0
   for(let i=0;i<owner.length;i++){
      const tag=owner[i]!
      if(tag===3){ax+=i%size;ay+=Math.floor(i/size)}
      if(tag===1||tag===4||tag===5){bx+=i%size;by+=Math.floor(i/size)}
   }
   const dx=Math.abs(ax/Math.max(1,count[3]!)-bx/Math.max(1,visible)),dy=Math.abs(ay/Math.max(1,count[3]!)-by/Math.max(1,visible))
   const direction=clamp(2*dx*dy/(dx*dx+dy*dy+1))
   const scale=Math.exp(-(((contrast-.45)/.32)**2))
   const line=direction*.54+.46*clamp(Math.hypot(dx,dy)/(.372*size))
   const visibleHand=seen(2),isolated=edge(3)
   const soft=clipped?0:head*.221+hand*.17+partner*.173+other*.109+reach*.098+scale*.091+line*.138
   const hard=+(!clipped&&eyes>.007&&detail>.021&&visibleHand>.67&&isolated>.9&&other>.59)
   return {id:draft.id,features:draft.features,soft:fix(soft),hard,head:fix(head),hand:fix(visibleHand),eye:fix(eyes),
     partner:fix(isolated),other:fix(other),scale:fix(scale),line:fix(line),detail:fix(detail)}
 })
}
const configs={
 train:[[7.84,1.07,.928,-.26],[6.76,1.14,1.13,.07],[7.36,.852,.76,.42]],
 validation:[[7.68,.997,1.21,.26],[6.98,.979,.86,-.02]],
 test:[[7.5,1,1,0],[6.35,1.163,.955,.281],[8.18,1.099,1.038,-.174],[7.81,.938,.821,.33]]
} as const
const lab=bench(rules)
for(const tag of lab.splits){
 const rows:Row[]=[]
 for(const [i,moment] of scenes.entries()){
   if(tag!=='test'&&moment==='catch')continue
   for(const [j,[heads,build,factor,high]] of configs[tag].entries()){
     const lead=(i+j)%2?'right':'left',id=moment+'-'+j
     const model=tag==='test'&&!j?oru():figureItem.parse({type:'figure',id:'actor',neck:{},heads,build,garment:'unitard',
       physique:{template:['neutral','male','female','neutral'][j]},faceDetail:'portrait',
       face:{planes:{earAdvance:.09},eyeModel:'sphere',hair:j%2?'crop':'swept',expressive:.69+.04*j},
       footSize:.94+j*.035,handSize:.712+.034*j,shoes:{height:.409+.05*j}})
     const p=story(model,moment,lead,factor,high),options=evaluate(p,lead)
     const max=Math.max(...options.map(q=>q.soft))
     console.log(tag,id,options[0]!.soft.toFixed(3),max.toFixed(3),'candidates passing',options.filter(q=>q.hard).length)
     rows.push({id,hash:md({items:p.items,lead}),family:moment,options})
   }
 }
 lab.record(tag,rows)
}
