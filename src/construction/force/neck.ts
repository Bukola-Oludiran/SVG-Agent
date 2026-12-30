/** Register a Force pose in the same head-local coordinate system as a
 * Life portrait. Force figures already carry a cervical surface. Reuse it
 * along with the exact cut of the study collar. */
import {type V,X,Y,Z,range,sample,tau,dot,sub} from '../space'
import type {Study} from './view'
import type {Shell} from '../life/contour'
import {headSurface,faceStyle} from '../head'
import {jawModel} from '../jaw'
import {group,lake,vermilion} from './pen'
import type {ConstructionPlan} from '../index'

export function collarPoint(v:Study,height:number,depth:number,u:number){
  const a=tau*u,r=v.ama?.342:.315
  return v.pose.girdle.point([v.mirror*r*Math.sin(a),height-.069*Math.cos(a),.023+depth*Math.cos(a)])
}
export function inHead(v:Study,p:V):V{
  const {head}=v.pose,q=sub(p,head.at)
  return [v.mirror*dot(q,head.vector(X)),dot(q,head.vector(Y)),dot(q,head.vector(Z))]
}
export function jointSurfaces(v:Study){
  const n=v.pose.cervical
  if(!n)return
  const sides=64
  function mesh(rows:V[][]):Shell{
    const faces:number[]=[]
    for(let i=0;i<rows.length-1;i++)for(let j=0;j<sides;j++){
      const a=i*sides+j,b=i*sides+(j+1)%sides
      faces.push(a,b,a+sides,b,b+sides,a+sides)
    }
    return {xyz:rows.flat().map(p=>inHead(v,p)),faces}
  }
  // Tuck the base of the neck inside the stand collar. The skin grows
  // wider below this point, under the jacket. Keep that part out of view.
  if(v.pass==='volume')return {skin:mesh(n.skin(sides)),collar:undefined}
  const skin=mesh(n.levels.filter(t=>t>=.13).map(t=>range(sides,j=>{
    const a=tau*j*v.mirror/sides
    const w=Math.max(0,Math.min(1,(t-.14)/.224))
    const radius=.51+.49*w*w*(3-2*w)
    return n.at(t,a,radius)
  })))
  const collar=mesh([range(sides,j=>collarPoint(v,-.017,.358,j/sides)),
    range(sides,j=>collarPoint(v,.233,.275,j/sides))])
  return {skin,collar}
}
export function sections(v:Study,plan:ConstructionPlan){
  const {pt,pose,pen,mirror}=v
  const {draw,brush,dot:disc}=pen
  const spec=faceStyle.strip().parse(plan.items[0]),f=headSurface(spec).planes!
  const project=([a,b,c]:V)=>pt(pose.head.point([mirror*a,b,c]))
  const near=v.headTurn.yaw>0?'right':'left'
  const jaw=jawModel(f,spec)[near]
  const n=pose.cervical
  let a=''
  for(const y of [-.16,.011,.255])a+=draw(sample(54,t=>project(f.cranium(t,f.yAt(y)))),1.01,lake)
  for(const u of [0,.25,.5,.75])a+=brush(sample(38,t=>project(f.cranium(u,f.yAt(-.43+t*.917)))),1.48,vermilion)
  a+=draw(jaw.lowerRun.map(project),1.7,lake)+draw([project(f.motor.seat),project(f.point(0,f.tip))],1.44,vermilion)
  if(n){
    a+=draw(sample(24,t=>pt(n.axis(t))),1.38,vermilion)
    for(const t of [.421,.735])a+=draw(sample(37,k=>pt(n.at(t,tau*k))),1.06,lake)
    const p=pt(n.pivot)
    a+=disc(p,3.08,vermilion)
    const h=project(jaw.fixed)
    a+=draw([p,h,project(jaw.mastoid)],1.27,lake)+disc(h,2.77,'#fffaf1',2.77,0,1.34,lake)
    const side=(near==='left')===(mirror>0)?n.left:n.right
    a+=draw(sample(23,t=>pt(side.scm(.26+.74*t))),1.29,lake)
  }
  return group('actor-sections',a)
}
