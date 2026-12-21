import {model} from './maps.mts'
import {rect,fmt,paper} from './atlas.mts'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {type V,type P} from '../../../src/construction/space'
let serial=0
/** Place the actual ink in a window. The same orthographic camera
 * projects the study marks. Only a uniform page scale is applied. */
export function inkView(dir:string,id:string,x:number,y:number,w:number,h:number,center:V,density:number,bg=paper){
 const src=readFileSync(join(dir,id+'.svg'),'utf8')
 const data=model(JSON.parse(readFileSync(join(dir,id+'.json'),'utf8')))
 const tag='ink'+serial+++'-'
 const k=density/data.density
 const [u,v]=data.project(center)
 const left=u-w/(2*k),top=v-h/(2*k)
 const pt=(q:V):P=>{const [a,b]=data.project(q);return [x+(a-left)*k,y+(b-top)*k]}
 const body=src.slice(src.indexOf('<g '),src.lastIndexOf('</svg>'))
    .replaceAll(' id="',' id="'+tag).replaceAll('url(#','url(#'+tag)
    .replaceAll('#ffffff',bg).replaceAll('#fffdf7',bg)
 const svg=rect(x,y,w,h,bg)+`<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${[left,top,w/k,h/k].map(fmt).join(' ')}" overflow="hidden">${body}</svg>`
 return {...data,svg,pt}
}
export type InkView=ReturnType<typeof inkView>
