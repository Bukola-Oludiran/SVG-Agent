import {sceneAt,key,type Scene,frames} from './score.mts'
import {camera} from '../../../src/construction/life/model.ts'
import {exchange,figures} from '../../../src/construction/handoff/draw.ts'
import {group} from '../../../src/construction/life/ink.ts'
import type {Aim} from '../../../src/construction/life/model.ts'
import {air,windowLight,defs,glint} from './tower.mts'

export type Shot='film'|'wide'|'hands'
export type Print={shot?:Shot,quality?:Aim['quality'],pass?:Aim['pass'],azimuth?:number,elevation?:number,plain?:boolean}
export const cuts=[[67,111],[161,193]] as const
export function lens(t:number,shot:Shot){
  return shot==='film'?cuts.some(([a,b])=>t>=a&&t<b+1)?'hands':'wide':shot
}
export const frameSVG=(s:string)=>`<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080" stroke-linejoin="round" stroke-linecap="round">${s}</svg>`
export function framing(scene:Scene,opts:Print={}){
  const {t}=scene
  const {shot='film'}=opts
  const use=lens(t,shot),near=use==='hands',job=scene.oru.v.job
  const k=(...a:[number,number][])=>key(t,a)
  const azimuth=opts.azimuth??k([1,-4],[65,-4],[111,3],[160,1],[195,8],[240,8])
  const elevation=opts.elevation??k([1,13],[67,16],[111,24],[161,27],[196,29],[240,26])
  const view=near?camera(azimuth,elevation):camera(job.azimuth,job.elevation)
  const [a,b]=view.pt(scene.cue.center)
  // Pan in world space. Leave some of the travel visible in the close
  // shot, including the downward give as each hand takes the key.
  const scale=1920/(near?k([1,273],[33,277],[66,242],[110,225],[148,222],[166,226],[196,251],[240,254]):
    k([1,536],[16,534],[42,519],[59,509],[111,499],[150,491],[181,496],[240,523]))
  const follow=k([1,0],[30,0],[58,.39],[78,.87],[112,1],[191,.82],[212,.082],[236,0])
  const x=near?a-48*follow*(scene.cue.center[0]-.08)-k([1,-5],[85,1],[132,5],[156,6],[177,11],[192,18],[209,3],[240,6]):k([1,-3],[81,0],[150,-2],[212,6],[240,4])
  const y=near?b+89*follow*(scene.cue.center[1]-2.068)-k([1,3],[17,4],[62,-9],[88,-2],[105,0],[153,1],[173,2],[186,10],[199,3],[219,-4],[240,-3]):k([1,-248],[17,-248],[46,-259],[68,-262],[102,-262],[151,-264],[178,-266],[207,-265],[224,-263])
  const px=960-scale*x,py=540-scale*y
  return {px,py,scale,use,near,job,azimuth,elevation,view}
}
export function expose(scene:Scene,opts:Print={}){
  const {t}=scene
  const {plain=false}=opts
  const {px,py,scale,use,near,job,azimuth,elevation}=framing(scene,opts)
  const poses=near?null:figures(scene)
  const lift=exchange(scene,near?{azimuth,elevation,weight:.952,scale:job.quality==='detailed'?1040:413}:{weight:1.2})
  const move=(art:string)=>art?`<g transform="translate(${px.toFixed(3)} ${py.toFixed(3)}) scale(${scale.toFixed(6)})">${art}</g>`:''
  const [gx,gy]=lift.view.pt(scene.model.at([-.334,.061,.08]))
  const colour=job.pass==='color'&&!plain
  const bg=colour?group('clocktower',windowLight(t,near)):'<rect width="1920" height="1080" fill="#fff8ea"/>'
  const veil=colour?group('air',air(t,near)+glint(t,gx*scale+px,gy*scale+py,near)):''
  const oru=move(poses?.oru.art??''),ama=move(poses?.ama.art??''),grip=move(lift.art)
  const svg=frameSVG((colour?defs:'')+bg+oru+ama+grip+veil)
  if(/NaN|Infinity|undefined/.test(svg))throw Error('Invalid SVG coordinate on frame '+t+' '+use)
  const levels=()=>({Tower:frameSVG(defs+bg),Oru:frameSVG(oru),Ama:frameSVG(ama),Grip:frameSVG(grip),Light:frameSVG(defs+veil)})
  return {svg,levels,scene,use,hits:lift.hits,triangles:lift.triangles+(poses?poses.oru.triangles+poses.ama.triangles:0),
    projection:{px,py,scale,point:lift.view.pt}}
}
export function frame(t:number,opts:Print={}){
  if(!Number.isFinite(t)||t<1||t>frames)throw Error('Choose frame 1 through '+frames+'.')
  return expose(sceneAt(t,opts.quality,opts.pass),opts)
}
