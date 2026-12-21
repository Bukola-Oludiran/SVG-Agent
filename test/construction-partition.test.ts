import {describe,it,expect} from 'vitest'
import {FacePartition} from '../src/construction/face-partition'
import {face,Visibility,type Face} from '../src/construction/visibility'
import {camera,type V} from '../src/construction/space'

describe('Visibility in a wide drawing with portrait detail',()=>{
  const lens=camera({projection:'orthographic',span:2,target:[0,0,0]})
  const mark=(id:string,q:V,width:number,height:number):Face=>{
     const a=q,b:V=[q[0]+width,q[1],q[2]],c:V=[q[0],q[1]+height,q[2]]
     return face(lens,a,b,c,[lens.project(a),lens.project(b),lens.project(c)],'test',id,'#334455')!
  }
  const small=Array.from({length:413},(_,i)=>mark('m'+i,[-.987+(i*61%412)/211,-.962+(i*127%911)/478,.12+i%7*.09],
     .015+(i%23)/133,.011+(i%8)/67))
  it('visits a crossing triangle at most once and drops no boundary contacts',()=>{
     const tree=new FacePartition(small)
     for(const [i,f] of small.entries()){
        if(i%4)continue
        const x=f.lo[0],y=f.hi[1],w=.024+(i%31)*.008
        const left=Math.max(-1,x-w),top=Math.min(1,y)
        const right=Math.min(1,x+w),bottom=Math.max(-1,y-1.3*w)
        const found=Array.from(tree.query(left,right,bottom,top)).flat()
        const seen=new Set(found)
        expect(seen.size).toEqual(found.length)
        for(const q of small){
           if(q.lo[0]<=right&&q.lo[1]<=top&&q.hi[0]>=left&&q.hi[1]>=bottom)expect(seen.has(q)).toBe(true)
        }
     }
  })
  it('agrees with the standard solver when the same scene crosses the detail threshold',()=>{
     const off=mark('outside',[4,0,.8],.16,.19)
     const a=new Visibility(small),b=new Visibility([...small,...Array<Face>(85001).fill(off)])
     for(let i=0;i<48;i++){
       const start=lens.project([-1,i/24-1,.45])
       const end=lens.project([1,Math.sin(i),.28])
       expect(b.visible(start,end,1e-8)).toEqual(a.visible(start,end,1e-8))
     }
  })
})

