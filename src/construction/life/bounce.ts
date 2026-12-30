/** A coloured fill from a nearby practical light. Evaluate normal and
 * distance on the actual visible skin, cloth and metal. Vectorise three
 * nested regions before the ink pass. This is a diffuse fill, with no
 * extra hard shadow map. */
import type {V} from '../space'
import type {PlateView} from './head-depth'
import {trace,deposit} from './head-trace'
export type Bounce={source:V,distance:number,colour:string,amount:number}
export function reflected(c:PlateView,opt:Bounce,reach?:(point:V,field:number)=>number){
  const {source:[a,b,d],distance:r,amount,colour}=opt
  if(![a,b,d,r,amount].every(Number.isFinite)||r<=0||amount<0||amount>1||!/^#[a-fA-F\d]{6}$/.test(colour))
    throw Error('Check the position, range, mix and RGB colour of the fill light')
  if(amount<1e-4)return ''
  const {w,h,ox,oy,ids,nx,ny,nz,scale,depth}=c
  const step=1/scale
  const x0=Math.max(0,Math.floor((a-r)*scale+ox)-1),x1=Math.min(w-1,Math.ceil((a+r)*scale+ox)+1)
  const y0=Math.max(0,Math.floor((-r-b)*scale+oy)-1),y1=Math.min(h-1,Math.ceil((r-b)*scale+oy)+1)
  if(x0>=x1||y0>=y1)return ''
  const bands=Array.from({length:3},()=>new Map<number,number>())
  const above=new Uint8Array(x1-x0+1)
  for(let j=y0;j<=y1;j++){
    const y=b-(oy-j)*step
    let last=0
    for(let i=x0;i<=x1;i++){
      const k=j*w+i
      let count=0
      if(ids[k]&&i!==x1&&i!==x0&&j!==y0&&j!==y1){
        const x=a-(i-ox)*step,z=d-depth[k]!,rho=x*x+y*y+z*z
        if(rho<r*r){
          const u=nx[k]!,v=ny[k]!,m=nz[k]!
          const dot=(u*x+v*y+m*z)*(m<0?-1:1)
          if(dot>0){
            const transmission=reach?reach([a-x,b-y,d-z],ids[k]!):1
            const gain=dot*transmission*(1-rho/(r*r))/Math.sqrt(1e-8+rho*(u*u+v*v+m*m))
            count=gain>.764?3:gain>.473?2:gain>.226?1:0
          }
        }
      }
      const prev=above[i-x0]!
      if(count!==prev||count!==last)for(let n=0;n<3;n++){
        const inside=count>n
        if(inside!==(last>n))deposit(bands[n]!,inside?k+w:k,inside?3:1)
        if(inside!==(prev>n))deposit(bands[n]!,inside?k:k+1,inside?0:2)
      }
      above[i-x0]=last=count
    }
  }
  return bands.map((s,i)=>{
    const path=trace(s,c,.34,.945)
    const opacity=amount*[.221,.342,.485][i]!
    return path?'<path fill="'+colour+'" opacity="'+opacity.toFixed(4)+'" d="'+path+'"/>':''
  }).join('')
}
