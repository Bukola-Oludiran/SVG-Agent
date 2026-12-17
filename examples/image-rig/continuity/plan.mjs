import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { makePlan } from '../night-shift/plan.mjs'
import { face,move,path,group,shade } from '../night-shift/design.mjs'
import { portrait } from './portrait.mjs'
import { drawing } from '../../../scripts/image-rig/surfaces.mjs'
import { sha256 } from '../../../scripts/image-rig/release.mjs'

export function continuity(job){
  const p=makePlan(job), b=p.binding
  const part=id=>p.groups.find(g=>g.id===id)
  const head=b.tree.find(g=>g.id==='head')
  const bank=head.children.find(g=>g.id==='features')
  // Swap the entire silhouette on one exposure. No independent side cutout
  // can linger on top of the front model during a seek or a retime.
  const sides={quarter:24,late:37,profile:51}
  for(const row of bank.drawings){
    const [v,m]=row.id.split('-')
    const svg=Object.hasOwn(sides,v)?
      part('puff').body+move(328,314,face(v,m,row.id))+move(sides[v],0,part('phones').body):
      move(328,314,portrait(v,m,row.id))
    if(row.svg)row.svg=svg
    else part('features-base').body=svg
  }
  head.children=[bank]
  b.motion.tracks=b.motion.tracks.filter(t=>t.id!=='phones-x')
  p.edit.turn.tracks=[]
  part('neck').body=group('nape',path('M307 329H374V392H307Z',shade,'none'))+part('neck').body
  p.groups=p.groups.filter(g=>!['phones','puff'].includes(g.id))
  p.cuts=structuredClone(p.cuts)
  Object.assign(p.cuts[0],{x:460,y:458,scale:1.085})
  const lights=['amber','violet','blue']
  const wash=(c,a)=>'<g opacity="'+a+'">'+path('M0 0H1000V1000H0Z',c,'none')+'</g>'
  p.groups.push({id:'lamp',body:wash('#ffa447',.055)})
  b.tree.push({id:'lighting',parts:['lamp'],drawings:[{id:'amber'},
    {id:'violet',svg:wash('#b888ff',.08)},{id:'blue',svg:wash('#61cbff',.06)}]})
  b.exposures.layers.push({id:'lighting',drawings:lights,ranges:p.cuts.map((c,i)=>({
    start:c.frame,end:p.cuts[i+1]?.frame??b.shot.frames,drawing:lights[i]}))})
  p.design.landmarks.views={...p.design.landmarks.views,front:[-54,54,0,133,0],early:[-31,76,33,137,22]}
  p.design.redraws.push('Front and first breakdown own curls, headset, both eyes, cheeks, jaw and microphone')
  b.geometry=sha256(drawing(1000,p.groups))
  return p
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
  console.log(JSON.stringify(continuity(process.argv[2])))
