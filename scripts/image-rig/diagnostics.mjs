// Surface the failing owner and sample in CLI output without dumping masks or SVG.
// The full precision measurements remain in parts.json and coverage.json.
export function partIssues({pending,tests,segmented}){
  const issues=pending.map(id=>({kind:'review',id}))
  for(const {id,op,pass} of tests)if(!pass)issues.push({kind:'edit',id,op})
  for(const row of segmented){
    if(row.pass)continue
    const {size,dark,light,foreground,regions}=row
    if(Math.max(light,dark)>15||foreground===null||foreground>22)
      issues.push({kind:'composite',size,dark,light,foreground})
    for(const {id,mean,severe,pass} of regions)
      if(!pass)issues.push({kind:'region',id,size,mean,severe})
  }
  return issues
}

export function repairIssues(report){
  const issues=[]
  for(const edit of report.edits)if(!edit.pass)issues.push({kind:'bounds',id:edit.id})
  for(const sweep of report.sweeps){
    if(!sweep.area)issues.push({kind:'empty-sweep',id:sweep.id})
    for(const {value,pass,gaps,paint,closure,contacts,visible} of sweep.samples)
      if(!pass)issues.push({kind:'pose',id:sweep.id,value,gaps,paint,closure,contacts,visible})
  }
  for(const {pass,id,gaps} of report.plate?.after.checks??[])
    if(!pass)issues.push({kind:'plate',id,gaps})
  for(const [index,pose] of (report.sleeve??[]).entries())
    if(!pose.pass)issues.push({kind:'sleeve',index})
  return issues
}
