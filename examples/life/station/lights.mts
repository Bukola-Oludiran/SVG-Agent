/** Aurora above the receiving bank. Six small messengers cross the
 * frame after the train clears the exit. Each has an independent gait. */
import {goldfish} from '../keeper/fish.mts'
import {type P,tau,repeat,star,stroke,shove,group,path,pt,stream,glint,xy,round} from './style.mts'
import {sample} from '../../../src/construction/space.ts'
import {ease} from './company.mts'

export function streamers(t:number,angle:number){
  const a=t*.018,light=stream(3934)
  const part=(near:boolean)=>{
    const sx=near?125:0
    const map=(u:number,d:number):P=>{
      const x=-287+u*2610
      const p=(near?1.3:.3)+u*13.477-a*.438
      const k=(1+Math.cos(7*u+a+sx))*.5
      const y=203+sx+64*Math.sin(p)+148*Math.sin(4.17*u+a*.493+sx)+k*67*Math.cos(2.334*p)
      return [x-237*d+51*Math.sin(d*1.88+u*7+a),y+(-259-118*k)*d]
    }
    const hatch=(f:number)=>sample(193,u=>map(u,f))
    const outline=(d:number,n:number)=>'M'+hatch(d).map(xy).join('L')+'L'+hatch(n).reverse().map(xy).join('L')+'Z'
    let out=path(outline(.163,.084),'#1effcf',undefined,0,.041)+stroke('M'+hatch(.118).map(xy).join('L'),'#bfffda',2.331,.161)
    out+=repeat(135,i=>{
      const k=i/135,w=light()*.0145+.0064
      const strength=.043+.173*Math.sin(k*tau*4+a)**2
      return path('M'+xy(map(k,.026))+'L'+xy(map(k,.89+light()*.275))+'L'+xy(map(k+w,1))+'L'+xy(map(k+w,.071))+'Z',
        '@rain',undefined,0,strength)
    })
    out+=repeat(17,i=>path(outline(.158+i*.056,.093+i*.056),near?'#88ffe1':'#558cef',undefined,0,.023*(1-i/18)))
    return out
  }
  return group('aurora',shove(-40,21,part(true)+part(false),angle),'',.914)
}
export function coins(t:number){
  const g=(j:number)=>{
    const phase=j*3.863,travel=t-996-3.846*j
    const u=(travel/128)
    const lift=340*Math.sin(1.813*u+.763)
    const x=1238+travel*5.63-38*j+44*Math.sin(phase)
    const y=820-399*u-lift+37*Math.sin(phase+t*.139)+25*Math.sin(t*.063)
    const size=.165+j*.077
    const r=phase*1.339+.754*t
    const fish=goldfish(t,phase,23*Math.sin(r*.126),j>2)
    let s=shove(x,y,fish,-18+8.13*Math.sin(t*.141+phase),size)
    const trace=repeat(9,i=>{
      const u=(i*.318+t*.032+j*.39)%1
      return star(x-u*109*size,y+41*u*size+7*size*Math.sin(r+i*1.47),size*(1-u)*9.61,glint,.728)
    })
    s+=trace+round(x,y,size*108,'@blaze',undefined,0,.391)
    return group('',s,'',ease(travel,-7,12))
  }
  return group('six',repeat(6,i=>g(i)))
}
export function ribbonCloud(t:number,x:number,y:number,k:number,alpha:number){
  const r=stream(8576)
  let field=''
  for(let i=0;i<8;i++){
    const a=i*tau*.125+t*.027
    const at=(j:number)=>pt(248*Math.cos(a-j*.01)+j,44*Math.sin(j*.018+a)+53*Math.cos(a))
    field+=path('M'+at(-251)+'Q'+at(-75)+' '+at(88)+'T'+at(218)+'Q'+pt(0,117*r())+' '+at(-224),'@milkVeil',undefined,0,.77)
  }
  return shove(x,y,field,-9,k,alpha)
}
