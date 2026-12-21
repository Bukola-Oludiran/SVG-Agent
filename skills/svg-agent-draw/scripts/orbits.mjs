// Reusable SVG-Agent orbital drawing. Load with node --import tsx.
// Coordinates in the output SVG are y-down. The source geometry is y-up.
import {homedir} from 'node:os'
import {join} from 'node:path'
const repo=process.env.SVG_AGENT_DIR||join(homedir(),'Code/SVG-Agent')
const mod=name=>import(join(repo,'src/construction/'+name+'.ts'))
const {headItem,headSurface}=await mod('head')
const {noseModel}=await mod('nasal')
const {orbitModel,browPath}=await mod('orbital')
const {add,sub,mul,dist,cross,norm,dot,Y,sample,tau,clamp,turn}=await mod('space')
const round=v=>{if(!Number.isFinite(v))throw Error('Invalid eye projection');return Math.round(v*1000)/1000}
const pt=p=>p.map(round).join(' ')
const line=a=>'M'+a.map(pt).join('L')
const patch=(a,f,s='')=>'<path d="'+line(a)+'Z" fill="'+f+'"'+s+'/>'
const curve=(a,f,w)=>'<path d="'+line(a)+'" fill="none" stroke="'+f+'" stroke-width="'+round(w)+'" stroke-linecap="round" stroke-linejoin="round"/>'
const circ=(p,r,f)=>'<circle cx="'+round(p[0])+'" cy="'+round(p[1])+'" r="'+round(r)+'" fill="'+f+'"/>'
const gradient=(name,x,y,r,colors)=>'<radialGradient id="'+name+'" gradientUnits="userSpaceOnUse" cx="'+round(x)+'" cy="'+round(y)+'" r="'+round(r)+'">'+colors.map(([offset,c])=>'<stop offset="'+offset+'" stop-color="'+c+'"/>').join('')+'</radialGradient>'
const pathLength=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
// Keep the working head in its own frame. A camera change rotates the whole
// eye surface, pigment and lids together, while aim rotates the pigment alone.
export function eyePair(input,{id='eyes',yaw=0,unit=80,wire=false,detail=1,light=-1,showFar=true,socketAdvance=0,farAperture,noseAccent=0,ink='#241527',rim='#ae4938',iris='#954320',fill='#fff9e5',spark=0,target,measure=true}={}){
 if(!/^[a-zA-Z_][\w.-]*$/.test(id))throw Error('Choose a valid SVG identifier')
 const style=headItem.parse({...input,type:'head',id:'actor',eyeModel:'sphere',planes:input.planes??{}})
 const h=headSurface(style),ball=h.globes
 const toCamera=v=>turn(v,Y,yaw)
 const position=([x,y,z])=>[unit*x,-unit*y]
 const project=p=>position(toCamera(add(p,[0,0,socketAdvance])))
 const reports={}
 // Project horizontal cross sections of the bridge. Only the surface in
 // front of the far globe can remove paint from it. A mask extends
 // inward from the tangent on each row, not from a fixed yaw threshold.
 const nose=noseModel(h.planes,style),sgn=Math.sign(yaw)||1
 const bridge=(y,f)=>{
  const a=nose.bridge(y,f)
  const b=clamp((.015-y)/(.015-nose.tip))
  return toCamera(add(a,[0,0,noseAccent*b*b*(3-2*b)]))
 }
 const noseRows=sample(22,i=>{
  const y=.081-(.081+.153)*i
  return sample(22,j=>bridge(y,j*2-1))
 })
 const edge3=noseRows.map(row=>row.reduce((l,r)=>sgn*(r[0]-l[0])>0?r:l))
 const contour=edge3.map(position)
 const atY=y=>{
   const d=clamp((y-contour[0][1])/(contour.at(-1)[1]-contour[0][1]))*22
   const i=Math.min(21,Math.floor(d))
   return contour[i][0]*(1-d+i)+contour[i+1][0]*(d-i)
 }
 const view=[-Math.sin(yaw*Math.PI/180),0,Math.cos(yaw*Math.PI/180)]
 const side=(sign)=>{
  const q=orbitModel(style,ball,sign),key=id+'-'+q.side,far=yaw*sign>0,a=Math.abs(yaw)
  const origin=project(q.c),R=q.r*unit
  const aim=q.sight(target),g=aim.direction,u=norm(cross(Y,g)),v=norm(cross(g,u))
  const N=detail>0?28:14
  const arc=(i)=>(1-Math.cos(i*Math.PI))/2
  const pigment=(dx,dy)=>add(add(add(q.c,u,dx),v,dy),g,Math.sqrt(Math.max(0,q.r**2-dx**2-dy**2)))
  const ring=(radius,dx=0,dy=0)=>sample(N,t=>pigment(dx+radius*Math.cos(t*tau),dy+radius*Math.sin(t*tau)))
  const upper=sample(N,t=>q.rim(arc(t),true)),lower=sample(N,t=>q.rim(arc(t),false))
  // Clip at the globe's apparent horizon. A hidden pigment boundary that
  // crosses the limb follows the projected great circle on its return.
  const visible=(x)=>dot(view,sub(x,q.c))>=-1e-9
  const limb=(x,eyelid=false)=>{
   if(visible(x))return project(x)
   const [i,j]=position(toCamera(sub(x,q.c)))
   if(eyelid)return [origin[0]+Math.sign(yaw)*Math.sqrt(Math.max(0,R*R-j*j)),origin[1]+j]
   const k=R/Math.max(.00001,Math.hypot(i,j))
   return [origin[0]+i*k,origin[1]+j*k]
  }
  const ir=ring(q.size),pr=ring(q.pupil),lightPoint=pigment(q.size*light*.36,q.size*.39)
  const t=upper.map(p=>limb(p,true)),b=lower.map(p=>limb(p,true))
  const border=[...t,...b.slice().reverse()]
  const span=Math.max(...border.map(p=>p[0]))-Math.min(...border.map(p=>p[0]))
  const centerZ=toCamera(add(q.c,[0,0,socketAdvance]))[2]
  const bridgeFront=far&&Math.min(...edge3.map(pt=>pt[2]))>centerZ+q.r
  const uncovered=([x,y])=>!bridgeFront||sign*(x-atY(y))>0
  const keep=border.filter(uncovered)
  const hide=far&&(!showFar||a>89||(farAperture??span)<.3||keep.length<=6)||a>97
  const shut=q.shut>.988
  const gazeDot=dot(view,g)
  if(measure){
   const maxError=ps=>Math.max(...ps.map(p=>Math.abs(dist(p,q.c)-q.r)))

   // Use analytic orthogonal diameters even on a small, coarsely drawn ring.
   const A=position(toCamera(mul(u,2*q.size))),B=position(toCamera(mul(v,2*q.size)))
   const aa=A[0]**2+A[1]**2,bb=B[0]**2+B[1]**2,ab=A[0]*B[0]+A[1]*B[1],d=Math.hypot(aa-bb,2*ab)
   reports[q.side]={bridgeFront,visibleRimPoints:keep.length,totalRimPoints:border.length,center:q.c,radius:q.r,normal:g,viewCosine:gazeDot,axisRatio:Math.sqrt(Math.max(0,(aa+bb-d)/(aa+bb+d))),
    maxRadialError:maxError([...ir,...pr,...upper,...lower]),rimGap:Math.max(...t.map((x,i)=>pathLength(x,b[i]))),hidden:hide,shut,
    vertices:measure==='vertices'?{iris:ir,upper,lower,screenIris:ir.map(x=>limb(x)),screenUpper:t,screenLower:b}:undefined}
  }
  if(hide)return ''
  let svg='<g id="'+key+'">'
  const left=origin[0],top=origin[1]
  const m=clamp((a-21)/39)
  if(bridgeFront&&!wire){
    const clipName=key+'-bridge',topY=-unit*.43,baseY=unit*.39,outer=sign*unit*.72
    const clip=[[contour[0][0]-sign*.05*unit,topY],...contour,[contour.at(-1)[0],baseY],[outer,baseY],[outer,topY]]
    svg+='<defs><clipPath id="'+clipName+'">'+patch(clip,'#ffffff')+'</clipPath></defs><g clip-path="url(#'+clipName+')">'
  }
  if(wire){
   svg+=circ(origin,R,'#ebe2d0')
   for(const axis of [u,v,g]){
    const x=norm(cross(Math.abs(dot(axis,Y))>.93?[1,0,0]:Y,axis)),y=norm(cross(axis,x))
    svg+=curve(sample(60,f=>project(add(add(q.c,x,q.r*Math.cos(tau*f)),y,q.r*Math.sin(tau*f)))), '#8f9294',.12)
   }
   svg+=curve(ir.map(project),'#d44824',.32)+curve(pr.map(project),'#be7146',.22)+curve([origin,project(add(q.c,g,q.r*1.45))],'#cb3027',.28)
   svg+=curve(t,ink,.46)+curve(b,ink,.35)
   return svg+'</g>'
  }
  const pigmentD=(ps,col,tag)=>ps.some(visible)?patch(ps.map(p=>limb(p)),col,' id="'+key+'-'+tag+'"'):''
  const hood=(a,b,shade)=>patch([...a,...b.slice().reverse()],shade)
  const edge=(top,h0)=>sample(N,t0=>{const k=arc(t0);const l=limb(q.rim(k,top),true);return [l[0],l[1]+h0*Math.sin(Math.PI*k)**.66]})
  if(detail){
    svg+=hood(edge(true,-4.4),t,'#eb8750')+hood(edge(true,-2.6),t,'#c65d39')
    svg+=hood(b,edge(false,1.4),'#ffe1a3')
    svg+=curve(edge(true,-3.3).slice(5,N-4),rim,.31)
  }
  if(!shut){
   const mat=key+'-opening',base=key+'-globe',paint=key+'-pigment'
   const apex=project(add(q.c,g,q.r)),lit=[left+light*R*.12,top+R*.22]
   svg+='<defs><clipPath id="'+mat+'">'+patch(border,'#ffffff')+'</clipPath>'
   svg+=gradient(base,...lit,R*1.27,[[0,fill],[.49,'#fff2d8'],[.76,'#d5bfab'],[1,'#8a6471']])
   svg+=gradient(paint,apex[0],apex[1]+q.size*unit*.7,q.size*unit*1.48,[[0,'#ffb347'],[.31,iris],[.82,'#4f242e'],[1,ink]])+'</defs>'
   svg+='<g clip-path="url(#'+mat+')">'+circ(origin,R,'url(#'+base+')')
   svg+=pigmentD(ir,ink,'limbus')+pigmentD(ring(q.size*.86),'url(#'+paint+')','iris')+pigmentD(pr,'#180f22','pupil')
   svg+=patch([...t,...edge(true,2.05).reverse()],'#5c3654',' opacity=".29"')
   if(visible(lightPoint)){
    const l=project(lightPoint)
    svg+=circ(l,q.size*unit*.193,'#fffef3')
    if(detail)svg+=circ(project(pigment(-light*q.size*.46,-q.size*.42)),q.size*unit*.085,'#ffdb97')
   }
   if(spark>0)svg+=circ(project(pigment(-.007,.001)),spark*q.size*unit*.34,'#fff89c')
   svg+='</g>'+curve(b,rim,.54)+curve(b.slice(10,N-1),ink,.28)
  }
  const margin=t.map(([x,y],i)=>[x,y-(.3+1.12*(.52+i/N))*Math.sin(Math.PI*i/N)**.6])
  svg+=hood(t,margin,ink)+curve(t,ink,.51)
  const tip=t[N],l=t[Math.floor(N*.69)]
  if(!far||a<55)svg+=patch([l,t[N-2],[tip[0]+sign*(far?1.5:3),tip[1]-2.1],tip],ink)
  const brow=browPath(h,style,q,sign)
  const arch=row=>sample(18,t=>position(toCamera(brow(t*(far?1-.44*m:1),row))))
  if(!far||a<37) svg+=hood(arch(1),arch(-1),ink)+curve(arch(0),ink,.38)
  else if(span>2.3){
   const ext=Math.max(...t.map(q=>sign*q[0])),k=Math.max(1.7,farAperture??span)
   const shape=r=>sample(10,u=>[sign*(ext-k-2+u*(k+2.7)),top-10-1.1*Math.sin(u*2.7)+1.1*r*Math.sin(.5+2.61*u)+1.4*u*u])
   svg+=hood(shape(1),shape(-1),ink)
  }
  if(bridgeFront&&!wire)svg+='</g>'
  return svg+'</g>'
 }
 const svg=side(1)+side(-1)
 return {svg,reports,bridge:contour,crest:noseRows.map(row=>position(row[11])),noseFront:position(bridge(nose.tip,0))}
}
