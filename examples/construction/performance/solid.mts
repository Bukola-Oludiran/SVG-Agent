/** Training-only visibility test. Capture the actual model vertices and
 * triangles once per drawing. Rotate only the camera. Project the complete
 * triangle soup and resolve depth independently at pixel centres. */
import {prepareDrawing,type ConstructionPlan} from '../../../src/construction'
import {type Camera,type V} from '../../../src/construction/space'
export type Region=(key:string,owner:string,p:V)=>number
export function scene(plan:ConstructionPlan,region:Region){
 const points:number[]=[],faces:number[]=[],owners:number[]=[]
 let highest=0
 prepareDrawing({...plan,layers:['values'],light:{mode:'flat'},spot:undefined},undefined,undefined,mesh=>{
   const start=points.length/3
   for(const v of mesh.vertices){
     const p=mesh.part.world(v)
     points.push(...p)
     const k=region(mesh.key.slice(mesh.part.owner.length+1),mesh.part.owner,p)
     if(!(Number.isInteger(k)&&k>=0&&k<30))throw Error('Bad region')
     owners.push(k);highest=Math.max(highest,k)
   }
   for(const q of mesh.triangles)faces.push(q[0]!+start,q[1]!+start,q[2]!+start)
 })
 const pos=new Float64Array(points),tris=new Uint32Array(faces),at=new Uint8Array(owners)
 const n=pos.length/3,regions=highest+1
 const xy=new Float64Array(pos.length)
 const render=(cam:Camera,size=196)=>{
   const entries=size*size,owner=new Int8Array(entries).fill(-1)
   const depth=new Float64Array(entries).fill(-Infinity),mask=new Uint32Array(entries)
   const all=new Uint32Array(regions),count=new Uint32Array(regions)
   const left=new Float64Array(regions).fill(size),right=new Float64Array(regions),up=left.slice(),down=right.slice()
   const top=new Uint32Array(regions),perimeter=new Uint32Array(regions)
   const [x0,y0,z0]=cam.eye,[ax,ay,az]=cam.right,[bx,by,bz]=cam.up,[dx,dy,dz]=cam.toward
   const f=size/2*(cam.ortho?2/cam.view.span:cam.lens.focal)
   const cx=(cam.view.shift[0]+1)*size/2-.5,cy=(1-cam.view.shift[1])*size/2-.5
   let clipped=false
   if(cam.curved)throw Error('Use a central or parallel lens')
   for(let i=0;i<pos.length;i+=3){
     const x=pos[i]!-x0,y=pos[i+1]!-y0,z=pos[i+2]!-z0
     const h=-(dx*x+dy*y+dz*z)
     if(h<.00001)throw Error('Eye inside study volume')
     const k=cam.ortho?f:f/h
     const u=cx+k*(ax*x+ay*y+az*z),v=cy-k*(bx*x+by*y+bz*z)
     xy[i]=u;xy[i+1]=v;xy[i+2]=cam.ortho?-h:1/h
     if(u<-.5||v<-.5||u>size-.5||v>size-.5)clipped=true
     const r=at[i/3]!
     if(left[r]!>u)left[r]=u
     if(right[r]!<u)right[r]=u
     if(up[r]!>v)up[r]=v
     if(down[r]!<v)down[r]=v
   }
   for(let i=0;i<tris.length;i+=3){
     const a=tris[i]!*3,b=tris[i+1]!*3,c=tris[i+2]!*3
     const x=xy[a]!,y=xy[a+1]!,u=xy[b]!,v=xy[b+1]!,r=xy[c]!,s=xy[c+1]!
     const x1=Math.max(0,Math.ceil(Math.min(x,u,r))),x2=Math.min(size-1,Math.floor(Math.max(x,u,r)))
     if(x1>x2)continue
     const y1=Math.max(0,Math.ceil(Math.min(y,v,s))),y2=Math.min(size-1,Math.floor(Math.max(y,v,s)))
     if(y1>y2)continue
     const den=(u-x)*(s-y)-(v-y)*(r-x)
     if(Math.abs(den)<1e-9)continue
     const ia=(s-y)/den,ib=(x-r)/den,ic=(y-v)/den,id=(u-x)/den
     const z=xy[a+2]!,zh=xy[b+2]!-z,zv=xy[c+2]!-z
     const group=at[tris[i]!]!,bit=1<<group
     for(let j=y1;j<=y2;j++)for(let q=x1;q<=x2;q++){
        const t=(q-x)*ia+(j-y)*ib,w=(q-x)*ic+(j-y)*id
        if(t<0||w<0||t+w>1)continue
        const m=j*size+q
        if(!(mask[m]!&bit)){mask[m]=mask[m]!|bit;all[group]=all[group]!+1}
        const d=z+zh*t+zv*w
        if(d>depth[m]!){depth[m]=d;owner[m]=group}
     }
   }
   for(let i=0;i<entries;i++){
      const k=owner[i]!
      if(k<0)continue
      count[k]=count[k]!+1
      for(const d of [-1,1,size,-size]){
        const v=owner[i+d]
        if(v!==k)perimeter[k]=perimeter[k]!+1
        if(v===-1)top[k]=top[k]!+1
      }
   }
   const seen=(k:number)=>count[k]!/Math.max(1,all[k]!)
   const edge=(k:number)=>top[k]!/Math.max(1,perimeter[k]!)
   const width=(k:number)=>Math.max(0,right[k]!-left[k]!)
   const height=(k:number)=>Math.max(0,down[k]!-up[k]!)
   return {size,owner,mask,count,all,seen,edge,width,height,clipped}
 }
 return {n,regions,faces:tris.length/3,render}
}
