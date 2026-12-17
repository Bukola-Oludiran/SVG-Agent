import { drawing, wrap } from './surfaces.mjs'
import { render } from './review.mjs'

// Test isolated ink, composited ownership and the middle of each joint.
// An opaque stage must never count as a connection.
export function inspectJoints(n,groups,strips) {
  const cache=new Map()
  function pixels(id) {
    if(!cache.has(id)) cache.set(id,render(drawing(n,groups.filter(g=>g.id===id)),n).pixels)
    return cache.get(id)
  }
  const index=id=>groups.findIndex(g=>g.id===id)
  const composite=render(drawing(n,groups),n).pixels
  const marks=[]
  const tests=strips.map(({id,front,under,points})=>{
    if(index(under)<0||index(front)<0||points.length<3)throw new Error('Invalid contact '+id)
    const noBack=render(drawing(n,groups.filter(g=>g.id!==under)),n).pixels
    const checks=points.map(([x,y])=>{
      const p=4*(Math.round(y)*n+Math.round(x))
      const ok=index(front)>index(under)&&pixels(front)[p+3]>=248&&pixels(under)[p+3]>=248&&
        composite.readUInt32LE(p)===noBack.readUInt32LE(p)
      marks.push('<circle cx="'+x+'" cy="'+y+'" r="3" fill="'+(ok?'#44f4de':'#ff2250')+'"/>')
      return ok
    })
    const count=checks.filter(Boolean).length
    const mid=Math.floor(checks.length/2)
    const pass=checks.length===17?count>=14&&checks.slice(mid-2,mid+3).every(Boolean):count===checks.length
    return {id,front,under,count,total:checks.length,pass}
  })
  return {tests,overlay:wrap(n,marks.join('')),pass:tests.every(t=>t.pass)}
}

// Calibrated for the technician's uniform. Compare actual sleeve ink with
// the approved outer edge at the midpoint, independently of the pivots.
export function sleeveEdge(n,groups,upper) {
  const pixels=render(drawing(n,groups.filter(g=>g.id==='sleeve')),n).pixels
  for(let v=-120;v<=0;v++){
    const [x,y]=upper(98,v).map(Math.round)
    if(pixels[(y*n+x)*4+3]>=128)return {edge:-v,pass:-v>=40&&-v<=65}
  }
  return {edge:null,pass:false}
}
