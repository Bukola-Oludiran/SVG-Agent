/** A kingfisher's beak just breaks the plane of the water. Reproject
 * the hinged bird into a mirrored view. Clip to the moving wavelets. */
import {type V,Y,add,mix,range,tau,clamp} from '../../../src/construction/space.ts'
import {camera} from '../../../src/construction/life/model.ts'
import {ease} from '../../../src/construction/winding/spring.ts'
import {mask,pt,round,star,oval,group,repeat,stream} from '../wind/ink.mts'
import {visitor} from '../answer/pip.mts'
import {type Race} from './score.mts'
import {type Set} from './perspective.mts'
import {water,runBird} from './flight.mts'
import {foam,pear,jade} from './sky.mts'

export const touch=221
const pointAt=(time:number)=>{
  const {q,point}=runBird(time)
  const mark=point.world(q.beak)
  return [mark[0],water,mark[2]] as V
}
const spot=pointAt(touch)
export function rings(g:Set,p:V,r:number,width:number,opacity:number,c:string,start=0,end=1){
  const arc=range(47,i=>{
    const a=(start+(end-start)*i/46)*tau
    return [p[0]+Math.sin(a)*r,p[1],p[2]+Math.cos(a)*r] as V
  })
  return g.line(arc,c,width,opacity)
}
function reflectedBird(s:Race,g:Set){
  const {w,bird}=s
  const {q,point,h}=bird
  const d=add(point.p,Y,(water-h)*2)
  const plate=g.f.camera.plate({...point,p:d,world:p=>add(d,point.vector(p))},[0,0,0])
  const v=camera(plate.azimuth,-plate.elevation)
  const [x,y]=g.screen(d),u=plate.scale*100
  if(y-u*1.75>1100)return ''
  const slats=repeat(42,i=>{
    const top=y+u*(i/11-.899)
    const wave=Math.sin(i*6.81+w*.118)
    const z=.83+.39*wave
    const h=(.012+.04*z)*u
    const span=u*(1.427+.173*wave)
    const j=x+u*.097*Math.cos(.37*w+i*3.7)
    return 'M'+pt(j-span,top)+'l'+pt(span,-h*.56)+'l'+pt(span,h*.17)+'l'+pt(-.544*span,h*.897)+'Z'
  })
  const reflection=group('water-image',visitor(v,q),plate.transform+' scale(1 -1)',.489)
  return mask('ripple-lines',slats,reflection)
}
export function skim(s:Race,g:Set){
  const {w,bird,frame}=s
  if(frame.id!=='skim'||w>268)return ''
  const base:V=[bird.point.p[0],water,bird.point.p[2]]
  const [x,y]=g.screen(base),k=g.scale(base)
  const pull=1-ease(w,229,257)
  const age=w-touch
  const energy=ease(age,-1,0)-ease(age,4,17)
  const pulse=energy*Math.exp(-(age**2)/9)
  const current=oval(x,y,2.168*k,.512*k,'@glacier',.624)+oval(x,y+.052*k,.548*k,.124*k,'#0b2449',.432)
  const drag=repeat(12,i=>{
    const d=i/11
    const p=mix(base,[base[0]+.029,water,base[2]-1.7],d)
    const r=.357+d*.903
    const u=(1-d)*clamp((1.517-bird.h)/2.173)
    return rings(g,p,r,k*(.009+.007*d),u,i%2?foam:jade,-.17,.088)
  })
  const burst=repeat(8,i=>{
    const q=age-i*1.96+.39
    if(q<0)return ''
    const r=.043+.143*q
    const fade=1-ease(q,6,23)
    return rings(g,spot,r,k*.0332,fade*.847,i%3===1?pear:foam)+rings(g,spot,r+.066,k*.00916,fade,foam)
      +rings(g,spot,r+.216,k*.0125,fade,foam,-.317+.175*i,.016+.175*i)
  })
  const ripples=reflectedBird(s,g)+drag+burst
  const [a,b]=g.screen(spot)
  const hole=oval(a,b,k*.976,k*.43,'@glacier',energy)+round(a,b,k*.679,'@ice',undefined,0,.841*energy)
    +oval(a,b,.36*k,.074*k,foam,.901*energy)+star(a,b,k*.318,pear,pulse)
  const r=stream(31262)
  const spray=repeat(62,i=>{
    const u=w-220.42-4.79*r(),theta=r()*tau
    const speed=.076+.168*r(),v=.031+.179*r()
    const d=.009+.024*r()
    if(u<0||u>22)return ''
    const at=(t:number):V=>[spot[0]+t*speed*Math.sin(theta),water+v*t-.01079*t*t,spot[2]+t*speed*Math.cos(theta)]
    const q=at(u)
    if(q[1]<water)return ''
    const m=g.screen(q),size=g.scale(q)*d
    return g.line([at(Math.max(u-.771,0)),q],foam,size,.802)
      +round(...m,size*.849,i%7===1?pear:foam)+(i%11?'':star(...m,size*3.18,foam))
  })
  return group('the-first-ripple',current+ripples+hole+spray,'',pull)
}
