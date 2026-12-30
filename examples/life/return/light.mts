/** The reflected dial closes with the gate. Keep both reflections
 * inside the visible lens, including the part behind the nose. */
import {type V,dot,rotate as orient,X,Y,Z} from '../../../src/construction/space.ts'
import {clearPane} from '../../../src/construction/life/head-trace.ts'
import type {FigureOptions} from '../../../src/construction/winding/print.ts'
import type {Camera,Plate} from '../../../src/construction/travel/course.ts'
import {pt,mask,shove,round,star,rim,rotate,stroke,path,arc,repeat,group,ice,snow,stream,rect,oval} from './palette.mts'
import type {Frame} from './score.mts'
import {ease,pulse} from './blocking.mts'
import {iris,throat,portal} from './set.mts'

export function reflection(t:number,night:boolean):NonNullable<FigureOptions['reflect']>{
  const ring=iris(t)/throat,hit=pulse(t,40,8,12)+pulse(t,123,26,21)+pulse(t,232,9)
  const shine=night?ice:snow
  return (c,view,role)=>{
    const project=(p:V):V=>[dot(p,view.x),dot(p,view.y),dot(p,view.z)]
    let art=''
    for(const pane of role.plan.items){
      const mirror=pane.id.endsWith('-optic')
      if(pane.type!=='lathe'||!pane.at||!pane.rotate||(!mirror&&!pane.id.endsWith('-lens')))continue
      const axis=project(orient(Z,pane.rotate))
      if(axis[2]<.036)continue
      const a=project(orient(X,pane.rotate)),b=project(orient(Y,pane.rotate))
      const inv=1/(a[0]*b[1]-b[0]*a[1]),r=pane.profile[0]![0]
      const [x,y,z]=project(pane.at),shell=pane.id+'-shell'
      const visible=clearPane(c,x,y,r+.048,(u,v,depth,field)=>{
        if(mirror)return c.fields[field]?.name===shell
        const p=(u*b[1]-v*b[0])*inv,q=(a[0]*v-a[1]*u)*inv
        return p*p+q*q<r*r&&z+p*a[2]+q*b[2]>depth
      })
      if(!visible)continue
      const uv='matrix('+pt(a[0],-a[1])+' '+pt(-b[0],b[1])+' '+pt(100*x,-100*y)+')'
      const label='return-'+pane.id
      const slide=axis[0]*(mirror?-7:4)+Math.cos(t*.039)*2.71
      const gate=rim(10.54,shine,.362)+rim(9.427,ice,.16)+rim(6.514*ring,'#afffff',.392)
        +rotate((1-ring)*51,repeat(12,i=>rotate(30*i,stroke('M0 -9.5V-8.516',shine,.381))))
        +star(0,0,1.169,shine)
      const echo=mirror?shove(slide,2.3+4*axis[1],gate,0,1,.27+.42*hit):''
      const skyline=path('M-19 6Q0 9 18 .2L19 1.9Q3 11 -19 7.2Z',ice)
        +stroke('M-19 9Q0 11 21 2',snow,.172)
        +stroke(arc(12.276,105,217),ice,.25)
      const spark=shove(slide-4.237,-7.08+2.817*axis[1],round(0,0,7.321,night?'@cold':'@blaze')+
        star(0,0,3.753,'#fffdfa'),0,1,.041+.641*hit)
      const glints=repeat(6,i=>round(slide+i*3.57-13,8-i*.29-.763*Math.cos(i*1.182),
        .162+(.5-.5*Math.sin(i*1.926+slide))*.331,i%2?snow:ice))
      const texture=group('horizon',skyline+glints,'',mirror?.723:.187+.133*hit)
      art+=mask(label,visible,group(label,echo+texture+spark,uv,ease(axis[2],.036,.427)))
    }
    return art
  }
}
export function fireflies(c:Camera,f:Frame,night:boolean){
  const r=stream(7391),t=f.t
  const light=night?'@cold':'@blaze'
  const side=night?1:-1
  const motes=repeat(194,()=>{
    const a=r()*6.28
    const x=-20+36*r()+.0056*t+.565*Math.cos(t*.026+a),z=side*(2.62+8.74*r())
    const y=(r()*14+.0114*t+.19*Math.sin(a+t*.061))%14
    const [u,v]=c.screen([x,y,z])
    const w=.991+2.722*r()**4
    if(u< -21||v< -21||u>1942||v>1100)return ''
    const b=(.511+.481*Math.sin(a*12.7+.089*t))*(.617+.383*ease(y,0,5))
    return round(u,v,w*5.41,light,undefined,0,.316*b)+star(u,v,w*1.683,night?'#f5ffff':'#fffad1',b)
  })
  const [x,y]=c.screen(portal.p)
  const spark=pulse(t,103,6,8)+pulse(t,125,12,18)+pulse(t,171,5,15)
  const front=round(x,y,599,'@well',undefined,0,.137+.255*spark)
   +oval(x,y,890,11,'@cold',.424*pulse(t,172,3,11))
  return motes+front
}
export function finish(c:Camera,f:Frame,plate:Plate,night:boolean){
  const {t}=f,r=stream(3783)
  const hit=pulse(t,38.5,7.8,13.446)+pulse(t,16,4,5)*.42
  const k=c.focal/c.depth(f.key.center)
  let glow=''
  if(hit>0){
    const [x,y]=plate.project(f.lead.place.local(f.at([-.305,.037,night?-.081:.081])))
    glow+=group('bow-glint',round(x,y,.342*k,'@blaze',undefined,0,.89)+round(x,y,.135*k,'@milkVeil')
     +oval(x,y,.733*k,.016*k,'@blaze',.724)+shove(x,y,star(0,0,1,'#fffdf3'),15,k*.113*hit),'',hit)
  }
  if(f.touch){
    const [x,y]=plate.project(f.lead.place.local(f.touch.first.point))
    const energy=pulse(t,234,4,11)
    glow+=round(x,y,k*.198,night?'@cold':'@blaze',undefined,0,.29*energy)
    glow+=repeat(6,j=>{
      const a=-2.74+j*.47,m=ease(t,230,250+j)
      const u=x+(.112+.41*m)*k*Math.cos(a),v=y+(.14+.316*m)*k*Math.sin(a)
      return star(u,v,(.019+.017*r())*k,snow,energy*(j%3?.867:.581))
    })
  }
  const [x,y]=c.screen(portal.p)
  const sweep=pulse(t,103,6,10)*.3+pulse(t,172,4,17)
  const flare=round(x,y,531,'@well',undefined,0,.265*sweep)
     +oval(x,y,848,21,'@cold',.729*sweep)
     +oval(x,y,784,3,'@cold',.941*sweep)
  const wash=round(night?1550:389,-36,929,night?'@cold':'@blaze',undefined,0,night?.099:.138)
  return glow+flare+wash+rect(0,0,1920,1080,'@corner')
}
