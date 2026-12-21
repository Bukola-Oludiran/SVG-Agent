import {z} from 'zod'
import {prepareDrawing,type ConstructionPlan} from './index'
import {det,xy,type P} from './space'
import {expandRecipe} from './recipe'
import {projectStroke,inkTrace,surfaceSet,type MeshRecord,type Trace} from './surface-ink'
/** Points use drawing coordinates with Y up and the page edges at ±1. */
export function attachInk(input:ConstructionPlan,strokes:Trace[]){
 const plan=expandRecipe(input)
 if(plan.sheet||plan.camera?.projection==='curvilinear')throw Error('Attach ink in one rectilinear or orthographic view. You can turn it afterwards.')
 const traces=z.array(inkTrace).min(1).max(160).parse(strokes)
 const wanted=new Set(traces.map(t=>t.mesh))
 const meshes=new Map<string,MeshRecord>()
 prepareDrawing({...plan,layers:['ink']},undefined,undefined,m=>{
   if(wanted.has(m.key))meshes.set(m.key+'/'+m.index,m)
 })
 let budget=0
 const extra=traces.map(t=>{
   const m=meshes.get(t.mesh+'/'+t.index)
   if(!m)throw Error('No surface '+t.mesh+' at index '+t.index)
   if((budget+=m.triangles.length*t.points.length)>8000000)throw Error('Attach fewer strokes at one time.')
   return projectStroke(t,m)
 })
 const details=surfaceSet.parse([...(plan.details??[]),...extra])
 const result={...plan,details}
 if(JSON.stringify(result).length>131072)throw Error('The expanded study exceeds 128 KiB')
 return result
}

export type InkSurface={
 mesh:string
 index:number
 item:string
 vertices:number
 faces:number
 min:P
 max:P
 depth?:number
}

/** Projected bounds use the same frame as a trace. At a cursor the first
 * hit is the closest surface, including the far side of another object
 * only as a separate entry. Curved lenses must be changed before drawing. */
export function inkSurfaces(input:ConstructionPlan,cursor?:P,item?:string):InkSurface[]{
 const plan=expandRecipe(input)
 if(plan.sheet||plan.camera?.projection==='curvilinear')throw Error('Locate ink in one rectilinear or orthographic view.')
 const at=cursor===undefined?undefined:xy.parse(cursor)
 const list:InkSurface[]=[]
 prepareDrawing({...plan,layers:['ink']},undefined,undefined,({part,key,index,vertices,triangles})=>{
   if(item&&item!==part.owner)return
   const min:P=[Infinity,Infinity], max:P=[-Infinity,-Infinity]
   const pixel=vertices.map(v=>{
      const pt=part.project(v)
      for(const k of [0,1] as const){min[k]=Math.min(min[k],pt.p[k]);max[k]=Math.max(max[k],pt.p[k])}
      return pt
   })
   const entry:InkSurface={mesh:key,index,item:part.owner,vertices:vertices.length,faces:triangles.length,min,max}
   if(at){
      if(at[0]<min[0]||at[0]>max[0]||at[1]<min[1]||at[1]>max[1])return
      let q=-Infinity
      for(const [i,j,k] of triangles){
         const a=pixel[i!]!, b=pixel[j!]!, c=pixel[k!]!
         const area=det(a.p,b.p,c.p)
         if(Math.abs(area)<1e-11)continue
         const u=det(b.p,c.p,at)/area,v=det(c.p,a.p,at)/area,w=1-u-v
         if(Math.min(u,v,w)<-1e-10)continue
         q=Math.max(q,u*a.q+v*b.q+w*c.q)
      }
      if(q===-Infinity)return
      entry.depth=part.cam.ortho?-q:1/q
   }
   list.push(entry)
 })
 return at?list.sort((a,b)=>a.depth!-b.depth!):list
}
