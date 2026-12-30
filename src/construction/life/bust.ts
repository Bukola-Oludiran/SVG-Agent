/** A head and shoulder camera for Life drawings. The skull pivot, neck,
 * costume and view all come from the original recipe. For shots, use
 * place() to keep the same film gate across a sequence of exposures. */
import {stage,type LifeInput} from './model'
import {tools,group} from './ink'
import {renderBust} from './head'
import {drawStage} from './drawing'
import {character} from './cast'

export function lifeBust(input:LifeInput){
  const v=stage(input),{actor,width:w,height:h,pass,quality,azimuth,elevation}=v.job
  const fitted=v.job.shoulders==='fitted'
  // The classic garment pattern has no fitted shoulder shell. Keep its
  // original drawing in the same camera, including its arm overlaps.
  const bust=fitted?renderBust(tools(v)):undefined
  const seat=(bust??character(v,{},true)).seat
  const art=bust?.art??drawStage(v)
  const [x,y]=seat.center
  function place(cx:number,cy:number,scale:number,follow=1){
    // A follow of one locks the origin to the centre of the gate.
    const transform=`transform="translate(${cx} ${cy}) scale(${scale}) translate(${-x*follow} ${-y})"`
    return group(actor+'-bust',art,transform)
  }
  const scale=Math.min(w/167,h/(v.ama?198:219))/seat.height
  const artboard=place(w*.5,h*(v.ama?.405:.442),scale)
  const title=`${actor[0]!.toUpperCase()+actor.slice(1)} · ${pass} · ${quality} · ${azimuth}° / ${elevation}°`
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" stroke-linejoin="round" stroke-linecap="round" role="img"><title>${title}</title>${artboard}</svg>`
  const {origin,height,mount,center,rotation}=seat
  const info={actor,pass,quality,model:'life-head-v1',origin,height,mount,center,rotation,
    neck:v.job.neck,shoulders:v.job.shoulders,triangles:bust?.triangles,resolution:bust?.resolution}
  return {art,seat,place,svg,info}
}
export function lifeBustSvg(input:LifeInput){return lifeBust(input).svg}
