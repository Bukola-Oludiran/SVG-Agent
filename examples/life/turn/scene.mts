/** One Turn. Original vector backgrounds and a new pair of drawings
 * for each frame. No substitutions at the two profiles or at the nape. */
import {lifeBust} from '../../../src/construction/life/bust.ts'
import {take,seconds} from './performance.mts'
import {sky,air,defs} from './sky.mts'
import type {Actor} from '../poses.mts'
import type {Aim} from '../../../src/construction/life/model.ts'

export function picture(time:number,art:string){
  const angle=time*Math.PI*2/seconds
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080" stroke-linejoin="round" stroke-linecap="round" role="img"><title>One Turn · A Song for Six</title><desc>Oru in scarlet and Ama in turquoise turn beneath the evening star.</desc>${sky(angle)}${art}${air(angle)}</svg>`
  if(/NaN|Infinity|undefined|<image|<filter|<script/.test(svg))throw Error('Invalid frame')
  return svg
}
export function frame(time:number,quality:Aim['quality']='detailed'){
  const t=time===seconds?0:time
  const draw=(actor:Actor)=>{
    const input=take(actor,t,'color',quality)
    const bust=lifeBust(input)
    const art=actor==='oru'?bust.place(480,478,4.932,.33):bust.place(1440,438,5.11,.33)
    return {art,info:bust.info}
  }
  const oru=draw('oru'),ama=draw('ama')
  const a=t*Math.PI*2/seconds
  const layer=(body:string)=>`<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`
  const levels=()=>({Observatory:layer(sky(a)),Oru:layer(oru.art),Ama:layer(ama.art),Air:layer(defs+air(a))})
  return {svg:picture(t,oru.art+ama.art),levels,info:{oru:oru.info,ama:ama.info}}
}
