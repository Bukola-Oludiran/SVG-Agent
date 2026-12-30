import type {Stage} from './model'
import type {Projection} from './contour'
import {group,pair} from './ink'
import {type V,add} from '../space'

/** The same garment can appear in a crowd. Scope the definitions to
 * each outline without relying on a counter or the order of rendering. */
export function clipped(tag:string,d:string,art:string){
  if(!d||!art)return ''
  let hash=0
  for(let i=0;i<d.length;i++)hash=Math.imul(hash^d.charCodeAt(i),16777619)
  const id='sew-'+tag+'-'+(hash>>>0).toString(36)
  return `<defs><clipPath id="${id}"><path clip-rule="evenodd" d="${d}"/></clipPath></defs>`+
    group(tag,art,`clip-path="url(#${id})"`)
}
/** Keep the portrait and collar as editable drawings. A nearer sleeve
 * can hide only a part of either. A single depth for the entire jacket
 * puts a crossed arm behind the face and detaches the hand. */
export function armOverlap(v:Stage){
  let face='',collar=''
  function read(q:Projection,arm:(i:number)=>boolean){
    const {pt,depth}=v
    function cut(point:V,span:number,radius:number){
      const [x,y]=pt(point),center=depth(point)
      const isNear=(i:number)=>{
        if(!arm(i)||q.depth[i]!<=center+.086)return false
        const [u,w]=q.xy(i),d2=((u-x)**2+(w-y)**2)/10000
        if(d2>span*span)return false
        // Round the proxy towards the viewer. A sleeve beside the ear
        // can pass in front of the cheek and still miss the nose.
        return q.depth[i]!>center+Math.max(.086,Math.sqrt(Math.max(0,radius*radius-d2)))
      }
      if(!q.occupied.some(isNear))return ''
      const d=q.path(isNear,4,1)
      if(!d)return ''
      return `M${pair([x-360,y-360])}h720v720h-720Z`+d
    }
    face=cut(v.skull,1.24*v.cap,.478*v.cap)
    collar=cut(add(v.get('neck'),v.chest.z,.086),1.31,v.ama?.30:.26)
  }
  return {read,face:(art:string)=>face?clipped('behind-arm',face,art):art,
    collar:(art:string)=>collar?clipped('behind-sleeve',collar,art):art}
}
export type ReadArms=ReturnType<typeof armOverlap>['read']
