/** All Life views start with the same posed, fitted construction. Changing
 * quality only changes how finely the visible contours are sampled. */
import {type P,type V,dot,sub} from '../space'
import {type Pen,type DrawingStyle,tools,group,pair,curve,unit,diff,plus,perp} from './ink'
import {character,headPlan,type FaceRequest,type PortraitOptions} from './cast'
import type {Shell} from './contour'
import {exposure,volume,projectHead,shell,type View,type PlateView,type Volume} from './head-depth'
import {reflected,type Bounce} from './bounce'
import {inks,Dye,swatches,tones} from './head-paint'
import {classicNeck} from './neck-art'
import {portraitGuide} from './portrait-guide'
import {headSkin} from '../contact/head'
import {wardrobe,type Apparel} from './wardrobe'
import {glazes} from './glaze'
import {contours} from './head-trace'
import {illuminate} from './cast-light'
import {movingFace,type MovingArt} from './moving-art'
import type {Trail} from './face-mesh'

function pressure(points:P[],width:number,load?:number[]){
  const end=points.length-1
  if(!load)return ''
  const half=(direction:number)=>points.map((p,i)=>{
    const x=i/end*(load.length-1),lo=Math.min(load.length-2,Math.floor(x)),a=x-lo
    const r=(load[lo]!*(1-a)+load[lo+1]!*a)*.5*width*direction
    const n=perp(unit(diff(points[Math.min(i+1,end)]!,points[Math.max(0,i-1)]!)))
    return plus(p,n,r)
  })
  return curve([...half(1),...half(-1).reverse()],true,.84)
}
type HeadPen=ReturnType<typeof tools<DrawingStyle>>
function details(g:HeadPen,q:Volume,c:PlateView,mono:boolean){
  const {depth,ox,oy,w,h,scale}=c,{view}=q
  const {job}=g.v
  const project=(a:V):V=>[dot(a,view.x),dot(a,view.y),dot(a,view.z)]
  const traces=new Map<string,string>()
  function trace(m:Trail,points:V[]){
    const {id,weight,bias,load}=m
    const hair=/flow|tease|tendril|curl|wisp|flyaway|arc|hairline/.test(id)
    const light=hair&&/flow|curl|tease/.test(id)
    const paint=mono?'#211a2e':light?(g.v.ama?'#9c5765':'#804866'):hair?'#170f2e':/lip|lid|corner/.test(id)?'#43182b':'#652337'
    const size=(light?.31:hair?.41:.385)*weight*job.stroke
    let ps:P[]=[]
    const finish=()=>{
      if(ps.length>1){
        const path=pressure(ps,size,load??[.06,.81,1,.69,.03])
        traces.set(paint,(traces.get(paint)??'')+path)
      }
      ps=[]
    }
    const point=(x:number,y:number,z:number)=>{
      const u=Math.round(ox+x*scale),v=Math.round(oy-y*scale)
      if(u<0||u>=w||v<0||v>=h||depth[v*w+u]!<z+bias+.0025){
        ps.push([x*100,-y*100])
      }else finish()
    }
    for(let i=0;i<points.length;i++){
      const [x,y,z]=points[i]!
      if(i){
        const a=points[i-1]!,d=sub([x,y,z],a)
        const n=Math.min(10,Math.ceil(Math.hypot(d[0],d[1])*68))
        for(let k=1;k<n;k++)point(a[0]+d[0]*k/n,a[1]+d[1]*k/n,a[2]+d[2]*k/n)
      }
      point(x,y,z)
    }
    finish()
  }
  for(const m of q.trails){
    const flip=(m.id==='tip-plane'||m.id==='septum')&&view.z[0]<0
    trace(m,m.points.map(p=>project(flip?[-p[0],p[1],p[2]]:p)))
  }
  return group('pressure',Array.from(traces,([color,d])=>g.path(d,color)).join(''))
}
export type PrintOptions={motion?:MovingArt,bounce?:Bounce,density?:number,weight?:number,mark?:(c:PlateView,mono:boolean)=>string}
export function print(g:HeadPen,q:Volume,role:ReturnType<typeof headPlan>,seat:{center:P,height:number},cloth?:Apparel,options:PrintOptions={}){
  const {v,c,path,line,brush}=g,{job}=v
  const mono=job.pass!=='color'&&job.pass!=='form'&&job.pass!=='flat',mask=job.pass==='silhouette'
  const detailed=job.quality==='detailed',shade=!mask&&job.pass!=='flat'&&job.pass!=='lines'&&job.pass!=='structure'
  const resolution=options.density??(detailed?846:238)
  const frame=exposure(q,resolution,shade)
  options.motion?.inspect?.(frame.camera,q)
  const map=inks(frame,role.color,shade,mask,v.ama,cloth)
  const {edge,field,seams,bounds}=contours(frame.camera,map,mask)
  const {defs,colour}=swatches(v,mono,cloth?.full)
  const glaze=!mono&&shade?glazes(frame.camera,q.view,role,defs,v.ama):undefined
  const shadeInk=job.pass==='shadows'?'#756881':mono?'#211b2e':'#21142c'
  const outer=(detailed?.55:.89)*(options.weight??1)
  let a=path(edge,mask?c.ink:colour(Dye.Skin,0),outer,shadeInk)
  if(!mask){
    for(let m=Dye.Skin;m<Dye.Count;m++){
      const solid=m===Dye.Skin?'':field(m,0)
      if(m!==Dye.Skin&&!solid)continue
      const base=m===Dye.Skin?'none':colour(m,0)
      let paint=path(solid,base,.115,base)
      if(shade)for(let t=1;t<tones;t++){
        const d=field(m,t)
        if(d){const value=colour(m,t);paint+=path(d,value,.084,value)}
      }
      if(m===Dye.Skin&&glaze)paint+=glaze.flush(edge)
      const weight=m===Dye.Hair?.51:m===Dye.Brass||m===Dye.Band||m===Dye.Glass||m===Dye.Leather?.36:
        m===Dye.Egg||m===Dye.Iris?.26:m>=Dye.Hand?.263:m>=Dye.Coat?.28:0
      if(weight>0)paint+=path(solid,'none',weight*(detailed?1:1.45)*(options.weight??1),shadeInk)
      a+=group('paint-'+Dye[m].toLowerCase(),paint)
    }
    if(glaze&&options.motion?.light)a+=illuminate(q,frame.camera,options.motion.light)
    if(glaze&&options.bounce)a+=group('reflected-light',reflected(frame.camera,options.bounce))
    for(const [i,list] of seams.entries()){
      const color=mono?shadeInk:['#3a162a','#642132','#823638','#1b112d'][i]!
      const width=[.62,.42,.32,.35][i]!*(detailed?1:1.42)*(options.weight??1)
      for(const ps of list){
        const loop=ps[0]===ps.at(-1)
        a+=loop?line(ps,width,color):brush(ps,width,color)
      }
    }
    a+=path(edge,'none',outer,shadeInk)
    if(job.pass!=='shadows')a+=options.motion
      ?movingFace(q,frame.camera,{mono,ama:v.ama,weight:job.stroke*(options.weight??1)})
      :details(g,q,frame.camera,mono)
    if(glaze&&v.ama)a+=glaze.lenses()
    if(options.mark&&job.pass!=='shadows')a+=options.mark(frame.camera,mono)
  }
  if(defs.length)a='<defs>'+defs.join('')+'</defs>'+a
  const neck=q.pieces.some(p=>p.surfaces[0]?.name==='cervical')
  if(neck)a=group('neck-skin',a)
  if(q.view.z[2]<0)a=group('nape',a)
  const transform=`transform="translate(${pair(seat.center)}) scale(${seat.height.toFixed(7)})"`
  const art=group(job.actor+'-portrait',a,transform+` data-model="life-head-v1" data-quality="${job.quality}"`)
  return {art,bounds,hasNeck:neck,triangles:q.triangles,resolution}
}
/** A camera basis in head coordinates. Useful for other posing tools that
 * provide their own neck. Center and height are in drawing units. */
export function characterHead(job:DrawingStyle['job']&FaceRequest,view:View,center:P,height:number,
    surfaces?:{skin:Shell,collar?:Shell}){
  const role=headPlan(job),q:Volume=projectHead(role,view)
  if(surfaces){
    const project=(p:V):V=>[dot(view.x,p),dot(view.y,p),dot(view.z,p)]
    const skin=shell(surfaces.skin,'cervical',view,project)
    q.pieces.push(skin);q.triangles+=skin.solid/3
    if(surfaces.collar)q.collar=shell(surfaces.collar,'opening',view,project)
  }
  const g=tools({job,ama:job.actor==='ama'})
  return {...print(g,q,role,{center,height:height/100}),plan:role.plan}
}
export function renderHead(g:Pen,options:PortraitOptions={}){
  const role=character(g.v,options,true)
  return {...print(g,volume(g.v,role),role,role.seat),seat:role.seat,plan:role.plan}
}
export function head(g:Pen){return renderHead(g).art}
/** Use the upper cut of the same jacket at portrait scale. Expose the
 * layered artwork and its seat so fixed studio cameras can frame it. */
export function renderBust(g:Pen,options:PortraitOptions={},actingSide?:'left'|'right',cast?:Shell[]){
  const {v}=g
  const role=character(v,options,true)
  const q=volume(v,role,true)
  const {pieces,local}=wardrobe(v,q.frame,q.camera,role.seat.height,actingSide,false,headSkin(role))
  q.pieces.push(...pieces)
  q.triangles+=pieces.reduce((s,p)=>s+p.solid/3,0)
  const casting=cast?.map((s,i)=>shell(s,'casting-'+i,q.frame,q.camera))
  const result=print(g,casting?{...q,casting}:q,role,role.seat,local)
  const art=(result.hasNeck?'':classicNeck(g))+result.art
  const overlay=v.job.pass==='structure'
    ?group('constructed-head',art,'opacity=".34"')+portraitGuide(v,role):art
  return {...result,art:overlay,seat:role.seat,plan:role.plan}
}
