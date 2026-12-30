/** Project head, clothed body, both hands and the key in one depth
 * buffer. Finger occlusion follows the triangles at every camera. */
import {type V,sub,mul,dot,mix,range} from '../space'
import type {Character} from '../handoff/hand'
import {character} from '../life/cast'
import {headSkin} from '../contact/head'
import {tools,group} from '../life/ink'
import {wardrobe} from '../life/wardrobe'
import {Dye as D} from '../life/head-paint'
import {movingHand,type MovingArt} from '../life/moving-art'
import {print} from '../life/head'
import {shell,volume,type PlateView,type View} from '../life/head-depth'
import {type Drawing,type Surface,travel,loft} from '../handoff/geometry'
import {finishHand} from '../handoff/details'
import {sleeve} from '../handoff/sleeve'
import {trails} from '../handoff/print'
import {costume,type Stream} from './tailor'
import {type WorkingPose} from './reach'
import {type Legs} from './step'
import {exposedKey} from './spring'
const cast:D[]=[D.Air,D.Hand,D.Leather,D.Metal,D.Recess,D.Enamel,D.Cotton,D.Panel,
  D.Leather,D.Crest,D.Heel,D.Velour,D.Silk,D.Cotton,D.Nail,D.Shadow,D.Crest,D.Leather,
  D.Lace,D.Coat,D.Metal]
export function workingHands(scene:WorkingPose,depth=0,carryKey=true,sewn=false,shaft:Character='ama'){
  const {grip}=scene
  const src:Drawing=carryKey?travel(exposedKey(depth,shaft),grip.at):{surfaces:[],lines:[]}
  const include=(q:Drawing)=>{src.surfaces.push(...q.surfaces);src.lines.push(...q.lines)}
  const sections:{key:Surface[],left:Surface[],right:Surface[]}={key:src.surfaces.slice(),left:[],right:[]}
  for(const r of [scene.left,scene.right]){
    const hand=travel(finishHand(r.seat.hand),grip.at),arm=sleeve(r,true,sewn)
    // Join the skin at the wrist itself. Leave all bearing rows, the
    // nail surfaces and the cuff untouched. Resample only the forearm.
    const palm=hand.surfaces.find(s=>s.name==='palm')!
    const bare=arm.surfaces.find(s=>s.name==='forearm')!
    const count=palm.rows[0]!.length
    const forearm=bare.rows.slice(0,7).map(row=>range(count,i=>{
      const u=i*row.length/count,k=Math.floor(u)
      return mix(row[k]!,row[(k+1)%row.length]!,u-k)
    }))
    const joint=forearm.pop()!.map((p,i)=>mix(p,palm.rows[0]![i]!,.47))
    palm.rows=[...forearm,joint,...palm.rows.slice(1)]
    arm.surfaces=arm.surfaces.filter(s=>s!==bare)
    sections[r.side]=[...hand.surfaces,...arm.surfaces]
    include(hand)
    include(arm)
  }
  return {...src,sections}
}
export type FigureOptions={motion?:MovingArt,feet?:Legs,stream?:Stream,project?:(v:V)=>V,depth?:number,flutter?:number,density?:number,weight?:number,sun?:V,floor?:number,
  carryKey?:boolean,shaft?:Character,
  /** Constructed prop in the same frame as the solved arms. */
  prop?:Drawing,bounce?:import('../life/bounce').Bounce,
  /** Foreground surfaces, expressed in this character's construction space. */
  occluders?:Surface[],portrait?:ReturnType<typeof character>,
  reflect?:(c:PlateView,view:View,role:ReturnType<typeof character>)=>string}
export function drawWorkingPose(scene:WorkingPose,options:FigureOptions={}){
  const {v}=scene
  const g=tools(v),role=options.portrait??character(v,{},true),q=volume(v,role,true)
  const project=options.project??((v:V)=>v)
  const body=(p:V)=>q.camera(project(p))
  const {pieces,local}=wardrobe(v,q.frame,body,role.seat.height,'both',!!options.portrait,headSkin(role))
  const hands=workingHands(scene,options.depth,options.carryKey,!!options.portrait,options.shaft)
  const cloth=options.feet?costume(v,options.feet,options.flutter,options.stream):undefined
  const dress=(part:Surface,dye:D[])=>{
    const {xyz,faces,parts}=loft(part)
    const piece=shell({xyz,faces},part.name,q.frame,body)
    if(dye.length>1)piece.parts=Uint16Array.from(parts)
    piece.surfaces=dye.map(m=>({name:'work:'+part.name,paint:String(m)}))
    // The fitted upper jacket and the short red forearm are the same
    // piece of fabric. An intersection seam on this join is spurious.
    if(!v.ama&&part.name==='jacket'){
      const side=part===hands.surfaces.find(s=>s.name==='jacket')?'left':'right'
      piece.surfaces=piece.surfaces.map(()=>({name:'sleeve-'+side,paint:''}))
    }
    pieces.push(piece)
  }
  for(const {part,dye} of cloth?.surfaces??[])dress(part,dye)
  const palette=v.ama?cast:cast.map((d,i)=>i===2?D.Trim:i===17?D.Shadow:i===7?D.Panel:i===19?D.Coat:d)
  for(const s of hands.surfaces) dress(s,(s.bands??[s.material]).map(m=>palette[m]!))
  if(options.prop)for(const s of options.prop.surfaces)
    dress(s,(s.bands??[s.material]).map(m=>palette[m]!))
  q.pieces.push(...pieces)
  q.triangles+=pieces.reduce((s,p)=>s+p.solid/3,0)
  const {origin,height}=role.seat
  const drawing={surfaces:[],lines:[...hands.lines,...cloth?.lines??[],...options.prop?.lines??[]].map(l=>({...l,
    points:l.points.map(p=>mul(sub(project(p),origin),1/height))}))}
  const density=options.density??(v.job.quality==='detailed'?(options.feet?428:676):210)
  const weight=options.weight??(options.feet?1.54:1)
  const bottom=options.floor===undefined?undefined:(dot(origin,v.y)-options.floor)/height
  const holdouts=options.occluders?.map(s=>{
    const {xyz,faces}=loft(s)
    return shell({xyz,faces},'occluder',q.frame,body)
  })
  const lamp=options.motion?.light
  const motion=lamp?{...options.motion,light:{...lamp,source:body(lamp.source),distance:lamp.distance/height}}:options.motion
  const result=print(g,{...q,holdouts,bottom,oralGate:!!options.portrait,sun:options.sun??[.69,.841,.94]},role,role.seat,local,{density,weight,motion,
    bounce:options.bounce&&{...options.bounce,source:body(options.bounce.source),distance:options.bounce.distance/height},
    mark:(b,mono)=>(options.motion?movingHand(drawing.lines,{camera:b,view:q.frame},{mono,weight:weight/height})
      :trails(drawing,q.frame,b,weight/height,mono))
      +(options.reflect&&v.job.pass==='color'?options.reflect(b,q.view,role):'')})
  return {...result,art:group('working-figure',result.art,'data-model="life-action-v1"'),seat:role.seat}
}
