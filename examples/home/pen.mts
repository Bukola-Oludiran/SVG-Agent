import type {P} from '../../src/construction/space.ts'
export type Pt=P
export const ink='#1c152e', gloss='#fff8cd', midnight='url(#midnight)',brass='url(#inlay)',gold='url(#edge-brass)'
export const n=(x:number)=>String(+(x.toFixed(2)))
export const at=([x,y]:Pt)=>n(x)+' '+n(y)
export const pt=(x:number,y:number):Pt=>[x,y]
export const offset=([x,y]:Pt,h=0,k=0):Pt=>[x+h,y+k]
export const polar=(a:number,r=1):Pt=>[Math.cos(a)*r,Math.sin(a)*r]
export const turn=([x,y]:Pt,a:number):Pt=>{const [c,s]=polar(a*Math.PI/180);return [x*c-y*s,y*c+x*s]}
export const diff=([x,y]:Pt,[h,k]:Pt):Pt=>[x-h,y-k]
export const mul=([x,y]:Pt,c:number):Pt=>[x*c,y*c]
export const mix=(a:Pt,b:Pt,q=.5):Pt=>offset(a,...mul(diff(b,a),q))
export const dist=(a:Pt,b:Pt)=>Math.hypot(...diff(a,b))
export const span=<T,>(count:number,fn:(t:number,index:number)=>T)=>Array.from({length:count+1},(_,k)=>fn(k/count,k))
export const clip=(x:number,l=0,h=1)=>Math.min(h,Math.max(l,x))
export const smooth=(x:number)=>clip(x)**2*(3-2*clip(x))
export function spline(p:Pt[],gain=1,start='M'){
 let path=start+at(p[0])
 for(let i=1;i<p.length;i++){
   const [l,a,b,r]=[p[i-2]??p[0],p[i-1],p[i],p[i+1]??p[i]]
   const f=(a:Pt,b:Pt,c:Pt,k:number)=>{const d=diff(b,a);const k1=gain*k/Math.max(.001,dist(b,a));return offset(c,...mul(d,k1))}
   const q=dist(a,b)/3
   path+='C'+at(f(l,b,a,q))+' '+at(f(r,a,b,q))+' '+at(b)
 }
 return path
}
export function fill(d:string,c=ink,sw=0,stroke=ink,more=''){
 return '<path d="'+d+'" fill="'+c+'"'+(sw>0?' stroke="'+stroke+'" stroke-width="'+n(sw)+'"':'')+more+'/>'
}
export const line=(d:string,w:number,c=ink,more='')=>fill(d,'none',w,c,more)
export function spot([x,y]:Pt,r:number,c:string,w=0,edge=ink,h=r,more=''){
 if(r<.01||h<.01)return ''
 return '<ellipse cx="'+n(x)+'" cy="'+n(y)+'" rx="'+n(r)+'" ry="'+n(h)+'" fill="'+c+'"'+(w>0?' stroke-width="'+n(w)+'" stroke="'+edge+'"':'')+more+'/>'
}
export function weight(p:Pt[],width:number|((t:number)=>number),c=ink,bias=0){
 const [a,b]=[1,-1].map(sign=>p.map((o,i)=>{
  const [dx,dy]=diff(p[i+1]??o,p[i-1]??o)
  const t=i/(p.length-1),thick=typeof width==='number'?width*(.13+.87*Math.sin(t*Math.PI)**.69):width(t)
  const k=(sign+bias)*thick*.5/(Math.hypot(dx,dy)||1)
  return offset(o,-dy*k,dx*k)
 }))
 return fill(spline(a)+spline(b.reverse(),1,'L')+'Z',c)
}
export const ribbon=(a:Pt[],b:Pt[],c:string,w=0,edge=ink)=>fill(spline(a)+spline([...b].reverse(),1,'L')+'Z',c,w,edge)
export const group=(id:string,body:string,tr='',other='')=>'<g'+(id?' id="'+id+'"':'')+(tr?' transform="'+tr+'"':'')+other+'>'+body+'</g>'
export const alpha=(k:number)=>' opacity="'+n(clip(k))+'"'
export const fx=(body:string)=>group('',body,'',' data-paint="light"')
export const trans=(p:Pt,ang=0,k=1,l=k)=>'translate('+at(p)+')'+(ang?' rotate('+n(ang)+')':'')+(k===1&&l===1?'':' scale('+n(k)+' '+n(l)+')')
export const mask=(id:string,d:string,art:string)=>'<defs><clipPath id="'+id+'"><path d="'+d+'"/></clipPath></defs><g clip-path="url(#'+id+')">'+art+'</g>'
export const grad=(id:string,stops:string[],v:number[]=[0,0,0,1])=>'<linearGradient id="'+id+'" '+v.map((p,i)=>['x1','y1','x2','y2'][i]+'="'+p+'"').join(' ')+'>'+stops.map((c,i)=>'<stop offset="'+n(i/(stops.length-1))+'" stop-color="#'+c+'"/>').join('')+'</linearGradient>'
export const star=([x,y]:Pt,r:number,c=gloss,s=.74)=>group('',fill('M0 -1C.12 -.18 .18 -.08 1 0C.18 .08 .12 .18 0 1C-.12 .18 -.18 .08 -1 0C-.18 -.08 -.12 -.18 0 -1Z',c),trans([x,y],0,r*s,r))

