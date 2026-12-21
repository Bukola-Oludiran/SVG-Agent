/** Solve actual eye positions around a leading limb. Compare the depth
 * change with the axial compression. A small projected bone alone could
 * be an orthographic end view with no increase in apparent size. */
import {type Figure,signOf} from './pose'
import {approachSchema,type Approach,type DepthSubject} from './advance'
import {type Envelope,figureEnvelope,sidePoint,fitLens,aimCamera,across,projectedBox} from './apparent'
import {type V,add,cross,norm,mix,sub,dist,dot,turn,clamp,lerp,perpendicular,distance2,Z,Y,type Camera} from './space'
import {nearPolicy} from './near-policy'
export const lensRules={
 size:{skip:[0,0,0],hint:[.31,.04,0],aim:[.77,.12,0],bold:[1.3,.22,0],largest:[0,.53,0],depth:[0,.11,.75]},
 axis:{skip:[0,0],short:[.38,0],stack:[.72,0],read:[.08,.53],sweep:[.24,.36]},
 face:{skip:[0,0],turn:[.3,0],gap:[0,.41],eyes:[.35,.68],strict:[.85,1.31]},
 support:{skip:[0,0,0],space:[.26,.36,0],ends:[.44,.04,0],stay:[.14,.28,.21],easy:[0,0,.46]},
} as const
export type NearRule={ [K in keyof typeof lensRules]:keyof typeof lensRules[K]}
export const ordinaryLens:NearRule={size:'skip',axis:'skip',face:'skip',support:'skip'}
export type DepthDraft={id:string;features:number[]}
export function rankLenses<T extends DepthDraft>(rows:T[],cfg:NearRule=nearPolicy){
 const weights=[...lensRules.size[cfg.size],...lensRules.axis[cfg.axis],...lensRules.face[cfg.face],...lensRules.support[cfg.support]]
 return rows.map(row=>{
    if(row.features.length!==weights.length)throw Error('Depth measurements do not match the lens rule.')
    return {...row,score:row.features.reduce((s,v,i)=>s+v*weights[i]!,0)}
 }).sort((a,b)=>b.score-a.score)
}
// Magnification goals for the separate studies. Apparent widths are
// compared against the head except when looking down the whole figure.
const target:Record<DepthSubject,[number,number]>={fist:[1.32,2.77],palm:[1.49,2.27],sole:[1.64,2.37],knee:[1.24,2.23],head:[2.54,2.54]}
function readDepth(e:Envelope,request:Approach){
 const {focus,lead,force}=approachSchema.parse(request),far=lead==='left'?'right':'left'
 const hand=focus==='fist'||focus==='palm',foot=focus==='sole',above=focus==='head'
 const {j,skull,points,body,core,chest,m}=e
 const ankle=sidePoint(e,lead,true),palm=sidePoint(e,lead,false)
 const end=hand?palm:foot?ankle:above?skull:j(lead+'Knee')
 const base=hand?j(lead+'Shoulder'):above?core:j(lead+'Hip')
 const other=above?mix(j('leftAnkle'),j('rightAnkle')):skull
 const axis=norm(sub(end,base))
 const local=points.filter(q=>q.region===lead+(hand?'Hand':'Foot'))
 const away=[sidePoint(e,far,true),sidePoint(e,far,false),hand?ankle:palm]
 const [goal,max]=target[focus]
 const natural=above?1:hand?(focus==='palm'?.79:.49):foot?.68:.53
 const ideal=lerp(natural,goal,force)
 const mag=lerp(1,max,force)
 const read=(cam:Camera)=>{
   const project=(q:V)=>cam.plot(q)
   const scale=body.scale,bone=dist(base,end)
   const diameter=across(cam,skull,.781*scale)
   const short=distance2(project(end),project(base))/across(cam,mix(end,base),bone)
   const gain=cam.depth(other)/cam.depth(end)
   const gap=distance2(project(end),project(e.eye))
   const width=hand?projectedBox(cam,local).w:across(cam,end,scale*(foot?.556*body.footSize:.423*body.build))
   const size=above?gain:width/diameter
   const facing=dot(e.front,norm(cam.toEye(skull)))
   const clear=above?1:clamp((gap-(width+diameter)*.377)/diameter)
   const ends=away.map((u,i)=>{
      const to=[end,skull,...away.filter((_,idx)=>idx!==i)]
      return clamp(Math.min(...to.map(v=>distance2(project(u),project(v))))/diameter)
   })
   const trunk=distance2(project(core),project(skull))/diameter
   const agreement=(q:number,v:number,w:number)=>Math.exp(-Math.abs(Math.log(Math.max(q,.001)/v))*w)
   const features=[agreement(size,ideal,1.66),clamp((gain-1)/2.71),agreement(gain,mag,1.9),
      clamp(1-short),Math.exp(-(((short-.32)/.277)**2)),clamp(1-Math.abs(facing-.828)/.9),clear,
      ends.reduce((x,y)=>x+y)/ends.length,above?clamp(trunk/1.67):clamp(trunk/3.2),clamp((90-cam.view.fov)/60)]
   return {gain,short,size,facing,clear,features}
 }
 return {axis,base,end,other,read,points,chest,forward:norm(m.vector(Z)),up:norm(m.vector(Y))}
}
export function lensCandidates(actor:Figure,request:Approach){
 const opt=approachSchema.parse(request),d=signOf(opt.lead)
 const e=figureEnvelope(actor),s=readDepth(e,opt)
 const near=s.end,focus=opt.focus
 const axis=norm(mix(s.axis,s.forward,focus==='head'?.07:.092))
 const vertical=perpendicular(axis,s.up)
 const side=norm(cross(vertical,axis))
 function draft(label:string,angle:number,height:number,distance:number){
    const direction=turn(turn(axis,side,-height),vertical,angle*d)
    const eye=add(near,direction,distance*actor.scale)
    const axisTarget=mix(near,mix(s.chest,e.core,.42),clamp(distance/(distance+3.57),.19,.74))
    const aim=aimCamera(eye,axisTarget)
    const lens=fitLens(aim,s.points)
    if(!lens)return undefined
    const stat=s.read(lens.cam)
    if(label!=='normal'&&(stat.gain<1.035||stat.facing<-.38))return undefined
    return {id:label,view:lens.cam.view,near:lens.near,...stat}
 }
 const push=(q:ReturnType<typeof draft>)=>{if(q)rows.push(q)}
 const rows:NonNullable<ReturnType<typeof draft>>[]=[]
 const testSide=opt.side==='inside'?-1:1
 const tilt=focus==='sole'||focus==='knee'?13:focus==='head'?-9:7
 push(draft('normal',22*testSide,tilt,10))
 for(const near of [5.4,3.55,2.67,2.02,1.53,1.14,.89,.677,.508]){
   for(const [a,b] of [[-18,1],[-12,24],[0,0],[5,-17],[8,12],[14,25],[18,-4],[24,11],[32,-18],[34,22],[46,4],[-26,-11]] as const){
      if((opt.side==='inside'&&a>0)||(opt.side==='outside'&&a<0))continue
      push(draft('d'+String(near).replace('.','')+'h'+a+'v'+b,a,b,near))
   }
 }
 if(!rows.length)throw Error('No whole figure fits this angle. Open the pose or choose another leading form.')
 return {rows,focus,near,base:s.base,other:s.other}
}
export function chooseLens(actor:Figure,request:Approach,cfg:NearRule=nearPolicy){
 const {rows}=lensCandidates(actor,request)
 const ranked=rankLenses(rows,request.force===0?ordinaryLens:cfg)
 return {best:ranked[0]!,alternatives:ranked.slice(1,6),policy:cfg,considered:rows.length}
}
