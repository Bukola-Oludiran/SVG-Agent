/** Shared layout for the study plates and silent film. */
import {Resvg} from '@resvg/resvg-js'
import {existsSync} from 'node:fs'
import type {P} from '../../../src/construction/space.ts'

export const color={dark:'#251f31',slate:'#525563',rust:'#b13f25',teal:'#126e72',rule:'#d8d0c1',paper:'#fffcf7'}
export const rect=(x:number,y:number,w:number,h:number,fill:string)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`
export const text=(s:string,x:number,y:number,size:number,fill=color.dark,font=0,align='start')=>
 `<text x="${x}" y="${y}" fill="${fill}" font-family="${['Georgia','Menlo','Arial'][font]}" font-size="${size}" text-anchor="${align}" ${font===0?'letter-spacing="-1.5"':font===1?'letter-spacing="1.55" font-weight="bold"':''}>${s}</text>`
export const label=(s:string,x:number,y:number,size=20,fill=color.teal,align='start')=>text(s,x,y,size,fill,1,align)
export const body=(s:string,x:number,y:number,size=26,fill=color.slate,align='start')=>text(s,x,y,size,fill,2,align)
export const sheet=(a:string,w:number,h:number,title:string)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" stroke-linecap="round" stroke-linejoin="round"><title>${title}</title>${rect(0,0,w,h,color.paper)}${a}</svg>`
export function panel(art:string,id:string,x:number,y:number,w:number,h:number,base:P,span:number,up:number){
 const m=w/span
 const ids=new Set([...art.matchAll(/\bid="([^"]+)"/g)].map(a=>a[1]))
 const p=art.replace(/\bid="([^"]+)"/g,(_m,k)=>`id="${id}-${k}"`).replace(/url\(#([^)]+)\)/g,(a,k)=>ids.has(k)?`url(#${id}-${k})`:a)
 return `<defs><clipPath id="${id}">${rect(x,y,w,h,'black')}</clipPath></defs><g clip-path="url(#${id})"><g transform="translate(${x+w/2} ${y}) scale(${m}) translate(${-base[0]} ${up-base[1]})">${p}</g></g>`
}
const fonts=['/System/Library/Fonts/Supplemental/Georgia.ttf','/System/Library/Fonts/Supplemental/Arial.ttf','/System/Library/Fonts/Menlo.ttc'].filter(k=>existsSync(k))
export function raster(art:string,width:number){
 return new Resvg(art,{font:{loadSystemFonts:fonts.length<3,fontFiles:fonts,defaultFontFamily:'Arial'},fitTo:{mode:'width',value:width}}).render().asPng()
}
export function key(x:number,y:number,size=23){
 const t=(s:string,a:number)=>body(s,x+a,y+7,size)
 return `<circle cx="${x}" cy="${y}" r="10.3" fill="#c44528"/><circle cx="${x}" cy="${y}" r="3.2" fill="white"/>`+t('Skull pivot',21)+
 `<circle cx="${x+199}" cy="${y}" r="8" stroke="#173550" stroke-width="4.4" fill="#fffaf0"/>`+t('Jaw hinge',220)+
 `<path d="M${x+386} ${y-12}l12 12 -12 12 -12 -12Z" fill="#087576"/>`+t('Behind the ear',407)
}
