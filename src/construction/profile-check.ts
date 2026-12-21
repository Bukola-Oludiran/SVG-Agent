/** Compare design curves with the outside of the finished skin.
 * Intersections are performed in head space before ink or projection.
 * Every extremum of a triangle cut by a plane is on an edge. */
import type {MeshRecord} from './surface-ink'
import type {designSurface} from './profile-form'
import {lerp, type V} from './space'

type Volume = ReturnType<typeof designSurface>
const skinPart = /^(?:cranium|nose-bridge|(?:left|right)-(?:eyeball|upper-lid|lower-lid|ala)|(?:upper|lower)-lip-roll|parted|teeth|lower-teeth|tongue)$/
type Hit={value:number,part:string,offset:number}
const empty=(sign:number):Hit=>({value:-Infinity*sign,part:'',offset:0})
const names=['face','back','left','right'] as const
type Axis=typeof names[number]
import type {oralModel} from './oral'
import type {earModel} from './auricle'
type Ear=ReturnType<typeof earModel>
type SectionGuide=Record<Axis,number>
function inspect(levels:number[],meshes:MeshRecord[],guide:(y:number)=>SectionGuide,filter:(id:string)=>boolean,design?:Volume){
 const samples=levels.map(y=>({
   y,face:empty(1),back:empty(-1),left:empty(-1),right:empty(1),guide:guide(y),
 }))
 function edge(a:V,b:V,part:string){
   if(a[1]>b[1]){const c=a;a=b;b=c}
   let lo=0,hi=levels.length
   while(lo<hi){
     const mid=(lo+hi)>>1
     if(levels[mid]!<a[1]-1e-10)lo=mid+1
     else hi=mid
   }
   for(let i=lo;i<levels.length&&levels[i]!<=b[1]+1e-10;i++){
     const q=samples[i]!
     const t=b[1]-a[1]<1e-10?0:Math.max(0,Math.min(1,(q.y-a[1])/(b[1]-a[1])))
     const z=lerp(a[2],b[2],t)
     if(!part){
        q.guide.back=Math.min(q.guide.back,z)
        continue
     }
     const x=lerp(a[0],b[0],t)
     if(z>q.face.value)q.face={value:z,part,offset:x}
     if(z<q.back.value)q.back={value:z,part,offset:x}
     if(x<q.left.value)q.left={value:x,part,offset:z}
     if(x>q.right.value)q.right={value:x,part,offset:z}
   }
 }
 if(design){
 // The jaw hinge folds up under the skull. Sample every branch of the
 // rear design curve and retain the backmost point at each true height.
 const dense=Math.max(2000,levels.length*5)
 let prev=design.at(.5,design.floor)
 for(let i=1;i<=dense;i++){
   const next=design.at(.5,lerp(design.floor,.5,i/dense))
   edge(prev,next,'')
   prev=next
 }
 }
 const parts=new Set<string>()
 for(const {part,vertices,triangles,key} of meshes){
   const name=key.slice(part.owner.length+1+part.prefix.length)
   if(!filter(name))continue
   parts.add(name)
   for(const tri of triangles){
     for(let i=0;i<3;i++){
       const a=vertices[tri[i]!]!,b=vertices[tri[(i+1)%3]!]!
       edge(a,b,name)
     }
   }
 }
 if(!parts.size)throw Error('Missing volume. Use a finished head with planes enabled.')
 const statistics=(key:Axis)=>{
   let maximum=-1,index=-1,total=0,signed=0
   for(const [i,q] of samples.entries()){
      const delta=q[key].value-q.guide[key]
      if(!Number.isFinite(delta))throw Error('Missing section at height '+q.y)
      const d=Math.abs(delta)
      if(d>maximum){maximum=d;index=i}
      total+=d;signed+=delta
   }
   const worst=samples[index]!
   return {maximum,mean:total/samples.length,bias:signed/samples.length,y:worst.y,
     part:worst[key].part,expected:worst.guide[key],actual:worst[key].value}
 }
 const summary=Object.fromEntries(names.map(k=>[k,statistics(k)])) as Record<Axis,ReturnType<typeof statistics>>
 return {unit:'head height',parts:[...parts],count:samples.length,summary,samples}
}

/** The opening has no continuous skin across its middle. At the same
 * height, the closest point in profile may be on a lip, a tooth, the
 * lining or the cheek. Cut the continuous design independently of the
 * renderer and take the envelope of these objects. Keep the difference
 * from the original uncut profile in the report as a separate number. */
type Mouth=ReturnType<typeof oralModel>
function opening(f:Volume,m:Mouth,y:number) {
 if(y<=f.bottom||y>=f.top||f.gap<.0005)return f.outline(y)
 let z=-Infinity
 // Solve each vertical lip section at the requested height. Lateral
 // resolution is independent of the triangle and image resolutions.
 for(let i=0;i<=160;i++){
   const t=i/160
   const q=m.cut(t),a=y-q.y,b=Math.abs(a)-q.gap
   z=Math.max(z,f.bed(q.x,y))
   if(b<=0&&q.gap>0){
     z=Math.max(z,m.band(t,a/q.gap)[2])
   }else{
     const r=a>0?q.upperR:q.lowerR
     if(b>=0&&b<=r&&r>0)z=Math.max(z,m.lip(t,a>0,b/r)[2])
   }
 }
 if(m.show)for(const row of [m.core.upper,m.core.lower]){
   for(let i=0;i<=64;i++){
      const t=.5+i/128
      const start=row.at(t),end=row.at(t,1)
      if((y-start[1])*(y-end[1])>0)continue
      let lo=0,hi=1
      for(let k=0;k<16;k++){
         const mid=(lo+hi)*.5
         if((y>row.at(t,mid)[1])===(end[1]>start[1]))lo=mid
         else hi=mid
      }
      z=Math.max(z,row.at(t,(lo+hi)*.5)[2])
   }
 }
 return z
}

export function assessSections(design:Volume,meshes:MeshRecord[],steps:number,model:Mouth) {
 if(!Number.isInteger(steps)||steps<32||steps>3000)throw Error('Use 32 to 3000 cross sections.')
 // Include feature extrema and the two poles even if the sample grid misses them.
 const levels=Array.from(new Set([...Array.from({length:steps+1},(_,i)=>lerp(design.floor,.5,i/steps)),
   design.chinY,design.fold,design.lower,design.seam,design.upper,-.22,design.tip,.07])).sort((a,b)=>a-b)
 const head=inspect(levels,meshes,y=>({face:opening(design,model,y),back:design.behind(y),left:-design.width(y),right:design.width(y)}),
        id=>skinPart.test(id),design)
 if(!head.parts.includes('cranium'))throw Error('Missing the cranium mesh.')
 const lipRows=head.samples.filter(q=>q.y>=design.bottom-design.lowerR&&q.y<=design.top+design.upperR)
 const gap=lipRows.map(q=>Math.abs(q.face.value-q.guide.face))
 const uncut=lipRows.map(q=>Math.abs(q.face.value-design.outline(q.y)))
 return {...head,mouth:{count:gap.length,maximum:Math.max(...gap),mean:gap.reduce((a,b)=>a+b,0)/gap.length,
    uncutMaximum:Math.max(...uncut),aperture:lipRows.filter(q=>q.y>design.bottom&&q.y<design.top).length}}
}

/** Measure the ear separately. The ear projects outside the skull and
 * the attached edge deliberately sinks into the temple. */
export function assessEar(e:Ear,meshes:MeshRecord[],steps=120){
 if(!Number.isInteger(steps)||steps<20||steps>1200)throw Error('Use 20 to 1200 ear sections.')
 const levels=Array.from({length:steps+1},(_,i)=>e.base+i*e.height/steps)
 const report=inspect(levels,meshes,y=>{
   const {front,back,inside,outside}=e.section(Math.max(0,Math.min(1,(y-e.base)/e.height)))
   return {face:front,back,left:e.sign<0?-outside:inside,right:e.sign<0?-inside:outside}
 },id=>id===e.id+'-ear')
 const {face,back,left,right}=report.summary
 return {...report,summary:{anterior:face,posterior:back,outer:e.sign<0?left:right,inner:e.sign<0?right:left}}
}
