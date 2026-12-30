/** Sealed evaluation. Geometry receives only the cue record and the
 * locked policy. The answer key is read separately in this evaluator.
 * Compare all held-out clips, not just the illustrations in the gallery. */
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {add,sub,dist,mix,length,type V} from '../../src/construction/space.ts'
import {cues,links,lifeCues,sight,bend,signs,reject,type PoseRules,type LifeCues} from '../../src/construction/life/cues.ts'
import {plane,stations,widths} from '../../src/construction/life/section.ts'
import spec from './split.json'
const dir=resolve(process.argv[2]!),example=fileURLToPath(new URL('.',import.meta.url))
const data=(name:string)=>JSON.parse(readFileSync(resolve(dir,name+'.json'),'utf8'))
const digest=(path:string)=>createHash('sha256').update(readFileSync(path)).digest('hex')
const lock=data('freeze')
for(const [folder,files] of [[dir,lock.files],[example,lock.code]] as const)for(const [name,hash] of Object.entries(files)){
  if(hash!==digest(resolve(folder,name)))throw Error('Selection inputs changed. Check '+name)
}
const held=spec.splits.test
for(const dev of [spec.splits.train,spec.splits.validation]){
  if(held.poses.some(p=>dev.poses.includes(p))||held.bodies.some(p=>dev.bodies.includes(p))||
    held.cameras.some(([a])=>dev.cameras.some(([b])=>a===b)))throw Error('Overlapping partitions')
}
const recipes=data('candidates')
const pair=(axis:string,shape:string):PoseRules=>({elbow:recipes.elbow[axis],knee:recipes.knee[axis],
  forearm:recipes.forearm[shape],calf:recipes.calf[shape]})
const models:Record<string,PoseRules>={
  prior:pair('force','force'),simple:pair('aim','taperOnly'),basic:pair('basic','taper'),selected:data('selected'),
}
const avg=(ns:number[])=>ns.reduce((a,b)=>a+b,0)/ns.length
const percent=100/7.4
type Truth=Record<string,{joint:V,widths:number[][][]}>
function measure(input:LifeCues,truth:Truth,model:PoseRules,k:number){
  const [az,el]=held.cameras[k]!,eye=sight(az!,el!)
  const screen=(a:V,b:V)=>length(reject(sub(a,b),eye))*percent
  const parts=links.map(link=>{
    const q=cues(input,link),solved=bend(q,q.arm?model.elbow:model.knee)
    const {joint:b,widths:width}=truth[link]!
    const joint=solved.joint
    const rule=q.arm?model.forearm:model.calf
    // Measure shape error on a common reference axis, independently
    // of joint placement. Also score both errors together below.
    const exact=plane(q,b,eye),p=plane(q,joint,eye)
    const fixed=signs.map(sign=>widths(q,exact,sign,rule))
    const fit=signs.map(sign=>widths(q,p,sign,rule))
    const surface:number[]=[],marks:number[]=[]
    for(const [i,t] of stations.entries()){
      const ref=signs.map((s,h)=>{
        const target=width[k]![i]![h]!
        surface.push(Math.abs(fixed[h]![i]!-target)/(q.thick+q.thin)*100)
        return add(mix(b,q.c,t),exact.normal,s*target)
      })
      const drawn=signs.map((s,h)=>add(mix(joint,q.c,t),p.normal,s*fit[h]![i]!))
      // Compare the unordered pair of edges at this station. A limb
      // pointing at the camera can reverse the projected edge order.
      marks.push(.5*Math.min(screen(drawn[0]!,ref[0]!)+screen(drawn[1]!,ref[1]!),
        screen(drawn[0]!,ref[1]!)+screen(drawn[1]!,ref[0]!)))
    }
    return {joint:screen(joint,b),d3:dist(joint,b)*percent,width:avg(surface),marks:avg(marks),miss:solved.residual*percent}
  })
  return {joint:avg(parts.map(x=>x.joint)),joint3:avg(parts.map(x=>x.d3)),
    elbow:avg(parts.slice(0,2).map(x=>x.joint)),knee:avg(parts.slice(2).map(x=>x.joint)),
    width:avg(parts.map(x=>x.width)),edge:avg(parts.map(x=>x.marks)),miss:avg(parts.map(x=>x.miss)),
    forearm:avg(parts.slice(0,2).map(x=>x.marks)),calf:avg(parts.slice(2).map(x=>x.marks))}
}
type Metrics=ReturnType<typeof measure>
const rows:{actor:string,pose:string,camera:number[],values:Record<string,Metrics>}[]=[]
for(const actor of held.bodies)for(const pose of held.poses){
  const key=actor+'--'+pose
  const input=lifeCues.parse(data('test/inputs/'+key))
  const truth=data('test/truth/'+key)
  for(const [i,camera] of held.cameras.entries()){
    const values=Object.fromEntries(Object.entries(models).map(([name,model])=>[name,measure(input,truth,model,i)]))
    rows.push({actor,pose,camera,values})
  }
}
function summarize(group:typeof rows){
  const metric=(tag:string,k:keyof Metrics)=>avg(group.map(r=>r.values[tag]![k]))
  const model=(tag:string)=>Object.fromEntries((Object.keys(group[0]!.values.selected!) as (keyof Metrics)[]).map(k=>[k,metric(tag,k)]))
  const wins=(tag:string)=>group.filter(r=>r.values[tag]!.edge>r.values.selected!.edge+1e-8).length
  return {count:group.length,better:wins('prior'),betterThanBasic:wins('basic'),prior:model('prior'),simple:model('simple'),basic:model('basic'),selected:model('selected')}
}
const by=(kind:'actor'|'pose'|'camera')=>Object.fromEntries([...new Set(rows.map(r=>String(r[kind])))].map(key=>
 [key,summarize(rows.filter(r=>String(r[kind])===key))]))
const result={units:'Mean distances as percent of rest stature. width is the isolated section error as percent of the sum of rest radii. miss is the residual of the two-link reach limit. Joint error is 2D unless marked 3.',
  description:'Prior uses the Force full-lean elbow and free-knee poles and Force contour policy. Simple follows the hand and toes with a plain taper. Basic uses the five-vector regression plus a taper adjusted to the build. Selected uses SkillOpt validation.',
  summary:summarize(rows),actors:by('actor'),poses:by('pose'),cameras:by('camera'),rows}
const bytes=JSON.stringify(result,(_,v)=>{if(typeof v!=='number')return v
  if(!Number.isFinite(v))throw Error('Invalid metric')
  return +v.toFixed(8)})
writeFileSync(resolve(dir,'results.json'),bytes+'\n',{flag:'wx'})
console.log('Configurations',rows.length)
for(const [label,s] of Object.entries({all:result.summary,...result.actors})){
  console.log(label,s.better,'of',s.count,'edge error',s.prior.edge!.toFixed(3),s.simple.edge!.toFixed(3),s.basic.edge!.toFixed(3),s.selected.edge!.toFixed(3))
}
