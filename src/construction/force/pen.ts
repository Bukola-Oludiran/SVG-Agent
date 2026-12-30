/** A small vector pen for the quick drawing pass. Locations and
 * pressure are independent. Paths stay editable in the exported SVG. */
import {type P,type V,clamp,rad,range,spline} from '../space'
import {loadedStrokes} from '../brush'

export type {P,V}
export const plus=([x,y]:P,[u,v]:P,k=1):P=>[x+k*u,y+k*v]
export const diff=(a:P,b:P):P=>plus(a,b,-1)
export const shift=([x,y]:P,u=0,v=0):P=>[x+u,y+v]
export const mult=([x,y]:P,t:number):P=>[x*t,y*t]
export const between=(a:P,b:P,t=.5):P=>plus(a,diff(b,a),t)
export const size=([x,y]:P)=>Math.hypot(x,y)
export const gap=(a:P,b:P)=>size(diff(b,a))
export const unit=(a:P):P=>mult(a,1/(size(a)||1))
export const perp=([x,y]:P):P=>[-y,x]
export const dp=([x,y]:P,[u,v]:P)=>x*u+y*v
export const two=(t:number):P=>[Math.cos(t*rad),Math.sin(t*rad)]
export const fixed=(v:number)=>Math.round(v*100)/100
export const pair=(q:P)=>fixed(q[0])+' '+fixed(q[1])
export const path=(ps:P[],closed=false)=>'M'+ps.map(pair).join('L')+(closed?'Z':'')
export const group=(name:string,s:string,opts='')=>`<g data-part="${name}"${opts?' '+opts:''}>${s}</g>`
export const place=(s:string,p:P,angle=0,scale=1,yy=scale)=>`<g transform="translate(${pair(p)}) rotate(${fixed(angle)}) scale(${fixed(scale)} ${fixed(yy)})">${s}</g>`
export const span=(n:number,fn:(t:number)=>P):P[]=>range(n+1,i=>fn(i/n))
export function sweep(points:P[],loop=false,tension=.851,steps=6){
  if(points.length<3)return points
  return spline(points.map(([x,y]):V=>[x,y,0]),steps,loop,tension).map(([x,y]):P=>[x,y])
}
export function rotatePt(p:P,degrees:number):P{
  const [x,y]=two(degrees)
  return [p[0]*x-p[1]*y,p[0]*y+p[1]*x]
}
export function oval(c:P,x:number,y=x,rot=0,n=38):P[]{
  return range(n,i=>{
    const [u,v]=two(i*360/n)
    return plus(c,rotatePt([x*u,y*v],rot))
  })
}
export function pen(weight=1){
  const fill=(outline:P[],color:string,width=0,ink='#232134')=>outline.length?
    `<path d="${path(outline,true)}" fill="${color}"${width>0?' stroke="'+ink+'" stroke-width="'+fixed(width*weight)+'"':''}/>`:''
  const draw=(ps:P[],width=1,color='#232134',dash='')=>ps.length>1?
    `<path d="${path(ps)}" fill="none" stroke="${color}" stroke-width="${fixed(weight*width)}"${dash?' stroke-dasharray="'+dash+'"':''}/>`:''
  const brush=(ps:P[],width:number,ink='#232134',pressure=[.075,.85,1,.68,.085],smooth=true)=>{
    if(ps.length<2)return ''
    const track=smooth?sweep(ps,false,.905):ps
    return loadedStrokes(track,[track],width*weight,pressure).map(outline=>fill(outline,ink)).join('')
  }
  const dot=(c:P,rx:number,color:string,ry=rx,rot=0,width=0,ink='#232134')=>{
    if(rx<=0||ry<=0)return ''
    return `<ellipse cx="${fixed(c[0])}" cy="${fixed(c[1])}" rx="${fixed(rx)}" ry="${fixed(ry)}" fill="${color}"${rot?' transform="rotate('+fixed(rot)+' '+pair(c)+')"':''}${width>0?' stroke="'+ink+'" stroke-width="'+fixed(width*weight)+'"':''}/>`
  }
  const contour=(pts:P[],color:string,ink='#232134',width=2,tension=.793)=>{
    const ps=sweep(pts,true,tension)
    return fill(ps,color,width*.57,ink)+brush(ps,width*1.09,ink,[.52,.68,1,.8,.43,.71,1.105,.78,.5,.54],false)
  }
  const arrow=(ps:P[],color:string,width=3)=>{
    if(ps.length<2)return ''
    const track=sweep(ps,false,.967),p=track.at(-1)!,q=track[Math.max(0,track.length-3)]!
    const vec=unit(diff(p,q)),t=perp(vec),end=plus(p,vec,-3.57*width)
    return brush(track,width,color,[.14,.95,1,.6,.5],false)+fill([p,plus(end,t,width*1.27),plus(end,vec,width),plus(end,t,-width*1.27)],color)
  }
  return {fill,draw,brush,dot,contour,arrow}
}
export type Pen=ReturnType<typeof pen>
export const passes=['ink','color','silhouette','flow','volume','support'] as const
export type Pass=typeof passes[number]
export const indigo='#232238',vermilion='#d44a2c',lake='#20758b',sky='#7da2ab'
export function colors(pass:Pass,ama=false){
  const flat=pass==='color',mask=pass==='silhouette',guide=pass==='flow'||pass==='support'
  const paper='#ffffff',ink=guide?'#aab9bd':indigo
  const base=(c:string)=>mask?ink:flat?c:paper
  return {ink,mask,flat,guide,paper,blank:base(paper),hair:base(ama?'#433445':'#30253e'),
    echo:base(ama?'#745762':'#58415c'),skin:base(ama?'#955441':'#c3744f'),
    lid:base(ama?'#da8564':'#f9ad76'),gold:base('#f6bf58'),lip:base('#8d3644'),aqua:base('#33929e'),
    coat:base(ama?'#e7ae59':'#bf3b34'),edge:base(ama?'#985037':'#8f2d38'),shirt:base(ama?'#f4dbac':'#ffdd9b'),
    dark:base(ama?'#236674':'#38334d'),dark2:base(ama?'#348688':'#514662'),
    boot:base('#69414a'),sole:base('#37293d'),bench:flat?'#ebc28c':paper,wood:flat?'#c48053':paper,
    woodInk:mask?'#b5b0a9':guide?'#bbc3c4':'#6c5b55',fine:flat?'#52343c':ink,detail:!mask&&!guide}
}
export type Paint=ReturnType<typeof colors>
export const contrast=(v:number)=>clamp((v-.15)/.72)
