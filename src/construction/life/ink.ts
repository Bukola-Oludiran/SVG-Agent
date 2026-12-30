import {type P,type V,add,clamp,dot,range} from '../space'
import {type Stage,type Aim} from './model'
export {type P,type V}
export const f=(x:number)=>String(Math.round(x*100)/100)
export const pair=(a:P)=>f(a[0])+','+f(a[1])
export const plus=(a:P,b:P,t=1):P=>[a[0]+t*b[0],a[1]+t*b[1]]
export const shift=(q:P,x:number,y:number):P=>[q[0]+x,q[1]+y]
export const diff=(a:P,b:P):P=>[a[0]-b[0],a[1]-b[1]]
export const between=(a:P,b:P,t=.5):P=>plus(a,diff(b,a),t)
export const len=([x,y]:P)=>Math.hypot(x,y)
export const unit=(v:P):P=>len(v)<.00001?[1,0]:[v[0]/len(v),v[1]/len(v)]
export const perp=([x,y]:P):P=>[-y,x]
export const dp=(a:P,b:P)=>a[0]*b[0]+a[1]*b[1]
export function strip(a:P,b:P){
  const v=diff(b,a),d=len(v),x=unit(v),n=perp(x)
  const at=(t:number,w=0)=>plus(plus(a,v,t),n,w)
  const xy=(t:number,w=0)=>plus(plus(a,x,t),n,w)
  return {d,x,n,a,b,at,xy}
}
export const steps=<T>(n:number,fn:(t:number)=>T)=>range(n+1,i=>fn(i/n))
export const arc=(c:P,x:number,y:number,a:number,b:number,n=10)=>steps(n,t=>shift(c,Math.cos(a+(b-a)*t)*x,Math.sin(a+(b-a)*t)*y))
export const group=(name:string,content:string,attr='')=>content?`<g data-part="${name}"${attr?' '+attr:''}>${content}</g>`:''
export const place=(p:P,rot=0,scale=1,sy=scale)=>`transform="translate(${pair(p)}) rotate(${f(rot)}) scale(${f(scale)} ${f(sy)})"`
/** Smooth cubic interpolation with a limited handle on each side of a
 * tight corner. Curve segments stay individually editable in SVG. */
export function curve(points:P[],closed:boolean,tension=.855){
  const n=points.length
  if(n<2)return ''
  const q=(i:number)=>points[closed?(n+i)%n:clamp(i,0,n-1)]!
  let path='M'+pair(q(0))
  if(!tension)return path+'L'+points.slice(1).map(pair).join(' ')+(closed?'Z':'')
  for(let i=0;i<(closed?n:n-1);i++){
    const a=q(i-1),b=q(i),c=q(i+1),d=q(i+2)
    const limit=len(diff(c,b))*.44
    const out=diff(c,a),back=diff(b,d)
    const handle=(v:P)=>Math.min(tension/6,limit/(len(v)+.0001))
    path+='C'+pair(plus(b,out,handle(out)))+' '+pair(plus(c,back,handle(back)))+' '+pair(c)
  }
  return path+(closed?'Z':'')
}
export type DrawingStyle={ama:boolean,job:Pick<Aim,'pass'|'stroke'|'quality'|'actor'>}
export function palette(v:DrawingStyle){
  const {job,ama}=v
  const tone=job.pass==='ink'||job.pass==='shadows',flat=job.pass==='color'||tone,mask=job.pass==='silhouette',shade=flat
  const ink=tone?'#211d31':flat?'#2a2036':'#231f33',paper='#ffffff'
  const values:Record<string,string>={
    '#763c39':'#bdb6c4','#984441':'#c8c2d1','#3d2b41':'#756c80','#2d233d':'#645978',
    '#714858':'#bbb4c1','#594165':'#b1aabd','#256272':'#e1dde6','#35314e':'#dfdbe5',
    '#13434e':'#b9b4c5','#211e38':'#b9b4c5','#398080':'#746e80','#574361':'#716b83',
    '#cb7334':'#cbc5d4','#8f2537':'#c4becf','#b63037':'#c7c0cf','#21838a':'#bfbaca','#ffe6ae':'#e4e1ea',
    '#563445':'#cdcad6','#673845':'#dfdbe2','#382639':'#868091','#8e4f45':'#908a9a',
    '#a35b35':'#b3aebe','#a1c1bb':'#e1dee7','#f1b84d':'#f5f3f6'
  }
  const base=(value:string)=>mask?ink:tone?values[value]??paper:flat||job.pass==='flat'?value:paper
  return {flat,ink,paper,mask,shade,detail:!mask,blank:base(paper),
    skin:base(ama?'#a35b42':'#c67550'),skinLow:base(ama?'#763c39':'#984441'),
    hair:base(ama?'#3d2b41':'#2d233d'),echo:base(ama?'#714858':'#594165'),
    coat:base(ama?'#f1b84d':'#c94238'),trim:base(ama?'#ffe6ae':'#ff9370'),
    dark:base(ama?'#256272':'#35314e'),dark2:base(ama?'#13434e':'#211e38'),
    panel:base(ama?'#398080':'#574361'),low:base(ama?'#cb7334':'#8f2537'),
    red:base('#b63037'),aqua:base('#21838a'),cream:base('#ffedc7'),ivory:base('#fffaf0'),
    glove:base('#563445'),leather:base('#673845'),sole:base('#382639'),shine:base('#8e4f45'),
    brass:base('#f6bc4c'),bronze:base('#a35b35'),metal:base('#a1c1bb'),
    tone,fine:flat&&!tone?'#632f3b':ink}
}
export function tools<T extends DrawingStyle>(v:T){
  const c=palette(v),{ink,mask}=c,w=v.job.stroke
  const path=(d:string,color:string='none',width=0,tint=ink,extra='')=>
    !d||mask&&color==='none'?'':`<path d="${d}" fill="${mask?ink:color}"${width>0?' stroke="'+(mask?ink:tint)+'" stroke-width="'+f(width*w)+'"':''}${extra}/>`
  const area=(p:P[],paint:string,width=0,tension=.873,tint=ink)=>path(curve(p,true,tension),paint,width,tint)
  const line=(p:P[],width=1,tint=ink,tension=.85)=>path(curve(p,false,tension),'none',width,tint)
  const dot=(p:P,r:number,paint:string,edge=0,ry=r,rot=0,tint=ink)=>r<=0||ry<=0||mask&&paint==='none'?'':`<ellipse cx="${f(p[0])}" cy="${f(p[1])}" rx="${f(r)}" ry="${f(ry)}" fill="${mask?ink:paint}"${edge?' stroke="'+(mask?ink:tint)+'" stroke-width="'+f(edge*w)+'"':''}${rot?' transform="rotate('+f(rot)+' '+pair(p)+')"':''}/>`
  const brush=(points:P[],width=1.7,color=ink,end=.025,start=.065)=>{
    if(mask||points.length<2)return ''
    const m=points.length-1
    const ps=m===1?[points[0]!,between(points[0]!,points[1]!),points[1]!]:points
    const half=(dir:number)=>ps.map((point,i)=>{
      const axis=diff(ps[Math.min(i+1,ps.length-1)]!,ps[Math.max(0,i-1)]!)
      const t=i/(ps.length-1)
      const r=i===0?start:i===ps.length-1?end:.58+.46*Math.sin((.083+.98*t)*Math.PI)
      return plus(point,perp(unit(axis)),dir*r*width*w*.5)
    })
    return area([...half(-1),...half(1).reverse()],color,0,.892)
  }
  return {v,c,area,line,brush,path,dot}
}
export type Pen=ReturnType<typeof tools<Stage>>
/** A band's front arc is selected in 3D, including below-eye views. */
export function ring(v:Stage,center:V,x:V,z:V,r:number,d:number){
  const project=(a:number)=>v.pt(add(add(center,x,r*Math.sin(a)),z,d*Math.cos(a)))
  const visible=Math.atan2(dot(v.eye,x)/r,dot(v.eye,z)/d)
  const section=(u:number)=>project(visible+(u-.5)*Math.PI)
  const arc=(from=0,to=1,n=9)=>steps(n,t=>section(from+t*(to-from)))
  return {section,arc,project,visible,full:()=>steps(17,t=>project(t*2*Math.PI)).slice(0,-1)}
}
