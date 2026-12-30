/** Translucent washes registered to the moving face. A clear lens
 * transmits the colour behind it, but may itself pass behind the nose. */
import {type V,rotate,dot,X,Y,Z,clamp} from '../space'
import type {headPlan} from './cast'
import type {View,PlateView} from './head-depth'
import {clearPane} from './head-trace'
import {f,group} from './ink'
type Role=ReturnType<typeof headPlan>
export function glazes(c:PlateView,view:View,role:Role,defs:string[],ama:boolean){
  const project=(p:V):V=>[dot(p,view.x),dot(p,view.y),dot(p,view.z)]
  const prefix=role.plan.items[0]!.id+'-'
  function flush(edge:string){
    const roses:string[]=[]
    for(const d of [-1,1]){
      const incidence=dot(view.z,[.59*d,-.03,.81])
      if(incidence<=0)continue
      const [x,y]=project([.188*d,-.14,.30])
      const weight=.37*clamp(incidence*1.34)
      const id=prefix+'cheek-'+(d===1?'l':'r')
      const dye=ama?'#de324e':'#ee344f'
      const rotate=-Math.atan2(view.x[1],view.y[1])*180/Math.PI
      defs.push(`<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${f(x*100)} ${f(-y*100)}) rotate(${f(rotate)}) scale(${f(13+9*incidence)} 12.5)"><stop stop-color="${dye}" stop-opacity="${f(weight)}"/><stop offset="1" stop-color="${dye}" stop-opacity="0"/></radialGradient>`)
      roses.push(`<path d="${edge}" fill="url(#${id})"/>`)
    }
    return group('cheek-colour',roses.join(''))
  }
  function lenses(){
    let art=''
    for(const item of role.plan.items){
      if(item.type!=='lathe'||!item.id.endsWith('-lens')||!item.at||!item.rotate)continue
      const axis=project(rotate(Z,item.rotate))
      if(Math.abs(axis[2])<.025)continue
      const radius=item.profile[0]![0]
      const [x,y,z]=project(item.at)
      const a=project(rotate(X,item.rotate)),b=project(rotate(Y,item.rotate))
      const inv=1/(a[0]*b[1]-b[0]*a[1])
      const path=clearPane(c,x,y,radius+.005,(u,v,depth)=>{
        const s=(u*b[1]-v*b[0])*inv,t=(a[0]*v-a[1]*u)*inv
        return s*s+t*t<radius*radius&&z+s*a[2]+t*b[2]>depth
      })
      if(!path)continue
      // A window moves across the glass with its world-space normal.
      const id=prefix+item.id+'-sky'
      const amount=clamp(.49+axis[0]*.31+axis[1]*.26)
      const from=f(100*x-6+amount*4),top=f(-100*y-13+amount*4)
      const stops=[[0,'#94deff',.24],[.21,'#a5e6ff',.075],[.216,'#e0fff9',.44],[.222,'#c7ffff',.19],
        [.293,'#cbffff',.115],[.301,'#88bafa',.03],[.695,'#9667ae',.017],[1,'#ffc8a5',.18]]
      const shine=stops.map(([at,color,opacity])=>`<stop offset="${at}" stop-color="${color}" stop-opacity="${opacity}"/>`).join('')
      defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${from}" y1="${top}" x2="${f(+from+10.2)}" y2="${f(+top+22)}">${shine}</linearGradient>`)
      art+=`<path d="${path}" fill="url(#${id})"/>`
    }
    return group('clear-glass',art)
  }
  return {flush,lenses}
}
