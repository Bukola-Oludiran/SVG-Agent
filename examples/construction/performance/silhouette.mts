/** Studio briefs. Measure the projected widths of the *skin*, without
 * the uniform, using the same oblique view before and after the edit.
 * The shape brief is known. Held-out figures and angles are not. */
import {avg,bench,fix,md,type Row,type Rules} from './bench.mts'
import {unshaped,outlineFigure,influence,outlines,type OutlineRule} from '../../../src/construction/silhouette'
import {figurePose} from '../../../src/construction/pose'
import {torsoModel} from '../../../src/construction/torso'
import {limbSection} from '../../../src/construction/limb-section'
import {studyBuild} from '../../../src/construction/cast'
import {dist,rad} from '../../../src/construction/space'
const levels=(text:string,clip=false)=>Object.fromEntries(Object.entries(influence).filter(([,a])=>!clip||a<=1)
 .map(([k,a])=>[k,a?text+' Use '+Math.round(a*100)+'%.':'Retain the starting model.'])) as Record<keyof typeof influence,string>
const rules:Rules<OutlineRule>={
 kind:'silhouette',heading:'# Carry one large shape through the torso and legs\n\nDecide where a character carries the greatest mass. Remove clothes and check the width at five levels. Check the supporting leg below it.',
 seed:unshaped,language:{
   ratio:levels('Set the upper cage and pelvis together. Keep their geometric mean wherever the drawing range permits.'),
   middle:levels('Use one smooth width curve through the lower ribs and abdomen. Design front and back in profile.',true),
   trouser:levels('Support the new pelvis with the mass of the thigh and calf.'),
   stance:levels('On a resting model only, align the ankle interval with the intended hip breadth and clear the arms.'),
 },
 metric:'Three original briefs developed from the Ama critique. Compare five oblique section widths, calf and thigh size, and ankle spacing. Error is mean torso ratio deviation × .65 plus leg error × .35. A pass needs torso under .072, leg under .127 and no inward dip over .031. The targets are design choices, not anatomical norms or viewer ratings.',
 trials:14,code:['silhouette.mts',...['silhouette','pose','trunk-sections','proportions','torso','limb-section','cast','cast-policy'].map(k=>'../../../src/construction/'+k+'.ts')],
}
const goals={
 // Fractions of hip breadth. The second row specifies design depth.
 pear:  {front:[.61,.668,.765,.852,.947,1],depth:[.443,.468,.51,.547,.585,.511],leg:[1.225,1.255,.605]},
 column:{front:[1,1,1,.995,.988,1],depth:[.68,.708,.657,.652,.637,.631],leg:[1.062,1.059,.729]},
 wedge: {front:[1.506,1.409,1.216,1.067,1.012,1],depth:[.824,.86,.751,.741,.752,.77],leg:[.967,.949,.961]},
}
const views={train:[-14,19],validation:[-28],test:[31,-37,47]}
const models={train:['lean','compact'],validation:['athletic'],test:['broad','lean']} as const
const lab=bench(rules)
for(const tag of lab.splits){
 const rows:Row[]=[]
 for(const shape of outlines)for(const [n,frame] of models[tag].entries()){
   for(const [j,azimuth] of views[tag].entries()){
     const template=(['neutral','female','male'] as const)[(n+2*j+(tag==='validation'?2:tag==='test'?1:0))%3]!
     const f=studyBuild({type:'figure',id:'study',heads:7.324,build:.953+.023*j,physique:{template},neck:{},
       leftLeg:{stance:4.2+n*3},rightLeg:{stance:4.2+n*3}},frame,tag==='test'?.58+.169*n:.817)
     const brief=goals[shape],side=Math.sin(azimuth*rad),front=Math.cos(azimuth*rad)
     const goal=brief.front.map((w,i)=>Math.hypot(w*front,brief.depth[i]!*side))
     const options=lab.measure(cfg=>{
        const a=outlineFigure(f,{shape},cfg),pose=figurePose(a),model=torsoModel(pose)
        const width=[.831,.712,.574,.445,.316,.045].map(v=>{
           const x=model.section(v).map(q=>q[0]*front-q[2]*side)
           return Math.max(...x)-Math.min(...x)
        })
        const w=width.map(x=>x/width.at(-1)!)
        const torso=avg(w.slice(0,-1).map((v,k)=>Math.abs(v-goal[k]!/goal.at(-1)!)))
        const pinch=Math.max(0,Math.min(w[0]!,w[5]!)-Math.min(...w))
        const seg=limbSection(pose,'left',false)
        const legs=[seg.high(.264).width/(.337*seg.scale),seg.low(.245).width/(.218*seg.scale),
           dist(pose.joints.leftAnkle!,pose.joints.rightAnkle!)/dist(model.at(.045,.25),model.at(.045,.75))]
        const leg=avg(legs.map((z,i)=>Math.abs(z-brief.leg[i]!)))
        const error=torso*.65+leg*.35
        return {soft:fix(Math.exp(-5*error)),error:fix(error),torso:fix(torso),leg:fix(leg),pinch:fix(pinch),
            hard:+(torso<.072&&leg<.127&&pinch<.031)}
     })
     rows.push({id:[shape,frame,azimuth].join('/'),family:shape,hash:md({shape,f,azimuth}),options})
   }
 }
 lab.record(tag,rows)
}
