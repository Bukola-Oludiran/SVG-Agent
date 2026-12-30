/** A reflection is cut to the part of the curved lens visible in the
 * depth buffer. A change of camera changes the projected clock too. */
import {type V,dot,rotate as orient,X,Y,Z,clamp} from '../../../src/construction/space.ts'
import {clearPane} from '../../../src/construction/life/head-trace.ts'
import type {FigureOptions} from '../../../src/construction/winding/print.ts'
import type {Frame} from './timeline.mts'
import {soft,ease} from './paper.mts'
import {pt,mask,shove,round,star,rim,rotate,stroke,path,arc,repeat,group,milk} from '../wind/ink.mts'
import {twinkle} from '../answer/sky.mts'
const bells=[79,123,144,418,447,550,566,580,616,639,649,944,988]
const frost='#c2fff6'
export function reflection(s:Frame):NonNullable<FigureOptions['reflect']>{
  const {t}=s
  const hit=Math.max(...bells.map(c=>twinkle(t,c+3,8.74)))
  return (c,view,role)=>{
    const project=(p:V):V=>[dot(p,view.x),dot(p,view.y),dot(p,view.z)]
    let art=''
    for(const pane of role.plan.items){
      const mirror=pane.id.endsWith('-optic')
      if(pane.type!=='lathe'||!pane.at||!pane.rotate||(!mirror&&!pane.id.endsWith('-lens')))continue
      const axis=project(orient(Z,pane.rotate))
      if(axis[2]<.051)continue
      const a=project(orient(X,pane.rotate)),b=project(orient(Y,pane.rotate))
      const inv=1/(a[0]*b[1]-b[0]*a[1])
      const r=pane.profile[0]![0],far=axis[2]<.42
      const [x,y,z]=project(pane.at)
      const shell=pane.id+'-shell'
      const visible=clearPane(c,x,y,r+.048,(u,v,depth,field)=>{
        if(mirror)return c.fields[field]?.name===shell
        const p=(u*b[1]-v*b[0])*inv,q=(a[0]*v-a[1]*u)*inv
        return p*p+q*q<r*r&&z+p*a[2]+q*b[2]>depth
      })
      if(!visible)continue
      const uv='matrix('+pt(a[0],-a[1])+' '+pt(-b[0],b[1])+' '+pt(100*x,-100*y)+')'
      const label='reflection-'+pane.id
      const change=(mirror?1:-1)*(axis[0]*-5.4+1.64*Math.cos(.021*t)+14*(ease(t,70,98)-1))
      const bright=soft(t,92,134,508,548)+.89*soft(t,571,613,639,679)
      const wheel=round(0,0,9.74,'#145875',undefined,0,.19)+rim(9.51,milk,.275)+rim(7.11,frost,.094)
        +repeat(12,i=>rotate(30*i,stroke(i%3?'M0 -9V-8.4':'M0 -9V-7.9',milk,i%3?.273:.479)))
        +path('M0 7L-.41 4L0 -8.5L.41 4Z',milk)+rotate(-6+6*ease(s.t,764,779),stroke('M0 1.4V-7.95',frost,.211))
        +star(0,0,1.92,milk)
      const echo=mirror?shove(change,-1.454+axis[1]*4.8,wheel,-axis[0]*22,1,.098+.553*bright+.153*hit):''
      const diagonal=stroke('M-14 11Q-4 8 19 4',frost,.538,.365)+stroke('M-18 9.5Q4 5.5 17 1.8',milk,.222,.639)
        +stroke(arc(12.56,115,202),frost,.181,.536)
      const lights=repeat(7,i=>{
        const x=i*3.7-12+change,y=8.436-x*.182-1.651*Math.cos(4.7*i)
        return round(x,y,.197+.326*Math.sin(i*.855+axis[0])**2,i%2?milk:frost,undefined,0,.8)
      })
      const spec=twinkle(t,143,8)+twinkle(t,424,9)+twinkle(t,541,10)+twinkle(t,947,9)
      const w=mirror?.51+.345*hit:.13+.347*hit+.274*spec
      const shine=shove(-5+change+axis[0]*4.742,-6.66,round(0,0,10,'@reflex',undefined,0,.67)
        +star(0,0,4.711,'#fffff5'),0,1,clamp(spec*.867+hit*.442))
      const g=echo+group('glow',diagonal+lights,'',w)+shine
      art+=mask(label,visible,group(label,g,uv,far?.527:1))
    }
    return art
  }
}
