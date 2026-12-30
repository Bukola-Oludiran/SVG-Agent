/** Check the actual 3D vertices of each portrait, before ink thickness.
 * The seven cameras come from the corresponding action set. Each body is
 * paired with both designs. The stress run adds a large authored turn and
 * checks the old and new pivots in the same frame. */
import {writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {bodies,keys,shot,photos,type Actor} from '../poses.mts'
import {prepareDrawing,lifeHeadPlan} from '../../../src/construction/index.ts'
import {stage,type Stage} from '../../../src/construction/life/model.ts'
import {editLifePose} from '../../../src/construction/life/adjust.ts'
import {dist,dot,sub,type V} from '../../../src/construction/space.ts'
import {bounds,closeUp} from './crop.mts'

function geometry(actor:Actor){
  const {plan,mount:origin}=lifeHeadPlan({actor,expression:'listen'})
  const coords:number[]=[]
  let radius=0
  prepareDrawing(plan,undefined,undefined,m=>{
    for(const u of m.vertices){
      const point=sub(m.part.world(u),origin)
      radius=Math.max(radius,dist(point,bounds[actor].center))
      coords.push(...point)
    }
  })
  assert(coords.length>90000&&radius<bounds[actor].radius,actor+' radius '+radius+' outside the study frame')
  return {points:Float64Array.from(coords),radius}
}
function box(v:Stage,points:Float64Array){
  const {cap,head}=v
  const a=cap*dot(head.x,v.x),b=cap*dot(head.y,v.x),c=cap*dot(head.z,v.x)
  const d=-cap*dot(head.x,v.y),e=-cap*dot(head.y,v.y),f=-cap*dot(head.z,v.y)
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
  for(let i=0;i<points.length;i+=3){
    const x=points[i]!,y=points[i+1]!,z=points[i+2]!
    const u=x*a+y*b+z*c,w=x*d+y*e+z*f
    left=Math.min(left,u);right=Math.max(right,u)
    top=Math.min(top,w);bottom=Math.max(bottom,w)
  }
  return {left,right,top,bottom}
}
const summary:Record<string,unknown>={}
const failures=[]
for(const actor of ['oru','ama'] as const){
 const {points,radius}=geometry(actor)
 const rows=[]
 for(const turn of [[0,0,0],[54,-27,19]] as V[]){
   let n=0,clippedBefore=0,clippedAfter=0,minimum=Infinity
   for(const body of bodies)for(const name of keys){
     const base=shot(actor,name,undefined,{},body).pose
     const moved=editLifePose(base,[{part:'neck',turn}])
     for(const [slot]of photos(name).entries()){
       const v=stage(shot(actor,name,slot,{pose:moved},body))
       const z=box(v,points)
       const q=closeUp(v,base.points.head!)
       const p=v.symbol('neck'),head=v.pt(v.skull)
       const oldX=(p[0]+.51*(head[0]-p[0]))*.01,oldY=(p[1]-47*v.cap)*.01
       function margin(zoom:number,x:number,y:number){
          let free=Infinity
          for(const u of [base.points.head!,v.get('head')]){
            const k=v.pt(u),cx=k[0]/100-x,cy=k[1]/100-y
            free=Math.min(free,232+(cx+z.left)*zoom,232-(cx+z.right)*zoom,240+(cy+z.top)*zoom,240-(cy+z.bottom)*zoom)
          }
          return free
       }
       const before=margin(196/v.cap,oldX,oldY),after=margin(q.zoom,...q.anchor)
       minimum=Math.min(minimum,after)
       n++
       if(before<0)clippedBefore++
       if(after<0){clippedAfter++;failures.push({actor,body,name,slot,turn,before,after})}
     }
   }
   rows.push({turn,n,clippedBefore,clippedAfter,minimumMarginPx:minimum})
 }
 summary[actor]={vertices:points.length/3,radius,rows}
}
console.log(JSON.stringify(summary))
assert.equal(failures.length,0)
writeFileSync(process.argv[2]!,JSON.stringify({test:'Detailed head mesh at 464 x 480. No ink width. Seven cameras per pose. Includes both pivot positions.',summary},null,2)+'\n')
