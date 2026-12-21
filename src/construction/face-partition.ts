/** Partition the page, keeping each triangle in just one leaf. A wide
 * scene with a small portrait otherwise repeats the same minute features
 * across hundreds of candidate lists. Bounds are conservative and use
 * the projected coordinates of the hidden-line solver. */
import type {Face} from './visibility'
type Node={left:number;right:number;bottom:number;top:number;end:number;faces?:Face[]}

export class FacePartition {
  private nodes:Node[]=[]
  constructor(faces:Face[]){
    const visible=faces.filter(f=>f.lo[0]<=1&&f.lo[1]<=1&&f.hi[0]>=-1&&f.hi[1]>=-1)
    if(visible.length)this.split(visible)
  }
  private split(items:Face[]){
    let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
    for(const f of items){
      left=Math.min(left,f.lo[0]);right=Math.max(right,f.hi[0])
      bottom=Math.min(bottom,f.lo[1]);top=Math.max(top,f.hi[1])
      const x=f.lo[0]+f.hi[0],y=f.lo[1]+f.hi[1]
      x0=Math.min(x0,x);x1=Math.max(x1,x)
      y0=Math.min(y0,y);y1=Math.max(y1,y)
    }
    const node:Node={left,right,bottom,top,end:0}
    this.nodes.push(node)
    if(items.length<=6)node.faces=items.sort((a,b)=>Math.abs(b.area)-Math.abs(a.area))
    else{
      const axis=x1-x0>y1-y0?0:1
      const half=Math.floor(items.length/2)
      items.sort((a,b)=>(a.lo[axis]+a.hi[axis])-(b.lo[axis]+b.hi[axis]))
      this.split(items.slice(0,half))
      this.split(items.slice(half))
    }
    node.end=this.nodes.length
  }
  *query(x0:number,x1:number,y0:number,y1:number){
    for(let i=0;i<this.nodes.length;){
      const q=this.nodes[i]!
      if(q.left>x1||q.right<x0||q.bottom>y1||q.top<y0){
         i=q.end
         continue
      }
      if(q.faces)yield q.faces
      i++
    }
  }
}
