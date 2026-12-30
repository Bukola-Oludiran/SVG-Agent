/** A shared print frame for the two neck-study drawings. The head can
 * lie below the collar. Project the skull before deciding where to crop. */
import {move,type Stage} from '../../../src/construction/life/model.ts'
import {add,sub,clamp,type V,type P} from '../../../src/construction/space.ts'

// The spheres enclose the detailed heads with their hair and accessories.
// Centers are offsets from the mount in the head frame, in head heights.
// crop_check.mts checks every character vertex against its sphere.
export const bounds={
  oru:{center:[0,.30,.059] as V,radius:.81},
  ama:{center:[0,.132,-.009] as V,radius:.74}
}
export function closeUp(v:Stage,otherPivot?:V){
  const {cap,head,pt}=v
  const width=464,height=480
  const p=v.symbol('neck'),c=pt(v.skull)
  const anchor=v.get('head')
  const {center:[x,y,z],radius}=bounds[v.job.actor]
  const volume=move(anchor,head,x*cap,y*cap,z*cap)
  const ends=[pt(volume)]
  if(otherPivot)ends.push(pt(add(volume,sub(otherPivot,anchor))))
  const r=100*cap*radius,collar=42*cap
  const minX=Math.min(p[0]-collar,...ends.map(k=>k[0]-r))
  const maxX=Math.max(p[0]+collar,...ends.map(k=>k[0]+r))
  const minY=Math.min(p[1]-collar,...ends.map(k=>k[1]-r))
  const maxY=Math.max(p[1]+collar,...ends.map(k=>k[1]+r))
  const scale=Math.min(1.96/cap,width/(maxX-minX),height/(maxY-minY))
  const halfX=width/(2*scale),halfY=height/(2*scale)
  const px=clamp(p[0]+.51*(c[0]-p[0]),maxX-halfX,minX+halfX)
  const py=clamp(p[1]+.68*(c[1]-p[1]),maxY-halfY,minY+halfY)
  return {anchor:[px*.01,py*.01] as P,width,height,zoom:scale*100}
}
