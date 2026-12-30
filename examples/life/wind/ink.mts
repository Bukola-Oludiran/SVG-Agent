/** Drawing vocabulary for the observatory. A unit on the paper is
 * one hundredth of a head. Every facet is projected by the acting camera. */
import {type P,type V,turn,add,mul,sub,cross,range,tau,rad,X,Y,Z} from '../../../src/construction/space.ts'
import {camera} from '../../../src/construction/life/model.ts'
export {type P,type V,turn,add,mul,sub,cross,range,tau,rad,X,Y,Z}
export type Camera=ReturnType<typeof camera>
export const n=(v:number)=>String(Math.round(v*1e3)/1e3)
export const pt=(x:number,y:number)=>n(x)+' '+n(y)
export const xy=(p:P)=>pt(...p)
export const repeat=(count:number,make:(i:number)=>string)=>range(count,make).join('')
export const polar=(r:number,a:number):P=>[r*Math.sin(rad*a),-r*Math.cos(rad*a)]
export const ink='#1c1632',plum='#391a3c',bronze='#903a37',sun='#ffcd65',milk='#fff1b2',haze='#ffe2ab'
export const field=(c:string)=>c.startsWith('@')?'url(#'+c.slice(1)+')':c
export const style=(color:string,s='none',w=0,opacity=1)=>
  `fill="${field(color)}"${w&&s!=='none'?' stroke="'+field(s)+'" stroke-width="'+n(w)+'"':''}${opacity<1?' fill-opacity="'+n(opacity)+'" stroke-opacity="'+n(opacity)+'"':''}`
export const path=(d:string,c:string,s?:string,w=0,a=1)=>d?`<path d="${d}" ${style(c,s,w,a)}/>`:''
export const stroke=(d:string,c:string,w:number,a=1)=>path(d,'none',c,w,a)
export const loop=(p:P[])=>'M'+p.map(xy).join('L')+'Z'
export const poly=(p:P[],c:string,s?:string,w=0,a=1)=>path(loop(p),c,s,w,a)
export const round=(x:number,y:number,r:number,c:string,s?:string,w=0,a=1)=>
  `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" ${style(c,s,w,a)}/>`
export const oval=(x:number,y:number,u:number,v:number,c:string,a=1,s?:string,w=0)=>
  `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(u)}" ry="${n(v)}" ${style(c,s,w,a)}/>`
export const rect=(x:number,y:number,w:number,h:number,c:string,s?:string,d=0,r=0,a=1)=>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${r>0?' rx="'+n(r)+'"':''} ${style(c,s,d,a)}/>`
export const rim=(r:number,c:string,w:number,a=1)=>round(0,0,r,'none',c,w,a)
export function group(label:string,art:string,transform='',alpha=1){
  return !art||alpha<=.0001?'':`<g${label?' data-part="'+label+'"':''}${transform?' transform="'+transform+'"':''}${alpha<1?' opacity="'+n(alpha)+'"':''}>${art}</g>`
}
export const shove=(x:number,y:number,art:string,angle=0,k=1,alpha=1,ky=k)=>
  group('',art,`translate(${pt(x,y)})${angle?' rotate('+n(angle)+')':''}${k===1&&ky===1?'':' scale('+pt(k,ky)+')'}`,alpha)
export const rotate=(d:number,art:string)=>group('',art,'rotate('+n(d)+')')
export const mask=(id:string,d:string,art:string)=>`<defs><clipPath id="${id}"><path d="${d}"/></clipPath></defs><g clip-path="url(#${id})">${art}</g>`
export const arc=(r:number,a:number,b:number)=>'M'+xy(polar(r,a))+'A'+pt(r,r)+' 0 '+(Math.abs(b-a)>180?'1':'0')+(b>a?' 1 ':' 0 ')+xy(polar(r,b))
export const star=(x:number,y:number,r:number,c:string,a=1,k=1)=>shove(x,y,path('M0 -1 Q.078 -.095 .73 0 Q.078 .085 0 1 Q-.08 .085 -.73 0 Q-.08 -.095 0 -1Z',c,undefined,0,a),0,r*k,1,r)
export function stream(seed:number){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
export type Stop=[number,string,number?]
const stops=(all:Stop[])=>all.map(([o,c,a])=>`<stop offset="${n(o)}" stop-color="${c}"${a===undefined?'':' stop-opacity="'+n(a)+'"'}/>`).join('')
export const linear=(id:string,colors:Stop[],x=0,y=1,x0=0,y0=0)=>
  `<linearGradient id="${id}" x1="${n(x0)}" y1="${n(y0)}" x2="${n(x)}" y2="${n(y)}">${stops(colors)}</linearGradient>`
export const radial=(id:string,colors:Stop[],x=.5,y=.5,r=.5)=>
  `<radialGradient id="${id}" cx="${n(x)}" cy="${n(y)}" r="${n(r)}">${stops(colors)}</radialGradient>`
export const glow=(id:string,c:string)=>radial(id,[[0,c,.93],[.17,c,.64],[.47,c,.213],[.8,c,.05],[1,c,0]])
export function matrix(v:Camera,origin:V,x:V,down:V){
  const a=v.pt(origin),p=v.pt(mul(x,.01)),q=v.pt(mul(down,.01))
  return `matrix(${xy(p)} ${xy(q)} ${xy(a)})`
}
export const plane=(v:Camera,o:V,x:V,y:V,art:string,name='',a=1)=>group(name,art,matrix(v,o,x,mul(y,-1)),a)
export const world=(v:Camera,ps:V[],color:string,s?:string,w=0,a=1)=>poly(ps.map(v.pt),color,s,w,a)
export function facet(v:Camera,o:V,x:V,y:V,z:V){
  const pos=(u:number,h:number,d=0)=>add(add(add(o,x,u/100),y,-h/100),z,d/100)
  const panel=(draw:string,d=0,id='',a=1)=>plane(v,pos(0,0,d),x,y,draw,id,a)
  return {pos,panel}
}
export const doc=(art:string,w=1920,h=1080)=>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" stroke-linecap="round" stroke-linejoin="round">${art}</svg>`
