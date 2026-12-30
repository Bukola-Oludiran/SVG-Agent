/** Paths in the whale's coordinates. Art inlays share the projection of
 * the plate underneath them. Keep curves as cubic and quadratic segments. */
import {type P,type V,clamp,lerp,lerp2,sample,X,Y} from '../../../src/construction/space.ts'
import {group,pt,xy,path,stroke,linear,radial,glow} from '../wind/ink.mts'
import {ease} from '../../../src/construction/winding/spring.ts'
import type {Profile} from '../../../src/construction/keeper/leviathan.ts'
export * from '../wind/ink.mts'
export {clamp,lerp,lerp2,sample,ease}
export {beat,blink} from '../answer/timeline.mts'
export {gold,edge,fire,black,marine,leaf,pin,jewel,wheel} from '../wind/metal.mts'
export type Map2=(x:number,y:number)=>P
export const pearl='#fff7d6',azure='#62f6ef',lightBlue='#c9fffa',night='#100f2c',deep='#141939',plating='#277887',apricot='#ff9c53',flame='#fa654c',wine='#662351',dusky='#694b8a'
export const curve=(ps:P[],a=.17)=>{
  let d='M'+xy(ps[0]!)
  for(let i=1;i<ps.length;i++){
    const [u,v]=ps[i-2]??ps[0]!,[x,y]=ps[i-1]!,[j,k]=ps[i]!,[m,l]=ps[i+1]??ps[i]!
    d+='C'+pt(x+a*(j-u),y+a*(k-v))+' '+pt(j-a*(m-x),k-a*(l-y))+' '+pt(j,k)
  }
  return d
}
export const band=(a:P[],b:P[])=>curve(a)+curve(b.slice().reverse()).replace('M','L')+'Z'
export const chain=(a:P[])=>'M'+a.map(xy).join('L')
export const matrix2=(q:number[])=>'matrix('+q.map(x=>Math.round(x*1e6)/1e6).join(' ')+')'
export const seat=(v:Profile,p:V,art:string,tag='',a=1,u=X,w=Y)=>group(tag,art,matrix2(v.uv(p,u,w).matrix),a)
export const remap=(d:string,f:Map2)=>d.replace(/(-?(?:\d*\.)?\d+)[ ,]+(-?(?:\d*\.)?\d+)/g,(_,x,y)=>xy(f(+x,+y)))
export const at=(f:Map2)=>(d:string,c:string,s?:string,w=0,a=1)=>path(remap(d,f),c,s,w,a)
export const mark=(f:Map2)=>(d:string,c:string,w:number,a=1)=>stroke(remap(d,f),c,w,a)
export const op=(r:string,g:string,t:number)=>{
  const c=(s:string,i:number)=>parseInt(s.slice(i,i+2),16)
  return '#'+[1,3,5].map(i=>Math.round(lerp(c(r,i),c(g,i),clamp(t))).toString(16).padStart(2,'0')).join('')
}
export const pulse=(t:number,b:number,l:number,r=l)=>ease(t,b-l,b)-ease(t,b,b+r)
export const soft=(t:number,a:number,b:number,c:number,d:number)=>ease(t,a,b)-ease(t,c,d)
export const colors=()=>linear('enamel',[[0,'#79fbe9'],[.063,'#249fc0'],[.25,'#25518e'],[.581,'#142551'],[.777,'#20183e'],[1,'#116881']],.085,1)
  +linear('spar',[[0,'#65ebe8'],[.139,'#24899d'],[.49,'#1c456b'],[1,'#342459']],.34,.91)
  +linear('belly',[[0,'#d4d8ed'],[.26,'#eae9d1'],[.444,'#a1d1df'],[.742,'#618fb4'],[1,'#383359']],.08,.99)
  +linear('flipper',[[0,'#5fcad9'],[.231,'#207c9a'],[.424,'#184670'],[.825,'#17234b'],[1,'#332253']],.283,.8)
  +linear('india',[[0,'#301c42'],[.337,'#141631'],[1,'#153e6b']])
  +linear('copper',[[0,'#ffde84'],[.358,'#eb8b43'],[.389,'#984537'],[.614,'#ffbf5b'],[1,'#9f3046']],.94,.279)
  +linear('whitecap',[[0,'#fffdef'],[.32,'#fff8bd'],[.703,'#90f6e8'],[1,'#5ca5ce']],.59,.822)
  +linear('featherblue',[[0,'#dffff4'],[.15,'#6cf9e8'],[.271,'#1ecac6'],[.518,'#1c77a3'],[1,'#0e284f']],.31,.961)
  +linear('hourGilt',[[0,'#ffffcf'],[.22,'#ffdf7c'],[.376,'#fdbe46'],[.416,'#e57130'],[.711,'#ffcc69'],[1,'#fff8c8']],.956,.281)
  +radial('azurecoil',[[0,'#d6ffff'],[.233,'#42edff'],[.702,'#077395'],[1,'#163969']])
  +radial('suncoil',[[0,'#ffffff'],[.334,'#ffffac'],[.778,'#ff9c2e'],[1,'#d0293f']])
  +glow('pinkshine','#ff686c')+glow('bluebeam','#77f8ff')+glow('yellowbeam','#ffe17c')+glow('shine','#fffacb')+glow('seablue','#3d6eee')
