/** Fit editable contours to the visible material and value boundaries.
 * Emit the same closed path for the ground and its printed silhouette.
 * Internal creases end at a third surface, even where two folds meet. */
import type {P} from '../space'
import {fair} from './contour'
import {curve} from './ink'
import {Dye,Form,tones,type inks} from './head-paint'
import type {PlateView} from './head-depth'

export type ColourMap=ReturnType<typeof inks>
type Edges=Map<number,number>
export function deposit(edges:Edges,i:number,k:number){
  edges.set(i,(edges.get(i)??0)|(1<<k))
}
export function trace(edges:Edges,view:PlateView,soft:number,minimum:number){
  const {w,xy,scale}=view,step=100/scale
  const delta=[1,w,-1,-w]
  let d=''
  for(const start of edges.keys())while(edges.has(start)){
    let i=start,area=0,k=0
    const ps:P[]=[]
    do{
      const bits=edges.get(i)!
      if(!bits)throw Error('Open portrait contour')
      if(bits&(1<<((k+1)&3)))k=(k+1)&3
      else if(!(bits&(1<<k)))k=bits&(1<<((k+3)&3))?(k+3)&3:(k+2)&3
      const left=bits&~(1<<k)
      if(left)edges.set(i,left)
      else edges.delete(i)
      if(k===1||k===3)area+=(k===1?1:-1)*(i%w)
      ps.push(xy(i));i+=delta[k]!
    }while(i!==start)
    if(Math.abs(area)*step*step<minimum)continue
    const loop=fair(ps,step,true,soft)
    if(loop.length>2)d+=curve(loop,true,.81)
  }
  return d
}
type ArcMap=Map<number,number[]>
export function connect(q:ArcMap,a:number,b:number){
  const A=q.get(a),B=q.get(b)
  if(A)A.push(b);else q.set(a,[b])
  if(B)B.push(a);else q.set(b,[a])
}
export function draw(q:ArcMap,view:PlateView,min:number,soft:number){
  const {scale,xy}=view,step=100/scale
  const arcs:P[][]=[]
  function follow(start:number){
    const ps=[xy(start)]
    let a=start
    do{
      const out=q.get(a)!
      if(!out.length)break
      const b=out.pop()!,back=q.get(b)!
      back.splice(back.indexOf(a),1)
      a=b;ps.push(xy(a))
    }while(a!==start)
    if(ps.length*step<min)return
    const loop=a===start
    if(loop)ps.pop()
    const out=fair(ps,step,loop,soft)
    if(out.length>1)arcs.push(loop?[...out,out[0]!]:out)
  }
  for(const [a,b] of q)if(b.length===1)follow(a)
  for(const [a,b] of q)while(b.length)follow(a)
  return arcs
}
export function contours(c:PlateView,{pigment,shape,tone}:ColourMap,mask:boolean){
  const {ids,w,n,depth,scale}=c
  const regions=Array.from({length:Dye.Count*tones},():Edges=>new Map())
  const joins=Array.from({length:4},():ArcMap=>new Map())
  const outer:Edges=new Map()
  let x0=c.w,y0=c.h,x1=-1,y1=-1
  // Share a boundary between adjacent finishes. Draw every material at
  // full coverage below its light and shadow, including at a three-way join.
  function side(i:number,j:number,p:number,q:number,a:number,b:number){
    const l=pigment[i]!,r=pigment[j]!
    if(!l&&!r)return
    if(l!==r){
      if(!l)deposit(outer,q,b)
      if(!r)deposit(outer,p,a)
      if(mask)return
      if(l>Dye.Skin)deposit(regions[l]!,p,a)
      if(r>Dye.Skin)deposit(regions[r]!,q,b)
    }
    const u=tone[i]!,v=tone[j]!
    if(u!==v||l!==r){
      if(u)deposit(regions[Dye.Count*u+l]!,p,a)
      if(v)deposit(regions[Dye.Count*v+r]!,q,b)
    }
    if(!l||!r||ids[i]===ids[j]||mask)return
    const x=shape[i]!,y=shape[j]!
    if(x===Form.Work||y===Form.Work){
      const gap=Math.abs(depth[i]!-depth[j]!)
      if(gap>.036||x!==y)connect(joins[0]!,p,q)
      else if(gap>.008&&l===r)connect(joins[3]!,p,q)
    }else if((x===Form.Fabric||x===Form.Collar)&&(y!==Form.Fabric&&y!==Form.Collar)
      ||(y===Form.Fabric||y===Form.Collar)&&(x!==Form.Fabric&&x!==Form.Collar))connect(joins[0]!,p,q)
    else if(l===Dye.Skin&&r===l){
      if(x===Form.Neck||y===Form.Neck)connect(joins[0]!,p,q)
      else if(x===Form.Ear||y===Form.Ear)connect(joins[1]!,p,q)
      else if((x===Form.Bridge||y===Form.Bridge)&&Math.abs(depth[i]!-depth[j]!)>.009)
        connect(joins[2]!,p,q)
    }else if(l===Dye.Hair&&r===l&&Math.abs(depth[i]!-depth[j]!)>.009)connect(joins[3]!,p,q)
    else if(l===r&&l===Dye.Brass)connect(joins[2]!,p,q)
  }
  for(let i=w;i<n-w;i++){
    if(!ids[i]&&!ids[i+1]&&!ids[i+w])continue
    if(pigment[i]){
      const x=i%w,y=Math.floor(i/w)
      if(x<x0)x0=x
      if(x>x1)x1=x
      if(y<y0)y0=y
      if(y>y1)y1=y
    }
    side(i,i+1,i+1,i+w+1,1,3)
    side(i,i+w,i+w+1,i+w,2,0)
  }
  const step=100/scale,thin=Math.min(.61,.25+step*.33)
  const edge=trace(outer,c,thin,.13)
  function field(m:number,t:number){
    const fine=m===Dye.Freckle||m===Dye.Flash||m===Dye.Pupil||m===Dye.Iris
    const smooth=m===Dye.Hair||m===Dye.Skin?thin:thin*.61
    const w=t&&m===Dye.Skin&&t!==4?1.66:1
    return trace(regions[Dye.Count*t+m]!,c,fine?.131:smooth*w,fine?.024:t>=6?.35:t?.129*w:.059)
  }
  const bounds=[(x0-c.ox-.5)*step,(y0-c.oy-.5)*step,(x1-c.ox+.5)*step,(y1-c.oy+.5)*step] as const
  return {edge,field,bounds,seams:joins.map((map,k)=>draw(map,c,k===3?2.3:.91,thin))}
}

/** Trace the visible portion of a transparent surface without writing
 * it to the depth buffer. Coordinates in region() are in camera units. */
export function clearPane(c:PlateView,x:number,y:number,r:number,region:(u:number,v:number,z:number,field:number)=>boolean){
  const {w,h,ox,oy,scale,depth}=c
  const edges:Edges=new Map()
  const x0=Math.max(1,Math.floor(ox+scale*(x-r))-1),x1=Math.min(w-2,Math.ceil(ox+scale*(x+r))+1)
  const y0=Math.max(1,Math.floor(oy-scale*(y+r))-1),y1=Math.min(h-2,Math.ceil(oy-scale*(y-r))+1)
  const above=new Uint8Array(x1-x0+2)
  for(let j=y0;j<=y1;j++){
    let last=false
    for(let i=x0;i<=x1;i++){
      const k=j*w+i
      const inside=i!==x0&&j!==y0&&i!==x1&&j!==y1&&region((i-ox)/scale-x,(oy-j)/scale-y,depth[k]!,c.ids[k]!)
      if(inside!==last)deposit(edges,inside?k+w:k,inside?3:1)
      if(inside!==!!above[i-x0])deposit(edges,inside?k:k+1,inside?0:2)
      last=inside;above[i-x0]=+inside
    }
  }
  return trace(edges,c,.22,.136)
}
