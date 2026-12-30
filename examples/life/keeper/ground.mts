/** Use the physical road, before the perspective drawing. The back of
 * the moon gate and the front share one opening. The far bank changes
 * the bearing surface at the cut, without moving the floor or the feet. */
import type {V} from '../../../src/construction/space.ts'
import {placement} from '../../../src/construction/travel/course.ts'
import type {SetParts,Barrier,Deck} from '../../../src/construction/contact/scenery.ts'
import {gate as g,landingDeck as deck} from '../passage/architecture.mts'
import {road,bendRadius,slab} from '../passage/route.mts'
import {tiles,plateAt} from '../passage/paving.mts'
import {stage,level} from './crossing.mts'
import type {Frame} from './timeline.mts'

export const portal=road(g.distance,0,g.height)
const rim:Barrier={name:'moon gate',kind:'arch',frame:portal,
  inner:g.inner/g.scale,outer:g.outer/g.scale,half:g.halfDepth}
function post(side:number):Barrier{
  const k=g.towerScale/g.scale
  const y=-g.towerLevel/g.scale-k*(g.towerTop+g.towerBottom)/2
  const p=portal.world([side*g.towerOffset/g.scale,y,0])
  return {name:'gate tower '+side,kind:'box',frame:placement(p,portal.yaw),
    size:[k*g.towerSpan,k*(g.towerBottom-g.towerTop),2*g.halfDepth]}
}
function paving(w:number){
  const first=tiles.findIndex(q=>q.stone),start=tiles[first]!.start
  const support=tiles.slice(first).map(tile=>{
    const {wake,b}=plateAt(tile,w)
    return wake>.006?{top:b,name:'bridge '+tile.i,depth:.532,wide:tile.wide}:undefined
  })
  const end=start+slab*support.reduce((n,tile,i)=>tile?i+1:n,0)
  return (p:V):Deck|undefined=>{
    const [x,,z]=portal.local(p)
    const s=g.distance+Math.atan2(z,bendRadius-x)*bendRadius
    const lane=bendRadius-Math.hypot(bendRadius-x,z)
    const tile=support[Math.floor((s-start)/slab)]
    if(!tile)return
    return {...tile,edge:Math.min(tile.wide-Math.abs(lane),s-start,end-s)}
  }
}
function platform(p:V):Deck{
  const [x,,z]=stage.local(p)
  const disc=deck.radius-Math.hypot(x,z)
  const path=Math.min(deck.halfWidth-Math.abs(x),z-deck.from,deck.to-z)
  return {name:disc>=0?'turntable':'approach',edge:Math.max(disc,path),
    top:level,depth:disc>=0?deck.depth:deck.approachDepth}
}
export function setAt(f:Frame):SetParts{
  return {walls:[rim,post(-1),post(1)],ceiling:level+.17,floor:f.id==='door'?paving(f.w):platform}
}
