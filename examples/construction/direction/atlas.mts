/** Flat vector plates. Project the very same objects as the drawing
 * commands. No pixels, traced contours or camera-dependent warps. */
import {Resvg} from '@resvg/resvg-js'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {camera,type DentalCore} from '../../../src/construction'
import {type V,type P,sample,lerp,mix,sub,dot} from '../../../src/construction/space'

export const paper='#fffdf8',ink='#211e2b',quiet='#4a5160',bronze='#ac411f',blue='#176e7d',red='#b6402b',gold='#ab581f',faint='#d6d1c5'
export const font='Arial',book='Georgia',mono='Menlo'
export const fmt=(x:number)=>String(Number(x.toFixed(2)))
const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;')
export const type=(x:number,y:number,str:string,size=23,fill=ink,weight=400,family=font,anchor='start',spacing=0)=>`<text x="${x}" y="${y}" fill="${fill}" font-family="${family}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" letter-spacing="${spacing}">${esc(str)}</text>`
export const small=(x:number,y:number,s:string,c=blue,anchor='start')=>type(x,y,s,19,c,600,mono,anchor,1.25)
export const line=(pts:P[],stroke=quiet,size=1.55,fill='none',dash='',closed=false)=>`<path d="M${pts.map(q=>q.map(fmt).join(' ')).join('L')}${closed?'Z':''}" fill="${fill}" stroke="${stroke}" stroke-width="${fmt(size)}"${dash?' stroke-dasharray="'+dash+'"':''}/>`
export const bar=(a:number,y:number,b:number,c=faint,w=1.5)=>line([[a,y],[b,y]],c,w)
export const dotAt=([x,y]:P,c=red,r=5,bg=paper)=>`<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${r}" fill="${c}" stroke="${bg}" stroke-width="1.7"/>`
export const rect=(x:number,y:number,w:number,h:number,c=paper)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`
export const rule=(a:P,b:P,c=faint,n=1.5,d='')=>line([a,b],c,n,'none',d)
export function writePlate(out:string,id:string,title:string,body:string,width=1800,height=1312){
 mkdirSync(out,{recursive:true})
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(title)}" stroke-linecap="round" stroke-linejoin="round"><title>${esc(title)}</title>${rect(0,0,width,height)}${body}</svg>`
 if(/NaN|Infinity|<image|<filter|<script|undefined/.test(svg))throw Error('Invalid marks on '+id)
 const ids=Array.from(svg.matchAll(/ id="([^"]+)"/g),m=>m[1])
 if(new Set(ids).size!==ids.length)throw Error('Duplicate identifier on '+id)
 writeFileSync(join(out,id+'.svg'),svg)
 const png=new Resvg(svg,{fitTo:{mode:'width',value:Math.round(width*1.6)}}).render().asPng()
 writeFileSync(join(out,id+'.png'),png)
 console.log(id,svg.length,png.length)
}
export const banner=(n:string,title:string,tip1:string,tip2:string)=>small(64,51,'A SONG FOR SIX    /    ORU     ·     FORM STUDIES',bronze)
   +type(64,134,title,64,ink,400,book,'start',-1.35)
   +type(926,93,tip1,24,quiet)+type(926,129,tip2,24,quiet)
   +small(1736,51,'PLATE  '+n,bronze,'end')+bar(64,172,1736,ink,2.2)
export const footer=(a:string)=>bar(64,1235,1736,ink,1.7)+type(64,1281,a,21,quiet)+small(1736,1280,'SVG AGENT    /    3D → INK',blue,'end')
export const callout=(a:P,x:number,y:number,label:string,c:string,anchor='start',sz=20)=>{
 const d=anchor==='start'?1:-1
 return line([a,[x-d*30,y-7],[x-d*8,y-7]],c,1.65)+dotAt(a,c,4.2)+type(x,y,label,sz,c,600,font,anchor)
}
export const frame=(x:number,y:number,density:number,az:number,el:number,target:V=[0,-.315,.254])=>{
 const cam=camera({projection:'orthographic',azimuth:az,elevation:el,span:2,target})
 const at=(a:V):P=>{
    const [u,v]=cam.plot(a)
    return [x+density*u,y-density*v]
 }
 const curve=(fn:(t:number)=>V,c=quiet,w=1.85,dash='',n=48)=>line(sample(n,t=>at(fn(t))),c,w,'none',dash)
 return {at,curve,density,cam}
}
export type Frame=ReturnType<typeof frame>
export function barrel(view:Frame,c:DentalCore,fill=false,back=false){
 const {at,curve}=view
 const edge=fill?'#625365':'#aa9588',grid=fill?'#b4a295':'#cec0ad'
 const cap=(v:number)=>sample(90,t=>at(c.barrel(t,v)))
 const base=cap(0),roof=cap(1)
 let body=''
 const start=fill?Math.max(0,view.cam.view.azimuth/180):0,end=fill?Math.min(1,1+view.cam.view.azimuth/180):1
 const front=(h:number)=>sample(80,t=>at(c.barrel(lerp(start,end,t),h)))
 if(fill){
    body+=line([...front(1),...front(0).reverse()],edge,2.4,'#f2e6d3','',true)
    body+=line(roof,edge,2.4,'#fff4de','',true)
 }else{
    for(const h of [1,0])body+=rule(at(c.barrel(0,h)),at(c.barrel(1,h)),grid,1.6,'7 7')
    body+=line(roof,edge,1.9,'none',back?'6 6':'')
 }
 if(fill||back)for(const h of [.24,.5,.76])body+=curve(t=>c.barrel(lerp(start,end,t),h),grid,1.5,fill?'':'5 7')
 const ends=fill?[start,...[.125,.25,.375,.5,.625,.75,.875].filter(t=>t>start&&t<end),end]:[0,.5,1]
 for(const t of ends){
   const high=t===.5
   body+=rule(at(c.barrel(t,0)),at(c.barrel(t,1)),high?bronze:t===start||t===end?edge:grid,high?2.35:1.5,fill?'':'7 6')
 }
 body+=line(fill?front(0):base,edge,2.1)
 if(fill){
    const a=at([0,c.roof,c.center])
    body+=rule(a,at(c.barrel(.5,1)),bronze,1.9)
    body+=dotAt(a,bronze,4.5)+dotAt(at(c.barrel(.5,1)),bronze,5)
 }
 return body
}
/** Project the four bounding strips of a horseshoe. Each rail has two
 * tangent breaks for the straight arms. A visible cap closes the band. */
export function archSolid(view:Frame,core:DentalCore,top:boolean,wire=false){
 const row=top?core.upper:core.lower
 const {at,cam}=view
 const dark=top?'#973d27':'#155e70',cap=top?'#f8c69e':'#a8dcd9',wall=top?'#ed946b':'#70bbc2'
 const grid=top?'#d38158':'#448e9c'
 const up=dot(sub(row.at(.5,1),row.at(.5,0)),cam.toward)>0
 const v=up?1:0
 const points=(a:number,b:number)=>{
   const lo=.5-row.halfArc,hi=.5+row.halfArc
   return [row.at(0,a,b),...sample(68,t=>row.at(lerp(lo,hi,t),a,b)),row.at(1,a,b)]
 }
 const pair=[0,1].map(u=>[points(v,u),points(1-v,u)] as const)
 const [outer,inner]=pair as [typeof pair[number],typeof pair[number]]
 const foot=(index:0|1)=>[...outer[index],...inner[index].slice().reverse()]
 if(wire)return line(foot(0).map(at),dark,1.7,'none','7 5',true)+line(foot(1).map(at),dark,1.7,'none','7 5',true)
 // At the back of the U the short end faces close the two arms.
 const loops=[outer,inner,...[0,1].map(t=>[ [row.at(t,v),row.at(t,v,1)], [row.at(t,1-v),row.at(t,1-v,1)] ] as const)]
 let body=line(foot(1).map(at),dark,2.1,wall,'',true)
 const faces=loops.flatMap(([a,b],i)=>a.slice(1).map((p,j)=>{
     const z=dot(mix(p,a[j]!),cam.toward)
     const fill=i===1?grid:wall
     const corners=[a[j]!,p,b[j+1]!,b[j]!].map(at)
     return {z,svg:line(corners,fill,1,fill,'',true)+rule(corners[2]!,corners[3]!,dark,2.3)}
 }))
 body+=faces.sort((a,b)=>a.z-b.z).map(q=>q.svg).join('')
 body+=line(foot(0).map(at),dark,2.25,cap,'',true)
 if(Math.abs(dot(sub(row.at(.5,1),row.at(.5,0)),cam.toward))>.009){
   for(const t of [.07,.18,.268,.354,.428,.5,.572,.646,.732,.82,.93]){
     body+=rule(at(row.at(t,v,.08)),at(row.at(t,v,.92)),grid,t===.5?1.9:1.16)
   }
 }
 return body
}
export function pair(view:Frame,c:DentalCore,lowerFirst=true){
 return archSolid(view,c,!lowerFirst)+archSolid(view,c,lowerFirst)
}
