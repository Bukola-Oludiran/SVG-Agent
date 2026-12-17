import { repairIssues } from './diagnostics.mjs'
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { repairInput, publish, read } from './jobs.mjs'
import { sha256, version } from './release.mjs'
import { recipe, prepare, drawing, restore } from './surfaces.mjs'
import { sweepCoverage, inspectPlate } from './coverage.mjs'
import { reviewPage } from './repair-review.mjs'

export async function repair(key,flags) {
  if(flags.study && flags.study!=='sleeve')throw new Error('Unknown study')
  const job=repairInput(key,flags.run,flags.parts)
  const plan=recipe.parse(JSON.parse(read(resolve(flags.plan),512*1024)))
  if(new Set(plan.sweeps.map(s=>s.id)).size!==plan.sweeps.length)throw new Error('Duplicate sweep')
  const {manifest}=job,n=manifest.size
  if(!Number.isInteger(n)||n<1||n>4096)throw new Error('Unsupported drawing size')
  const art=prepare(job.svg,manifest,plan)
  const report={key,run:flags.run,parts:flags.parts,version,source:manifest.source,size:n,
    original:manifest.geometry,repaired:sha256(art.svg),status:'inferred',
    edits:art.history.map(({order,undo,...rest})=>rest),sweeps:[]}
  const panels=[]
  job.start()
  for(const folder of ['maps','poses','controls'])mkdirSync(join(job.path,folder),{mode:0o700})
  const save=(name,value)=>publish(join(job.path,name),typeof value==='string'?Buffer.from(value):value)
  save('plan.json',plan)
  save('repaired.svg',art.svg)
  save('history.json',art.history)
  save('layers.json',art.groups)
  save('restored.svg',drawing(n,restore(n,art.groups,art.history)))

  for(const sweep of plan.sweeps) {
    const {frames,result,overlay}=sweepCoverage(art,plan,manifest,sweep)
    report.sweeps.push(result)
    save('maps/'+sweep.id+'.svg',overlay)
    const images=frames.map((rows,i)=>{
      const svg=drawing(n,rows)
      save('poses/'+sweep.id+'-'+i+'.svg',svg)
      return svg
    })
    const notes=result.samples.map(s=>[
      'Value '+s.value,s.revealed.toLocaleString('en-US')+' px revealed',s.gaps+' gaps',
      ...s.closure.map(e=>e.eye+' · '+e.leaks+' leaks'),
      ...s.contacts.map(c=>c+' shared pixels'),
      ...s.visible.map(c=>c+' visible pupil pixels')
    ].join('  /  '))
    panels.push({name:sweep.id,images,notes,overlay,pass:result.pass})
  }

  if(plan.plate) {
    const before=inspectPlate(n,art.original,plan.plate)
    const after=inspectPlate(n,art.groups,plan.plate)
    report.plate={before:before.result,after:after.result}
    save('controls/plate-before.svg',before.svg)
    save('controls/plate-after.svg',after.svg)
    save('controls/plate-before-map.svg',before.overlay)
    save('controls/plate-after-map.svg',after.overlay)
    panels.push({name:'Hidden layers',images:[before.svg,after.svg],overlay:[before.overlay,after.overlay],
      notes:[before,after].map((p,i)=>(i?'After':'Before')+'  /  '+
        p.result.checks.reduce((sum,c)=>sum+c.gaps,0)+' mismatched pixels'),pass:after.result.pass})
  }

  if(flags.study==='sleeve') {
    const {reach}=await import('../../examples/image-rig/tech.mjs')
    mkdirSync(join(job.path,'sleeve'),{mode:0o700})
    const poses=Array.from({length:13},(_,i)=>reach(i/12))
    poses.forEach(({svg,source,history,patches,kink,overlay},i)=>{
      save('sleeve/pose-'+i+'.svg',svg)
      save('sleeve/source-'+i+'.svg',source)
      save('sleeve/patches-'+i+'.json',{patches,history})
      save('sleeve/map-'+i+'.svg',overlay)
      save('controls/extra-elbow-'+i+'.svg',kink)
    })
    report.sleeve=poses.map(p=>p.result)
    const pass=report.sleeve.every(s=>s.pass)
    const overlay=poses.map(p=>p.overlay)
    panels.push({name:'Nia · reach',images:poses.map(p=>p.svg),overlay,pass,
      notes:report.sleeve.map(p=>p.contacts.filter(c=>c.pass).length+'/6 contacts  /  Sleeve edge '+p.edge.edge+' px')})
    panels.push({name:'Extra elbow',images:poses.map(p=>p.kink),overlay,pass,control:true,
      notes:report.sleeve.map(p=>'Same pivots  /  Sleeve edge '+p.control.edge+' px  /  '+(p.control.pass?'Missed':'Detected'))})
  }

  report.pass=report.edits.every(e=>e.pass)&&panels.every(p=>p.pass)
  save('review.html',reviewPage(report,panels))
  save('coverage.json',report)
  return {path:job.path,pass:report.pass,status:report.status,geometry:report.repaired,issues:repairIssues(report),
    next:report.pass?'artist-review':'inspect-failures'}
}
