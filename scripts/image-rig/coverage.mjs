import { apply, drawing, wrap } from './surfaces.mjs'
import { render } from './review.mjs'
import { rgb, near } from './masks.mjs'

const defs=body=>body.match(/<defs>[\s\S]*?<\/defs>/g)?.join('')??''
const raster=(n,rows)=>render(drawing(n,rows),n).pixels
export function without(groups,ids) {
  return groups.map(g=>ids.includes(g.id)?{...g,body:defs(g.body)}:g)
}
function isolate(n,rows,ids) {
  return raster(n,rows.map(g=>ids.includes(g.id)?g:{...g,body:defs(g.body)}))
}

export function pose(groups,plan,manifest,sweep,value) {
  const {kind,targets,axis}=sweep
  if (kind==='blink'||kind==='gaze') {
    let result=groups
    const eyes=plan.patches.filter(p=>p.op==='eye'&&targets.includes(kind==='blink'?p.lid:p.pupil))
    if(eyes.length!==targets.length) throw new Error('Missing eye control')
    for (const eye of eyes) {
      const gaze=kind==='gaze'?axis.map(v=>v*value):[0,0]
      const lift=Math.min(0,gaze[1])*(sweep.lidLift??0)
      const open=eye.open.map((v,i)=>i%2?v+lift:v)
      result=apply(result,{...eye,open},kind==='blink'?value:0,gaze)
    }
    return result
  }
  return groups.map(g=>{
    if(!targets.includes(g.id)) return g
    let attr
    if(kind==='turn'){
      const part=manifest.parts.find(p=>p.id===g.id)
      const [x,y]=sweep.pivot??part.pivot.map((v,i)=>v+part.offset[i])
      attr='transform="rotate('+value+' '+x+' '+y+')"'
    }else if(kind==='shift'){
      attr='transform="translate('+axis.map(v=>v*value).join(' ')+')"'
    }else{
      attr='opacity="'+(1-value)+'"'
    }
    return {...g,body:'<g '+attr+'>'+g.body+'</g>'}
  })
}

export function changedPixels(a,b,n,box=[0,0,n,n]) {
  const [x,y,w,h]=box
  let count=0
  for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
    const p=(j*n+i)*4
    if(a.readUInt32LE(p)!==b.readUInt32LE(p))count++
  }
  return count
}

// A closed pose must be invariant when the underlying eye paint is removed.
export function closedLeaks(n,rows,eyes,pixels=raster(n,rows)) {
  const hidden=raster(n,without(rows,eyes.flatMap(e=>[e.white,e.pupil])))
  return eyes.map(e=>({eye:e.id,leaks:changedPixels(pixels,hidden,n,e.box)}))
}

// Encode horizontal pixel runs for the union of newly exposed surface and
// uncovered samples. Keep this overlay independent of the repaired painting.
export function overlay(n,mask) {
  const paths=['','','']
  for(let y=0;y<n;y++){
    let x=0
    while(x<n){
      const v=mask[y*n+x],start=x++
      while(x<n&&mask[y*n+x]===v)x++
      if(v)paths[v]+='M'+start+' '+y+'h'+(x-start)+'v1H'+start+'Z'
    }
  }
  return wrap(n,[1,2].map(k=>paths[k]?'<path fill="'+(k===1?'#44f4de':'#ff2250')+'" d="'+paths[k]+'"/>':'').join(''))
}

function validate(s,groups) {
  const all=[...s.targets,...s.support]
  if (new Set(all).size!==all.length || !all.every(id=>groups.some(g=>g.id===id)))throw new Error('Invalid sweep parts')
  const order=id=>groups.findIndex(g=>g.id===id)
  if(!s.support.every(id=>s.targets.some(t=>order(id)<order(t))))throw new Error('Support must be behind the target')
  if (!s.values.includes(0)||new Set(s.values).size!==s.values.length)throw new Error('Include a zero pose and distinct samples')
  if (['blink','remove'].includes(s.kind)&&(!s.values.includes(1)||s.values.some(v=>v<0||v>1)))
    throw new Error('Include complete closure or removal')
  if (['shift','gaze'].includes(s.kind)&&!s.axis)throw new Error('Missing motion axis')
}

export function sweepCoverage({groups},plan,manifest,sweep) {
  const {size:n}=manifest
  validate(sweep,groups)
  const { targets, support, values, kind, anchors }=sweep
  const eyes=plan.patches.filter(p=>p.op==='eye'&&targets.includes(p.lid))
  const target0=isolate(n,groups,targets)
  const back=isolate(n,groups,support)
  const stop=Math.max(...targets.map(id=>groups.findIndex(g=>g.id===id)))
  const front=isolate(n,groups,groups.slice(stop+1).map(g=>g.id))
  const expected=sweep.color&&rgb(sweep.color)
  const mask=new Uint8Array(n*n), frames=[]
  const samples=values.map(value=>{
    const rows=pose(groups,plan,manifest,sweep,value)
    frames.push(rows)
    const current=isolate(n,rows,targets)
    const pixels=raster(n,rows)
    let revealed=0,gaps=0,paint=0
    for(let i=0;i<n*n;i++){
      const p=i*4
      if(current[p+3]>0)paint++
      // Lids reveal the globe as they reopen. Count both directions.
      const was=target0[p+3], now=current[p+3]
      const exposed=kind==='blink'?now-was>=128:was-now>=128
      if(!exposed || front[p+3]>8)continue
      revealed++
      const gap=back[p+3]<248 || (expected&&now===0&&!near(pixels,p,expected,sweep.tolerance))
      if(gap)gaps++
      mask[i]=gap?2:Math.max(mask[i],1)
    }
    const contacts=anchors.map(([x,y])=>{
      let shared=0
      for(let j=y-6;j<=y+6;j++)for(let i=x-6;i<=x+6;i++){
        if(j<0||j>=n||i<0||i>=n)continue
        const a=(j*n+i)*4+3
        if(current[a]>=128 && front[a]>=128)shared++
      }
      return shared
    })
    const closure=kind==='blink'&&value===1?closedLeaks(n,rows,eyes,pixels):[]
    const visible=kind==='gaze'?targets.map(id=>changedPixels(pixels,raster(n,without(rows,[id])),n)):[]
    const pass=visible.every(count=>count>0)&&!gaps && contacts.every(count=>count>=20) && closure.every(e=>!e.leaks) &&
      (kind==='remove'&&value===1 ? paint===0 : paint>0)
    return {value,revealed,gaps,paint,visible,contacts,closure,pass}
  })
  const area=mask.reduce((sum,v)=>sum+(v>0),0)
  return { frames,overlay:overlay(n,mask),result:{...sweep,area,samples,pass:area>0&&samples.every(s=>s.pass)} }
}

// Hide all specified controls together. This finds old ink on opaque paint
// even where changing the alpha of one control would not reveal a hole.
export function inspectPlate(n,groups,{hide,regions}) {
  if(!hide.every(id=>groups.some(g=>g.id===id)))throw new Error('Unknown hidden part')
  const rows=without(groups,hide)
  const pixels=raster(n,rows),mask=new Uint8Array(n*n)
  const checks=regions.map(({id,box,color,tolerance})=>{
    const [x,y,w,h]=box
    if(x<0||y<0||x+w>n||y+h>n)throw new Error('Invalid plate bounds')
    const target=rgb(color)
    let gaps=0
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
      const q=j*n+i,p=q*4
      const gap=pixels[p+3]<248||!near(pixels,p,target,tolerance)
      if(gap)gaps++
      mask[q]=gap?2:Math.max(1,mask[q])
    }
    return {id,box,color,tolerance,gaps,pass:gaps===0}
  })
  return {svg:drawing(n,rows),overlay:overlay(n,mask),result:{checks,pass:checks.every(c=>c.pass)}}
}
