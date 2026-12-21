/** A second pass on accidental tangents. Same actors, fresh designs,
 * different cameras. Favor clean space around the active fingers and
 * compare both boots separately in the depth test. */
import {bench,md,fix,type Row,type Rules} from './bench.mts'
import {story,scenes} from './courier.mts'
import {scene} from './solid.mts'
import {figureItem,type Side} from '../../../src/construction/pose'
import {type ConstructionPlan} from '../../../src/construction'
import {camera,clamp} from '../../../src/construction/space'
import {exchangeDrafts,exchangeWeights,paired,type ExchangeRule} from '../../../src/construction/exchange'
const rules:Rules<ExchangeRule>={
 kind:'exchange',heading:'# Keep a deliberate interval\n\nCheck the key, the fingertips and both feet after the main composition pass. Use for two subjects that should be separate. For a real grip, keep the first pass and solve the contact.',
 seed:paired,weights:exchangeWeights,trials:15,
 language:{
   mix:{keep:'Keep the two-subject camera merit.',light:'Allow a larger change of angle.',heavy:'Hold close to the first shot.',lock:'Only consider a small change in merit.'},
   interval:{skip:'Keep the gap as drawn.',allow:'Clear the fingers by at least a short stroke.',wide:'Leave generous white space around the leading fingers.',tight:'Prefer an intimate gap.',edge:'Look for a clear, close break.'},
   boots:{skip:'Ignore the far boot.',feet:'Expose both feet.',limbs:'Expose both feet and stagger the knee positions.',pose:'Check the far foot first.',bends:'Prioritize separated knees.'},
   mouth:{skip:'Keep the face score.',check:'Check the actual mouth and chest in addition to the eye.',chest:'Look for an opening through the sleeves.',look:'Keep the face visible down to the lower lip.'},
 },
 metric:'Second composition exercise on new configurations, depth raster at 232 px. A pass requires a three-pixel break between the hand and bird, an exposed eye and nose, at least 66% of the leading hand, 87% free partner contour, and 40% of each foot. Scores use exposure, the white gap, and the less visible of the two boots.',
 code:['exchange.mts','solid.mts','courier.mts',...['exchange','composition','composition-policy','framing','staging','apparent','board','pose','acting','flight','advance'].map(k=>'../../../src/construction/'+k+'.ts')],
}
function evaluate(plan:ConstructionPlan,lead:Side){
 const {rows,actor,group}=exchangeDrafts(plan,{partner:'pip',lead})
 const items=new Set(group)
 const mesh=scene(plan,(id,owner)=>{
   if(items.has(owner))return 3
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
   const {mask,seen,all,count,edge,clipped,size}=mesh.render(camera(draft.view),232)
   const eye=count[4]!/Math.max(1,all[1]!),lip=count[5]!/Math.max(1,all[1]!)
   const face=.47*clamp(eye/.036)+.53*clamp(lip/.048)
   // True page distance between the two separately projected forms.
   const handPoints:number[]=[],bird:number[]=[]
   for(let i=0;i<mask.length;i++){
     if(mask[i]!&4)handPoints.push(i)
     if(mask[i]!&8)bird.push(i)
   }
   let d=1e6
   for(const a of handPoints){
     const x=a%size,y=Math.floor(a/size)
     for(const b of bird)d=Math.min(d,(x-b%size)**2+(y-Math.floor(b/size))**2)
   }
   const clearance=Math.max(0,Math.sqrt(d)-1)
   const gap=clamp(clearance/7)*(.63+.37*Math.exp(-(((clearance-12)/17)**2)))
   const boots=Math.min(seen(7),seen(8)),hand=seen(2),partner=edge(3)
   const line=.41*edge(2)+.59*partner
   const soft=clipped?0:.22*face+.148*hand+.158*gap+.13*line+.138*boots+.068*seen(6)+.138*seen(3)
   const hard=+(!clipped&&eye>.007&&lip>.009&&hand>.66&&partner>.87&&clearance>=3&&boots>.40)
   return {id:draft.id,features:draft.features,soft:fix(soft),hard,face:fix(face),boots:fix(boots),
     hand:fix(hand),partner:fix(partner),clearance:fix(clearance),gap:fix(gap)}
 })
}
const parameters={
 train:[[7.926,.915,.792,.149],[6.921,1.031,1.178,-.116],[7.249,.92,.938,-.051]],
 validation:[[7.509,1.142,1.135,-.143],[7.426,.932,.868,.223]],
 test:[[8.112,1.004,1.081,.16],[6.132,1.122,.864,.232],[7.514,.906,1.129,-.231],[7.16,1.14,1.014,-.038]]
} as const
const lab=bench(rules)
for(const tag of lab.splits){
 const rows:Row[]=[]
 for(const [i,moment] of scenes.entries()){
   if(tag!=='test'&&moment==='rush')continue
   for(const [j,[heads,build,factor,high]] of parameters[tag].entries()){
     const lead=(i+j)%2?'left':'right',id=moment+'-'+j
     const model=figureItem.parse({type:'figure',id:'actor',neck:{},heads,build,garment:'unitard',
       physique:{template:['male','neutral','female','male'][j]},faceDetail:'portrait',
       face:{planes:{earAdvance:.08,chinSeat:.019},eyeModel:'sphere',hair:j%2?'swept':'crop',expressive:.756},
       footSize:1.012-j*.026,handSize:.77+.025*j,shoes:{height:.483+.04*j}})
     const p=story(model,moment,lead,factor,high),options=evaluate(p,lead)
     const max=Math.max(...options.map(q=>q.soft))
     console.log(tag,id,options[0]!.soft.toFixed(3),max.toFixed(3),'passing',options.filter(q=>q.hard).length)
     rows.push({id,hash:md({items:p.items,lead}),family:moment,options})
   }
 }
 lab.record(tag,rows)
}
