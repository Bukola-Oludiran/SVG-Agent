/** Finish a Life ink drawing on the drawing board used for detailed portraits.
 * Hand the actual fitted neck to the same depth and shadow pass. The coat stays
 * in the life camera. Every exposure is vector geometry, including the glasses. */
import {prepareDrawing} from '../index'
import {renderBoard} from '../render'
import {compileToSvg} from '../../compile/resolve'
import {character,type PortraitOptions} from './cast'
export type {PortraitOptions} from './cast'
import {type V,O,add,dot,sub,range,mix,mul} from '../space'
import {collarWall} from './head-depth'
import {neckShell} from './neck-art'
import {projectSurface,type Shell} from './contour'
import {group,tools} from './ink'
import {renderHead} from './head'
import {clipped} from './overlap'
import {type Stage} from './model'
/** Stop the neck at the front of the actual opening. The head can project
 * in front of that seam in a nod. Restrict the cut to nearer neck pixels. */
function openCollar(v:Stage,body:Shell,cranium:Shell,art:string){
  const neck=projectSurface(v,body,.24),skull=projectSurface(v,cranium,.29)
  // The occluder is the front wall of an open collar. Its upper arc
  // matches the drawn rim. Its depth also hides the ink just outside
  // the skin, which a mask limited to skin pixels cannot do.
  const wall=projectSurface(v,collarWall(v),.213)
  const hidden=(i:number)=>{
    const p=wall.xy(i),z=wall.depth[i]!
    return z>=skull.sample(p)-.002
  }
  const cut=wall.path(hidden,1,.95)
  // The board uses unpainted paper for its lights. Block the rear
  // seam and any costume ink before printing the portrait over them.
  art=`<path d="${neck.path(undefined,1,1.16)}" fill="#fff"/>`+art
  if(!cut)return art
  const [a,b]=v.symbol('head')
  return clipped('inside-collar',`M${a-350} ${b-350}h700v700h-700Z`+cut,art)
}
/** Follow one oblique strip over the actual deformed surface. Its contact
 * with the skull and its visibility round the far side are depth tested. */
export function fibers(skin:ReturnType<typeof neckShell>,sign:number){
  const r=skin.n.rest.xyz
  const feet=skin.n.rest.points.leftCollar!
  const slices:V[]=[]
  for(const t of range(15,i=>.425+.528*i/14)){
    const y=feet[1]*.78+(skin.n.rest.points.head![1]-feet[1]*.78)*t
    const angle=.115+1.56*t+.125*Math.sin(Math.PI*t)
    let sum:V=[0,0,0],total=0
    for(const [i,p] of r.entries()){
      if(p[0]*sign<=0)continue
      const d=Math.atan2(sign*p[0],p[2]-skin.center)-angle
      const e=((p[1]-y)/.044)**2+(d/.20)**2
      if(e>8)continue
      const w=Math.exp(-e)
      sum=add(sum,skin.xyz[i]!,w);total+=w
    }
    if(total>.001){
      const a=mix(O,sum,1/total)
      const offset=add(mul(skin.n.chest.x,sign*Math.sin(angle)),skin.n.chest.z,Math.cos(angle))
      slices.push(add(a,offset,.0065))
    }
  }
  return slices.map((a,i)=>i&&i+1<slices.length?mix(a,mix(slices[i-1]!,slices[i+1]!),.63):a)
}
export function lifePortrait(v:Stage,options:PortraitOptions={}){
  const {actor,neck}=v.job
  if(v.job.pass==='color'){
    const detail=renderHead(tools({...v,job:{...v.job,quality:'detailed'}}),options)
    const {height,center}=detail.seat
    // Count sides of the requested film gate crossed by the projected
    // surfaces. Intentional close crops are reported as well.
    const [l,t,r,b]=detail.bounds
    const x=(p:number)=>(center[0]+p*height-v.center[0])*v.zoom/100
    const y=(p:number)=>(center[1]+p*height-v.center[1])*v.zoom/100
    const w=v.job.width/2,h=v.job.height/2
    const clipped=[x(l)<-w,y(t)<-h,x(r)>w,y(b)>h].filter(Boolean).length
    const counts={faces:detail.triangles,paths:(detail.art.match(/<path /g)??[]).length,clipped}
    const warnings=clipped?['The head or neck extends beyond the selected crop.']:[]
    return {...detail,report:{counts},warnings}
  }
  const {seat,plan,color,underChin}=character(v,options)
  const {origin,height,center}=seat
  // A change of basis, with no picture-plane skew. Camera axes are
  // orthogonal, so conversion to the board and back preserves depth.
  const toBoard=(u:V):V=>{
    const p=sub(u,origin)
    return [dot(v.x,p)/height,dot(v.y,p)/height,dot(v.eye,p)/height]
  }
  const toWorld=([x,y,z]:V)=>add(add(add(origin,v.x,x*height),v.y,y*height),v.eye,z*height)
  const span=2.36,size=1900,target=-.066
  const skull:{xyz:V[],faces:number[]}={xyz:[],faces:[]}
  const {board}=prepareDrawing(plan,undefined,undefined,m=>{
    if(!m.key.endsWith('-cranium'))return
    const offset=skull.xyz.length
    for(const u of m.vertices)skull.xyz.push(toWorld(m.part.world(u)))
    for(const face of m.triangles)for(const i of face)skull.faces.push(i+offset)
  })
  const skin=neck==='fitted'?neckShell(v,true,underChin):undefined
  if(skin){
    const part=board.part({id:'cervical',at:O,rotate:O,scale:1})
    const xyz=skin.xyz.map(toBoard)
    const faces=Array.from({length:skin.faces.length/3},(_,i)=>Array.from(skin.faces.subarray(i*3,i*3+3)))
    part.mesh('nape',xyz,faces,{color,weight:1.18,insideWeight:0,envelope:true})
    for(const sign of [-1,1]){
      const line=fibers(skin,sign)
      if(line.length>2)part.line(sign<0?'right-scm':'left-scm',line.map(toBoard),
        {pen:'crease',weight:.62,load:[.07,.60,1,.72,.06],lift:.0028})
    }
    if(!skull.faces.length)throw Error('Portrait needs the cranial surface.')
  }
  const {document,report}=renderBoard(board)
  const {svg,warnings}=compileToSvg(document)
  const start=svg.indexOf('<g transform'),end=svg.lastIndexOf('</svg>')
  if(start<0||end<=start)throw Error('Missing portrait projection.')
  const units=span*height*100/size
  const transform=`transform="translate(${center[0]} ${center[1]}) scale(${units}) translate(${-size/2} ${-size*(.5+target/span)})"`
  const ink=group(actor+'-portrait',svg.slice(start,end),transform)
  // Give the classic band the same opaque head. On bare paper the
  // board's highlights are transparent and would expose the old contour
  // through the cheek, exaggerating the difference between the two fits.
  const art=skin?openCollar(v,skin,skull,ink):
    `<path d="${projectSurface(v,skull,.24).path(undefined,1,1.16)}" fill="#fff"/>`+ink
  return {art,hasNeck:!!skin,seat,report,warnings,plan}
}
