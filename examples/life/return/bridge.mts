/** Enamel and bronze over the last span of the viaduct. All inlays lie
 * in the ground plane, including the six-pointed survey marks. */
import {type V,type P,det,add,clamp,range,sample,tau,lerp} from '../../../src/construction/space.ts'
import {type Camera} from '../../../src/construction/travel/course.ts'
import {costume} from '../../../src/construction/winding/tailor.ts'
import {workingHands} from '../../../src/construction/winding/print.ts'
import {headSkin} from '../../../src/construction/contact/head.ts'
import {type Frame,type Player} from './score.mts'
import {road,portal,lip} from './set.mts'
import {ease,pulse} from './blocking.mts'
import {navy,ice,snow,poly,loop,stroke,group,mask,repeat,xy,star,oval} from './palette.mts'

const ground=(c:Camera)=>(x:number,z:number,y=0)=>c.screen([x,y,z])
const corners=(c:Camera)=>{
  const m=ground(c)
  return [m(-25,-road),m(17,-road),m(17,road),m(-25,road)]
}
function outOfShot(c:Camera,height=0){
  const p=ground(c),pts=[p(-25,-road,height),p(17,-road,height),p(17,road,height),p(-25,road,height)]
  // Clip the projected edges to the visible width first. A corner
  // thousands of pixels to one side need not allocate a paint layer.
  let low=Infinity
  for(let i=0;i<4;i++){
    const [x,y]=pts[i]!,[w,h]=pts[(i+1)%4]!
    if(x>=-4&&x<=1924)low=Math.min(low,y)
    for(const u of [-4,1924])if((x-u)*(w-u)<0)low=Math.min(low,lerp(y,h,(u-x)/(w-x)))
  }
  return low>1084
}
function dial(c:Camera,t:number,center:number,radius:number,phase:number){
  const p=ground(c)
  const angle=(r:number,a:number)=>p(center+radius*r*Math.sin(a),radius*r*Math.cos(a))
  const ring=(r:number,color:string,edge?:string,w=0)=>poly(range(88,i=>angle(r,i*tau/88)),color,edge,w)
  const sweep=(r:number,a:number,b:number)=>sample(9,k=>angle(r,lerp(a,b,k)))
  const gold='@metalEdge'
  const beat=pulse(t,phase,17,31)
  const spokes=repeat(48,i=>{
    const a=tau*i/48
    const g=i%4===0
    const v=i%2?.006:.018
    return poly([angle(.906,a-v),angle(g?.798:.862,a-v),angle(g?.798:.862,a+v),angle(.906,a+v)],g?gold:'#a6d7c7')
       +poly([angle(.736,a),angle(.322,a-.078),angle(.311,a)],i%2?'#396286':'#1a2a53')
  })
  const rays=repeat(12,i=>{
    const a=tau*i/12,d=i%2?.717:.528
    return poly([angle(.118,a-.433),angle(d,a),angle(.118,a+.433),angle(.042,a)],i%2?'@brass':'#5587a1',navy,.916)
      +poly([angle(.118,a-.433),angle(d,a),angle(.118,a)],i%2?'#b1d9c3':'#88aeb3',navy,.51)
      +poly([...sweep(.985,a+.024,a+.509),...sweep(.946,a+.509,a+.024)],'@brass')
  })
  let s=ring(1.021,'@iron',navy,2.618)+ring(1,'@brass')+ring(.995,'#121e3d')+ring(.927,gold)+ring(.916,navy)
     +ring(.772,'@brass')+ring(.753,'@jet')+spokes+rays+ring(.18,'@brass',navy,1.994)+ring(.151,navy)+ring(.12,'@gem')
  if(beat>.001){
    const q=ease(t,phase-13,phase+24)
    const r=lerp(.116,1.066,q)
    s+=group('',ring(r,'none',ice,1.65+3*beat)+ring(r+.027,'none',snow,1.34),'',beat*.614)
  }
  return s
}
function trim(c:Camera,sign:number,t:number){
  const map=ground(c),p=(i:number,z:number,h:number)=>map(i,z,h>0?h*lip/.664:h),z=road*sign,x=z-.248*sign
  const band=(z:number,u:number,a:number,b:number,fill:string)=>poly([p(-25,z,a),p(17,z,a),p(17,u,b),p(-25,u,b)],fill)
  let art=band(x,x,0,.664,'@jet')+band(z,z,-1.45,.12,'@jet')+band(z,z,.12,.62,'@iron')+
    band(z,z,.11,.17,'@brass')+band(x,x,.534,.564,'@inset')+band(z,x,.663,.663,'@brass')
  for(let i=-15;i<11;i++){
    const at=i*1.61
    if(at< -24.19||at>16.17)continue
    const near=sign*c.eye[2]>0
    const plane=near?z:x
    const a=(x:number,h:number)=>p(at+x,plane,h)
    const shine=.69+.182*Math.sin(i*3.187+.07*t)
    art+=poly([a(-.771,.58),a(-.061,.457),a(.758,.58),a(0,.185)],'@inset',navy,1)
    art+=poly([a(-.209,.342),a(0,.582),a(.216,.342),a(0,.141)],'@brass',navy,1)
    art+=poly([a(-.132,.342),a(0,.496),a(.157,.342),a(0,.213)],'@gem',navy,.663)
    art+=stroke('M'+xy(a(-.77,.15))+'L'+xy(a(-.18,.36))+'L'+xy(a(.786,.18)),ice,.957,.74)
    art+=star(...a(0,.365),5.62,ice,shine)
    if(near)art+=poly([a(-.719,.057),a(.692,.057),a(.426,-.49),a(.387,-1.46),a(-.341,-1.46),a(-.393,-.49)],'@china',navy,1.6)
  }
  return art
}
export function roadway(c:Camera,t:number){
  if(outOfShot(c))return ''
  const p=ground(c)
  const line=(from:number,to:number,color:string,a=1)=>poly([p(-25,from),p(17,from),p(17,to),p(-25,to)],color,undefined,0,a)
  let s=poly(corners(c),'@pave')
  for(const sign of [-1,1]){
    const at=(x:number,z:number)=>p(x,z*sign)
    s+=line(.016*sign,3.37*sign,'@iron',.47)
    for(const [i,d] of [.024,2.377,2.418,3.136,3.524,4.021,4.19].entries()){
      const w=[.019,.069,.08,.036,.32,.034,.08][i]!
      s+=line(d*sign,(d+w)*sign,i===4?'@inset':i%2?'@brass':'#6393a7',.769)
    }
    const z=3.73
    for(let j=-19;j<=13;j++){
      const x=1.428*j
      s+=poly([at(x,.06),at(x+.755,1.13),at(x,2.325),at(x-.752,1.13)],j%2?'@jet':'#203358',navy,1.124,.61)
      s+=poly([at(x,.32),at(x+.56,1.13),at(x,2.046),at(x-.555,1.13)],'none','#62a8b2',.76,.5)
      s+=poly([at(x-.68,2.63),at(x+.67,2.63),at(x+.45,3.008),at(x-.45,3.008)],'@jet','#7799b2',.84)
      s+=poly([at(x,z-.37),at(x+.519,z),at(x,z+.37),at(x-.519,z)],'@brass',navy,1.39)
      s+=poly([at(x,z-.261),at(x+.361,z),at(x,z+.261),at(x-.361,z)],'@jet',navy,.71)
      s+=poly([at(x,z-.101),at(x+.143,z),at(x,z+.115),at(x-.134,z)],'@gem')
    }
  }
  s+=dial(c,t,.14,3.39,33)+dial(c,t,-8.601,3.36,124)
  const far=portal.world([0,0,0])
  const b=ground(c)(far[0],far[2])
  s+=oval(...b,521,154,'@cold',.379+.281*pulse(t,169,25))
  return group('inlaid-viaduct',trim(c,c.eye[2]<0?1:-1,t)+mask('viaduct-floor',loop(corners(c)),s))
}
export function rail(c:Camera,t:number){
  if(outOfShot(c,lip))return ''
  return trim(c,c.eye[2]<0?-1:1,t)
}
function hull(points:P[]){
  const sorted=points.sort(([x,y],[u,v])=>x-u||y-v)
  function trace(a:P[]){
    const chain:P[]=[]
    for(const v of a){
      while(chain.length>1&&det(chain.at(-2)!,chain.at(-1)!,v)<=0)chain.pop()
      chain.push(v)
    }
    return chain.slice(0,-1)
  }
  return [...trace(sorted),...trace(sorted.reverse())]
}
const groundInk='#100e2e'
type Standing=Pick<Player,'actor'|'place'|'portrait'|'lead'>&{dress:import('../../../src/construction/contact/panels.ts').Garments}
function cast(p:Standing,c:Camera,shaft:Standing['actor']['job']['actor']){
  const {actor,place,dress}=p,{v}=actor
  const shadow=(p:V)=>{
    const [x,h,z]=place.world(p)
    return c.screen([x+h*.673,0,z-h*.39])
  }
  const mass=(s:V[])=>poly(hull(s.map(shadow)),groundInk)
  const ball=(x:V,r:number)=>range(14,i=>add(x,[Math.sin(tau*i/14),0,Math.cos(tau*i/14)],r))
  let s=mass([...ball(v.pelvis,v.ama?.941:.747),...ball(v.get('neck'),.311),...ball(v.get('chest'),v.ama?.72:.654)])
  const head=headSkin(p.portrait)
  const hair:V[]=[]
  for(let i=0;i<head.pos.length;i+=45)hair.push([head.pos[i]!,head.pos[i+1]!,head.pos[i+2]!])
  s+=mass(hair)
  for(const side of ['left','right'] as const){
    const {a,b,c}=v.limb(side,'Arm')
    s+=mass([...ball(a,.311),...ball(b,.269)])+mass([...ball(b,.249),...ball(c,.135)])
    const leg=v.limb(side,'Leg')
    s+=mass([...ball(leg.a,v.ama?.473:.376),...ball(leg.b,.327)])
     +mass([...ball(leg.b,.318),...ball(leg.c,.241)])
  }
  const hand=workingHands(actor,0,p.lead,true,shaft)
  for(const q of hand.surfaces)if(q.owner==='key'||/^(palm|index|thumb|ring|middle|little|bishop)$/.test(q.name))
    s+=mass(q.rows.flat().filter((_,k)=>k%3===0))
  const lower=costume(v,dress.feet,dress.flutter,dress.stream)
  for(const {part} of lower.surfaces)if(/^(.*-boot|.*-outsole|.*-heel|coat-skirt|apron)$/.test(part.name))
    s+=mass(part.rows.flat().filter((_,i)=>i%4===0))
  else if(part.name.startsWith('ribbon')){
    const r=part.rows
    for(let j=0;j<r[0]!.length-2;j+=2)s+=mass(r.flatMap(q=>q.slice(j,j+3)))
  }
  return s
}
function footing(p:Pick<Player,'place'|'marks'>,c:Camera){
  let s=''
  for(const foot of Object.values(p.marks.feet)){
    const under=(u:number,w:number)=>p.place.world(foot.at(u,0,w))
    const patch=(u:number,r:number,x:number,opacity:number)=>{
      const points=range(32,i=>{
        const [a,,b]=under(Math.sin(i*tau/32)*r,u+Math.cos(i*tau/32)*x)
        return c.screen([a,0,b])
      })
      return poly(points,'#0d0b28',undefined,0,opacity)
    }
    const h=under(0,.25)[1]
    s+=patch(.287,.481,.883,.276*clamp(1-h))
    for(const m of [-.123,.417]){
      const d=under(0,m)[1]
      s+=patch(m,.214,m<0?.175:.356,.839*(1-ease(d,.019,.37)))
    }
  }
  return s
}
export function stationShadows(c:Camera,people:(Standing&Pick<Player,'marks'>)[]){
  if(outOfShot(c))return ''
  const s=group('sun-shadow',people.map(p=>cast(p,c,'sena')).join(''),'',.59)
     +people.map(p=>footing(p,c)).join('')
  return mask('deck-shadow',loop(corners(c)),s)
}
export function shadows(f:Frame,c:Camera){
  if(outOfShot(c))return ''
  const {other,lead}=f
  const s=group('sun-shadow',cast(lead,c,other.who)+cast(other,c,other.who),'',.59)
     +footing(lead,c)+footing(other,c)
  return mask('deck-shadow',loop(corners(c)),s)
}
