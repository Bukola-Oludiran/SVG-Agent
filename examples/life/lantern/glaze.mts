/** The star reaches the watchmaker's glasses before her head turns.
 * Find the actual visible portion of each lens, including the bridge.
 * Separate the movement of the reflection and the movement of the eyes. */
import {type V,dot,rotate as orient,X,Y,Z} from '../../../src/construction/space.ts'
import {clearPane} from '../../../src/construction/life/head-trace.ts'
import type {FigureOptions} from '../../../src/construction/winding/print.ts'
import {pt,mask,shove,round,star,stroke,path,arc,repeat,group,ice,snow,glint,oval} from '../station/style.mts'
import {ease,pulse} from '../station/company.mts'
export type Reflection=(surface:{id:string,mirror:boolean,axis:V,shift:number})=>string
export function glass(t:number,inlay?:Reflection):NonNullable<FigureOptions['reflect']>{
  const heading=ease(t,184,246),sight=pulse(t,215,27,24)
  const flame=ease(t,380,400)*(1-ease(t,678,710)),release=pulse(t,1085,30,116)
  return (c,v,role)=>{
    const map=(p:V):V=>[dot(p,v.x),dot(p,v.y),dot(p,v.z)]
    let s=''
    for(const g of role.plan.items){
      const mirror=g.id.endsWith('-optic')
      if(g.type!=='lathe'||!g.at||!g.rotate||(!mirror&&!g.id.endsWith('-lens')))continue
      const axis=map(orient(Z,g.rotate))
      if(axis[2]<.04)continue
      const a=map(orient(X,g.rotate)),b=map(orient(Y,g.rotate))
      const inv=1/(a[0]*b[1]-b[0]*a[1]),r=g.profile[0]![0]
      const [x,y,z]=map(g.at)
      const pane=clearPane(c,x,y,r+.048,(m,n,depth,field)=>{
        if(mirror)return c.fields[field]?.name===g.id+'-shell'
        const p=(m*b[1]-n*b[0])*inv,q=(a[0]*n-a[1]*m)*inv
        return p*p+q*q<r*r&&z+p*a[2]+q*b[2]>depth
      })
      if(!pane)continue
      const uv='matrix('+pt(a[0],-a[1])+' '+pt(-b[0],b[1])+' '+pt(100*x,-100*y)+')'
      const shift=-axis[0]*4.63
      const flare=shove(shift-10+24*heading,-11+8*heading+3.156*axis[1],round(0,0,13.381,'@flare')+
        path('M-13 -3.7L0 -1L0 1Z',glint,undefined,0,.684)+oval(0,0,10.72,.087,snow)+
        round(0,0,5.49,'@blaze')+star(0,0,4.113,snow),-9,1,sight)
      const horizon=path('M-16 1Q0 7 20 -3L20 -.818Q3 9 -16 3Z',ice)
        +stroke('M-18 5Q0 11 16 2',snow,.27)+stroke(arc(13,105,234),ice,.2)
      const fish=repeat(6,i=>round(shift+i*2.983-11.262,6.936-i*.21+.99*Math.cos(t*.071+i),
        .123+.17*(1+Math.sin(i*.7)),i%2?ice:glint))
      const id='signal-'+g.id
      const below=shove(shift+3*Math.cos(t*.08),7+axis[1]*5,round(0,0,11,flame?'@flare':'@cold')+
        star(0,0,2.1,glint),0,1,.116+flame*.695+release*.47)
      const other=inlay?.({id:g.id,mirror,axis,shift})??''
      s+=mask(id,pane,group('sea in glass',group('',horizon+fish,'',mirror?.792:.238)+below+flare+other,
        uv,ease(axis[2],.04,.392)))
    }
    return s
  }
}
