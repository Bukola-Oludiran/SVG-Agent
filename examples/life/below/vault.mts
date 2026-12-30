/** On each horizontal course of the tower, find both sight lines tangent
 * to the ellipse. Project the enamel and the ribs only between them. */
import {type V,type P,range,tau,clamp} from '../../../src/construction/space.ts'
import {type Jig} from '../station/projection.mts'
import {glint,group,navy,ice,repeat,round,star} from '../station/style.mts'
import {pin} from '../wind/metal.mts'
import {dome,towers,towerSize} from './station-depth.mts'

type Profile={center:V,unit:number,ratio:number,rings:P[]}
type Arc=ReturnType<typeof surface>
function radius(rings:P[],h:number){
  if(h>=rings.at(-1)![0])return rings.at(-1)![1]
  const k=Math.max(1,rings.findIndex(([y])=>y>=h))
  const [a,r]=rings[k-1]!,[b,s]=rings[k]!
  return r+(s-r)*clamp((h-a)/(b-a))
}

function surface(v:Jig,{center:[x,y,z],unit:k,ratio:q,rings}:Profile){
  const dx=v.cam.at[0]-x,dz=(v.cam.at[2]-z)/q
  const center=Math.atan2(dx,dz),d=Math.hypot(dx,dz)
  const rim=(h:number)=>Math.acos(k*radius(rings,h)/d)
  function point(h:number,angle:number):V{
    const r=k*radius(rings,h)
    const a=center+clamp(angle-center,-rim(h),rim(h))
    return [x+Math.sin(a)*r,y-k*h,z+Math.cos(a)*r*q]
  }
  const arc=(h:number)=>range(37,i=>point(h,center+(i-18)/18*rim(h)))
  const band=(a:number,b:number,c:string)=>v.part([...arc(a),...arc(b).reverse()],c,navy,.14*k)
  const left=rings.map(([h])=>point(h,center-rim(h)))
  const right=rings.map(([h])=>point(h,center+rim(h)))
  const side=(paint:string)=>v.part([...left,...right.slice().reverse()],paint,navy,k*.31)
  return {v,k,rings,point,center,band,side,rim,arc}
}

function panes(s:Arc,a:number,h:number){
  const {v,k,point}=s
  if(Math.abs(s.center-a)>=s.rim(h)+.14)return ''
  const half=.78/radius(s.rings,h)
  const at=([x,y]:P)=>point(h+y,a+x*half)
  const arch:P[]=[[-1,2.8],[-1,-1.5],[-.76,-2.28],[0,-3],[.76,-2.28],[1,-1.5],[1,2.8]]
  const lamp=v.part(arch.map(at),'@sunroom',navy,k*.175)
  const frame=v.cord([at([0,-2.9]),at([0,2.8])],navy,k*.12)
    +v.cord([at([-1,.3]),at([1,.3])],navy,k*.12)
  return group('window-mark',lamp+frame)
}

function ribs(s:Arc,count:number){
  return repeat(count,i=>{
    const a=tau*i/count
    const u=s.center+Math.atan2(Math.sin(a-s.center),Math.cos(a-s.center))
    if(Math.abs(u-s.center)>Math.PI/2)return ''
    const points=s.rings.map(([h])=>s.point(h,u))
    return s.v.cord(points,navy,.33*s.k)+s.v.cord(points,'@brass',.216*s.k)
  })
}

export function vault(v:Jig){
  const rings:P[]=[[-9.5,.28],[-9.16,3],[-8.35,6.2],[-7,9.05],[-5.3,11.36],[-3,13.33],[0,14.6],[.5,14.6]]
  const s=surface(v,{center:dome,unit:1,ratio:8.1/14.6,rings})
  const lights=repeat(21,i=>panes(s,(i-10)*.218,-2.42))
  const finial=v.face(dome[0],dome[1]+9.4,dome[2],pin(0,0,13,true),10)
  return group('vault',s.side('@lacquer')+ribs(s,12)+lights+s.band(-.5,.32,'@brass')+finial)
}

const rings:P[]=[[-.8,5.3],[6.7,4.78],[7.8,4.66],[8.46,4.72],[9.4,5.25],[10.5,5.51],
  [11.7,5.48],[12.8,5.14],[14.06,4.46],[15.3,3.5],[16.5,2.2],[17.4,.9],[22.1,.07]]

function filigree(s:Arc){
  const {v,k,point}=s
  return repeat(8,i=>{
    const a=(i-4)*tau/8
    if(Math.abs(s.center-a)>s.rim(12.4)+.38)return ''
    const marks:P[]=[[9.4,-.38],[11.56,0],[9.4,.38],[12.26,.29],[15.95,0],[12.26,-.29]]
    const wedge=v.part(marks.map(([h,u])=>point(h,u+a)),'@brass',navy,k*.21)
    const rim=range(36,j=>point(12.4+.94*Math.sin(j*tau/36),a+.181*Math.cos(j*tau/36)))
    const eye=v.part(rim,'@gem',navy,.2*k)
    return wedge+eye
  })
}

export function turret(v:Jig,i:number){
  const k=towerSize(i),center=towers[i]!
  const s=surface(v,{center,unit:k,ratio:1,rings})
  const lights=repeat(16,j=>panes(s,(j-7.5)*tau/16,3.35))
  const [x,y,z]=center
  const stem=v.line(x,y-20*k,z,x,y-27.86*k,z,navy,.367*k)
  const tip=star(0,0,14,glint)+round(0,0,63,'@blaze')
  const finial=v.face(x,y-22.1*k,z,pin(0,0,9,true),k*10)+v.face(x,y-27.7*k,z,tip,k*10)
  const gold=s.band(6.7,7.8,'@brass')+s.band(8.8,9.4,'@brass')
  const echo=v.cord(s.arc(6.85),ice,k*.058,.48)
  return group('turret',stem+s.side('@fuselage')+ribs(s,8)+lights+gold+filigree(s)+echo+finial)
}
