/** A detailed plate may be printed whole or one level at a time. */
import {digest} from '../../../src/film/storage/model.ts'
import {cel} from '../passage/cel.mts'
import {validate,raster} from '../return/drawing.mts'
import {empty} from '../station/drawing.mts'
import {levels,type Level,type frame} from './stage.mts'

type Target=(name:Level,png:Buffer)=>void
type LayerProof=Record<Level,{svg:string,png?:string}>

export function press<T extends object>(scene:ReturnType<typeof frame>,page:T,view:'signal'|'shadow'|'glass'){
  const whole=scene.image()
  validate(whole)
  const paint=(k:Level,pixel:number,svg?:string)=>scene.layers[k]
    ?cel(raster(svg??scene.image([k]),pixel)):empty(pixel)
  function render(width:number,pixel:number,write:Target){
    const layers={} as LayerProof
    for(const name of levels){
      const svg=scene.image([name])
      const png=pixel?paint(name,pixel,svg):undefined
      if(png)write(name,png)
      layers[name]={svg:digest(svg),png:png&&digest(png)}
    }
    const raw=composite(whole,width)
    const record={...page,view,width,pixel,quality:'detailed',pass:'color',
      cast:scene.cast,svg:digest(whole),rgba:digest(raw),layers}
    return {record,raw}
  }
  return {png:(name:Level,pixel:number)=>paint(name,pixel),render}
}

function composite(svg:string,width:number){
  const pixels=raster(svg,width).pixels
  if(pixels.length!==width*width*9/4)throw Error('Unexpected exposure size')
  for(let i=3;i<pixels.length;i+=4){
    if(pixels[i]!==255)throw Error('Open field in exposure')
  }
  return pixels
}
