/** Shared by the movie pipe and random-access storage. No I/O or global clock. */
import {createHash} from 'node:crypto'
import {Resvg} from '@resvg/resvg-js'
import {cel} from '../passage/cel.mts'
import {act,type Frame,type Take} from './score.mts'
import {compose,levels,type Level} from './scene.mts'
import type {CameraName} from './camera.mts'
import {iris} from './set.mts'

const hash=(data:Uint8Array|string)=>createHash('sha256').update(data).digest('hex')
export function validate(svg:string){
  const ids=[...svg.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
  const refs=[...svg.matchAll(/url\(#([^)]+)\)/g)].map(m=>m[1])
  if(new Set(ids).size!==ids.length||refs.some(id=>!ids.includes(id))||/\b(NaN|Infinity|undefined)\b/.test(svg)
    ||/<(?:image|foreignObject|script)\b/.test(svg))throw Error('Check the vector drawing and internal references')
}
export function signature(f:Frame){
  return hash(JSON.stringify({load:f.load,key:f.key,gate:iris(f.t),
    roles:[f.lead,f.other].map(({who,place,actor,head,face,marks,dress})=>({
      who,root:place.p,yaw:place.yaw,pose:actor.job.pose.points,
      arms:[actor.left.chain,actor.right.chain],wrists:[actor.left.seat.wrist,actor.right.seat.wrist],
      head,face,feet:[marks.left,marks.right],dress
    }))}))
}
export const raster=(svg:string,size:number)=>new Resvg(svg,{fitTo:{mode:'width',value:size},font:{loadSystemFonts:false}}).render()

export function drawing(t:number,take:Take,view:CameraName) {
  const f=act(t,take), world=signature(f)
  const scene=compose(f,view), whole=scene.image()
  validate(whole)
  function render(width:number,pixel:number,write:(layer:Level,png:Buffer)=>void) {
    const layers={} as Record<Level,{svg:string,png?:string}>
    for(const k of levels){
      const svg=scene.image([k])
      const png=pixel?cel(raster(svg,pixel)):undefined
      if(png)write(k,png)
      layers[k]={svg:hash(svg),png:png&&hash(png)}
    }
    const raw=raster(whole,width).pixels
    if(raw.length!==width*(width*9/16)*4)throw Error('Projected size at '+t)
    for(let i=3;i<raw.length;i+=4)if(raw[i]!==255)throw Error('Open field on film at '+t)
    const record={t,take,view,width,pixel,quality:'detailed',pass:'color',state:f.load.state,share:f.load.share,
      world,cast:scene.cast,svg:hash(whole),rgba:hash(raw),layers}
    return {record,raw}
  }
  return {render, image:scene.image, png:(k:Level,pixel:number)=>cel(raster(scene.image([k]),pixel))}
}

