/** Stream the native composite and record regenerable OpenToonz layers.
 * Row numbers are local to a take. Time on the deck is shared by every
 * view. Neither lens nor palette participates in the world digest. */
import {cel} from '../passage/cel.mts'
import {raster,validate} from '../return/drawing.mts'
import {actor,empty} from '../station/drawing.mts'
import {digest} from '../../../src/film/storage/model.ts'
import {type Take,act,takeSchema,clock,limit} from './score.mts'
import {contact,escape,shot} from './shots.mts'
import {free} from './motion.mts'
import {type Level,levels,compose} from './stage.mts'
import {expanse} from './sky.mts'

export function drawing(t:number,input:Take){
  const take=takeSchema.parse(input),{load,pass,performance}=take
  if(!(Number.isInteger(t)&&t>0&&t<=limit(take)))throw Error('Frame outside this performance')
  const tick=clock(t,take),film=performance==='film'
  const f=tick>=91&&tick<=1230?act(tick,load):undefined
  const scene=f&&tick>=187?compose(f,take):expanse(tick,f)
  const whole=scene.image(),view='lamp' as const
  validate(whole)
  const part=film?shot(tick)[1]:performance
  const state=f?(tick<free?'suspended':tick<contact?'fall':tick<contact+5?'closing':
    tick<escape?'loaded':'empty'):'flight'
  const world=digest(JSON.stringify(f?{tick,lamp:f.lamp,oru:actor(f.oru),ama:film?actor(f.ama):undefined}:
    {tick,part,cam:scene.cam}))
  const ink=(k:Level)=>scene.image([k])
  const paint=(k:Level,pixel:number,svg?:string)=>scene.layers[k]?cel(raster(svg??ink(k),pixel)):empty(pixel)
  function render(width:number,pixel:number,write:(k:Level,bytes:Buffer)=>void){
    const layers={} as Record<Level,{svg:string,png?:string}>
    for(const k of levels){
      const svg=ink(k)
      const png=pixel?paint(k,pixel,svg):undefined
      if(png)write(k,png)
      layers[k]={svg:digest(svg),png:png&&digest(png)}
    }
    const raw=raster(whole,width).pixels
    if(raw.length!==width*(width*9/16)*4)throw Error('Unexpected image size')
    for(let i=3;i<raw.length;i+=4)if(raw[i]!==255)throw Error('Open field in exposure '+t)
    const record={t,tick,take,view,width,pixel,quality:'detailed',pass,state,part,world,cast:scene.cast,
      svg:digest(whole),rgba:digest(raw),layers}
    return {record,raw}
  }
  return {render,image:scene.image,world,state,tick,cast:scene.cast,part,png:(k:Level,pixel:number)=>paint(k,pixel)}
}
