import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {prepareDrawing,camera} from '../../../../src/construction/index'
import {figurePose} from '../../../../src/construction/pose'
import {poseRoughs,rankActions,actionWeights,trainedAction,firstAction,type Rough} from '../../../../src/construction/action'
import {distance2,type Camera} from '../../../../src/construction/space'
import {silhouette} from './mask'
import {poses} from './poses'
import numerical from './reference.json' with {type:'json'}

const [split,root]=process.argv.slice(2) as ['train'|'validation'|'pilot'|'test',string]
if(!['train','validation','test','pilot'].includes(split)||!root)throw Error('Use train|validation|pilot|test and an output folder')
const path=(s:string)=>join(root,s+'.json')
const hash=(s:string)=>createHash('sha256').update(s).digest('hex')
const save=(name:string,data:unknown)=>writeFileSync(path(name),JSON.stringify(data))
if(existsSync(path('freeze'))!==(split==='test')||existsSync(path(split)))throw Error('Use a new folder or freeze the policy before measuring the test split.')
mkdirSync(root,{recursive:true})
if(split==='train')save('rules',{kind:'pose',seed:firstAction,weights:actionWeights})
const frozen=split==='test'?JSON.parse(readFileSync(path('freeze'),'utf8')):null
if(frozen&&JSON.stringify(frozen.policy)!==JSON.stringify(trainedAction))throw Error('Install the frozen rule before the test.')
const mean=(a:number[])=>a.reduce((x,y)=>x+y,0)/a.length
const stage=numerical.actions.map(x=>x.emphatic)
function judge(intent:string,o:Rough,cam:Camera){
 const {board}=prepareDrawing({items:[o.pose],camera:cam.view,layers:['values'],light:{mode:'flat'}})
 const mask=silhouette(board.faces)
 const head=mask.center(8),foot1=mask.center(2),foot2=mask.center(3),pelvis=cam.plot([0,o.pose.at[1],0])
 const wrong=mask.counts[8]!<16||distance2(pelvis,head)<.035
 const sign=Math.sign(cam.view.azimuth)*(intent==='recoil'?-1:1)
 const angle=Math.atan2((pelvis[0]-head[0])*sign,head[1]-pelvis[1])*180/Math.PI
 const ratio=distance2(foot1,foot2)/Math.max(.0001,distance2(head,pelvis))
 const goal=stage[intent==='brace'?2:intent==='recoil'?1:0]!
 const deviation=Math.abs(goal-(intent==='brace'?ratio:angle))
 const force=wrong||(intent==='brace'&&(!mask.counts[2]||!mask.counts[3]))?0:
   Math.exp(-.5*(deviation/(intent==='brace'?.62:32))**2)
 // A visible wrist on top of the face is not a readable hand. Count both
 // exposed surface and the fraction of an extremity that breaks the silhouette.
 const limbs=mask.surface.slice(0,4)
 const shape=mean(mask.boundary.slice(0,4).map((v,i)=>Math.min(1,v/.74)*limbs[i]!))
 const headRead=mask.surface[8]!
 const eyes=mean(mask.surface.slice(9,11))
 const visible=.44*mean(limbs)+.31*Math.min(...limbs)+.25*mean(mask.surface.slice(4,8))
 const j=figurePose(o.pose)
 const maxMiss=Math.max(...Object.values(j.limbs).flatMap(l=>[l.arm.residual,l.leg.residual]))
 const soft=.33*force+.31*visible+.19*shape+.09*headRead+.08*eyes
 const hard=+(force>.49&&mean(limbs)>=.76&&headRead>.85&&maxMiss<.001)
 return {soft,hard,force,visible,shape,head:headRead,eyes,worst:Math.min(...limbs),angle,ratio,maxMiss}
}
const rows=[]
for(const p of poses(split)){
 const cam=camera(p.view),q=poseRoughs(p.actor,cam,p.request)
 const options=q.roughs.map(o=>({id:o.id,features:o.features,...judge(p.request.intent,o,cam)}))
 const row={id:p.id,hash:hash(JSON.stringify(p.actor)),family:p.name,novel:p.novel,view:p.view,actor:p.actor,request:p.request,options,skipped:q.skipped}
 if(frozen){
    for(const pol of [firstAction,trainedAction]){
       const ranked=rankActions(q.roughs,pol)
       const key=ranked[0]!.id
       if(!options.some(o=>o.id===key))throw Error('Selected pose missing')
       Object.assign(row,{[pol===firstAction?'first':'selected']:key})
    }
 }
 rows.push(row)
 if(split==='pilot'||rows.length%4===0){
    const best=rankActions(options,firstAction)[0]!
    console.log(row.id,options.length,best.id,options[0]!.soft.toFixed(3),best.soft.toFixed(3),Math.max(...options.map(x=>x.soft)).toFixed(3))
 }
}
save(split,rows)
