import {type P,type V,dot} from '../../../src/construction/space.ts'
import {camera} from '../../../src/construction/life/model.ts'
import {turning,wall,type Turning} from '../../../src/construction/clockwork/round.ts'
import {group,doc,path,navy,round,defs,rim,mask,loop,repeat,ice,rotate,stroke} from '../station/style.mts'
import {checkWall} from './mask-check.mts'
import {opaque,withoutLight} from './proof-ink.mts'
import {opal} from './opal.mts'
import {lockParts} from './porthole.mts'
import {drive,rear} from './pinion.mts'
import {clockSize as shell,clockPosition} from './shot-depth.mts'
import {range,tau} from '../../../src/construction/space.ts'

type Study={azimuth:number,elevation:number,pass:'color'|'silhouette'|'flat'}


export function lockView(q:Study){
  const cam=camera(q.azimuth,q.elevation)
  // Keep a margin around the outer pinions even as they pass overhead.
  const scale=.5
  const project=([x,y,z]:V):P=>[960+scale*dot(cam.x,[x,-y,z]),540-scale*dot(cam.y,[x,-y,z])]
  return turning(project)
}

export function lockStudy(q:Study){
  const art=lockArt(lockView(q),780,'')
  if(q.pass==='silhouette')return doc(opaque(art))
  if(q.pass==='flat')return doc(withoutLight(art))
  return doc(defs(true)+'<defs>'+opal()+'</defs>'+art)
}

export function lockArt(view:Turning,t:number,shadow:string){
  const {ribs,face}=lockParts(t)
  const edge=drive(view,t,ribs)
  if(view.edge)return edge
  if(!view.front)return edge+rear(view,t)
  const bezel=group('lock-face',face,view.matrix(shell.hi))
  const surround=path(wall(view,{r:375,lo:0,hi:shell.hi},true),'@iron',navy,2*view.scale)
  const dial=group('glass-surface',glass()+shadow,view.matrix(0))
  const throat=group('inner-wall',surround)
  return edge+bezel+mask('insetBrass',bore(view),dial+throat)
}

function glass(){
  const ticks=repeat(60,i=>rotate(i*6,stroke('M0 -355V-364',ice,i%5?1.6:3.3,.72)))
  return round(0,0,375,'@verre12')+rim(365,'@brass',5)+rim(347,ice,2,.68)+ticks
}

export function bore(v:Turning){
  return loop(range(192,i=>v.circle(375,tau*i/192,shell.hi)))
}

export function mechanicalLock(point:(p:V)=>P,t:number,shadow:string){
  const view=turning(v=>point(clockPosition(v)))
  const art=lockArt(view,t,shadow)
  const at={shot:t<=780?'listen':'knock',part:'lock',frame:t}
  const checked=checkWall(view,art,at)?['casing']:[]
  return {art,checked}
}

/** The rear window is deeper than the stop. Its far edge must slide
 * behind the near rim as the camera changes sides. */
export function openCase(v:Turning,t:number,sky:string){
  const {ribs,face}=lockParts(t)
  const bezel=group('lock-face',face,v.matrix(shell.hi))
  const walls=group('inner-wall',lining(v))
  const room=group('dawn',sky,v.matrix(shell.lo))
  const interior=mask('openThroat',bore(v),room+walls)
  return drive(v,t,ribs)+bezel+interior
}

function lining(v:Turning){
  const band=(lo:number,hi:number,c:string)=>path(wall(v,{lo,hi,r:375},true),c,navy,1.22*v.scale)
  return band(shell.lo,shell.hi,'@fuselage')+band(-165,-150,'@brass')
    +band(-129,-122,ice)+band(-81,-71,'@iron')+band(-46,-42,'@fresh')
    +band(-14,1,'@brass')+band(6,11,'@lacquer')
}
