/** Two independently drawn panels on the same exposure clock. No
 * actor tracking or crop changes between the takes. Compare the raw
 * pixels before painting the letters or encoding either panel. */
import {once} from 'node:events'
import {pathToFileURL} from 'node:url'
import {digest} from '../../../src/film/storage/model.ts'
import {doc,round,shove,stroke,star,glint,ice,rim,rect,rotate,repeat} from '../station/style.mts'
import {raster} from '../return/drawing.mts'
import {drawing} from './drawing.mts'
import {study,contact} from './shots.mts'
import type {Load} from './motion.mts'

const count=study.last-study.first+1
const width=1920,height=1080,crop=width/4,half=width/2
type Angle='aisle'|'wing'
type Side=ReturnType<typeof pane>
const ink='#151333',gold='#ffcb70'
function badge(b:boolean){
  const letter=b?'M-9 13V-13H1C11 -13 13 -3 3 -.5C15 .5 12 13 1 13H-9M-8 0H3':
    'M-11 13L-1 -13H1L11 13M-7 5H7'
  return shove(b?width-69:69,69,
    round(0,0,31,ink,gold,1.81,.939)+rim(26,gold,1,.484)+
    repeat(4,i=>rotate(i*90,star(0,-31,5.68,glint)))+stroke(letter,glint,4.2))
}
function trim(a:Angle){
  const trim=rect(957,0,6,height,ink)+rect(959,0,2,height,gold,undefined,0,0,.711)
  const glass=shove(960,69,round(0,0,21,ink,gold,1.62)+
    (a==='aisle'?star(0,0,14.4,ice):star(-6,1,9.7,ice)+star(6,-1,9.7,ice)))
  const image=raster(doc(trim+glass+badge(false)+badge(true)),width)
  const pixels=image.pixels
  const paint:number[]=[]
  for(let i=0;i<pixels.length;i+=4)if(pixels[i+3])paint.push(i)
  return (out:Buffer)=>{
    for(const i of paint){
      // The renderer returns premultiplied ink on transparent paper.
      const t=1-pixels[i+3]!/255
      for(let j=i;j<i+3;j++)out[j]=Math.min(255,Math.round(pixels[j]!+t*out[j]!))
    }
  }
}
const masks={aisle:trim('aisle'),wing:trim('wing')}
function pane(row:number,performance:Angle,load:Load){
  const scene=drawing(row,{load,performance})
  const svg=scene.image(),pic=raster(svg,width)
  const data=pic.pixels,col=Buffer.allocUnsafe(half*height*4)
  for(let j=0;j<height;j++){
    const a=(j*width+crop)*4
    col.set(data.subarray(a,a+half*4),j*half*4)
  }
  return {col,hash:{world:scene.world,svg:digest(svg),rgba:digest(col)}}
}
function pair(a:Side,b:Side,angle:Angle,t:number){
  const data=Buffer.allocUnsafe(width*height*4)
  let changed=0
  for(let y=0;y<height;y++){
    const start=y*half*4
    for(let i=0;i<half;i++){
      const p=start+i*4
      if(Math.abs(a.col[p]!-b.col[p]!)+Math.abs(a.col[p+1]!-b.col[p+1]!)+Math.abs(a.col[p+2]!-b.col[p+2]!)>24)changed++
    }
    data.set(a.col.subarray(start,start+half*4),2*start)
    data.set(b.col.subarray(start,start+half*4),2*start+half*4)
  }
  if(t<contact&&(changed||a.hash.rgba!==b.hash.rgba||a.hash.svg!==b.hash.svg))
    throw Error('The two takes gave the load away before frame '+t)
  masks[angle](data)
  return {data,changed}
}
export function comparison(id:number,swapped=false){
  if(!Number.isInteger(id)||id<=0||id>2*count)throw Error('Use witness frames 1..'+(2*count))
  const angle=id<=count?'aisle':'wing'
  const row=(id-1)%count+1,tick=study.first-1+row
  const a=pane(row,angle,swapped?'heavy':'light')
  global.gc?.()
  const b=pane(row,angle,swapped?'light':'heavy')
  const {data,changed}=pair(a,b,angle,tick)
  return {data,record:{id,tick,row,angle,changed,a:a.hash,b:b.hash,rgba:digest(data)}}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [first='1',last=String(count*2),order='ab']=process.argv.slice(2)
  if(!['ab','ba'].includes(order)||!(Number.isInteger(+last)&&+last>=+first))throw Error('Check rows and panel order')
  for(let id=+first;id<=+last;id++){
    const {data,record}=comparison(id,order==='ba')
    if(!process.stdout.write(data))await once(process.stdout,'drain')
    console.error(JSON.stringify(record))
    global.gc?.()
  }
}
