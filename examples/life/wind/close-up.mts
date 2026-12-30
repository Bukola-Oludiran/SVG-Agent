/** Three turns in a single take. The camera travels around the socket.
 * Each sample is a fresh projection of Ama and the mechanical parts. */
import {createHash} from 'node:crypto'
import {once} from 'node:events'
import {Resvg} from '@resvg/resvg-js'
import {dot,type V} from '../../../src/construction/space.ts'
import {act,beat,socket} from './score.mts'
import {framing,figure,type Frame} from './scene.mts'
import {doc,group,pt,n} from './ink.mts'
import {hourbird,featherDefs} from './bird.mts'
import {windowArt,duskDefs} from './dusk.mts'
import {hallDefs} from './floor.mts'
import {cabinetDefs,cabinet,pendulum,ledge} from './case.mts'
import {dialArt,dialDefs} from './dial.mts'
import {air,airDefs} from './air.mts'
import {garden,gardenDefs} from './garden.mts'
import {metals} from './metal.mts'
import {arbor} from './arbor.mts'

function track(t:number):Frame {
 const k=beat(t)
 const azimuth=k([194,11.8],[219,8],[250,-2.5],[298,-18.5],[321,-14.2],[352,1.8],[376,10.5],[403.5,17.9])
 const elevation=k([194,6.32],[240,9],[288,14.3],[334,10.1],[403.5,5])
 const beam=framing(t,{lens:'socket',azimuth,elevation})
 const width=k([194,2.758],[225,2.646],[253,2.346],[294,2.024],[316,2.056],[344,2.34],[375,2.638],[403.5,2.691])
 const anchor=k([194,.674],[220,.661],[251,.646],[296,.629],[337,.639],[373,.651],[403.5,.636])
 const line=k([194,.401],[226,.419],[292,.441],[332,.417],[364,.386],[403.5,.379])
 const [u,v]=beam.view.pt(socket.face)
 const scale=19.2/width,px=anchor*1920-u*scale,py=line*1080-v*scale
 return {...beam,px,py,scale,width,transform:'translate('+pt(px,py)+') scale('+n(scale)+')'}
}
const defs='<defs>'+metals()+dialDefs()+cabinetDefs()+duskDefs()+hallDefs()+featherDefs()+gardenDefs()+airDefs()+'</defs>'
async function expose(t:number,w:number,only:boolean) {
 if(t<194||t>403.5||!Number.isFinite(t))throw Error('Choose a time from 194 to 403.5')
 const frame=track(t)
 const {azimuth,elevation,view,transform,scale,px,py}=frame
 const scene=act(t,{azimuth,elevation,quality:'detailed',pass:'color'})
 const {drive,grip}=scene
 const at=(p:V)=>[(px+100*scale*dot(view.x,p))/1920,(py-100*scale*dot(view.y,p))/1080]
 const metrics={t,w,azimuth,elevation,width:frame.width,key:at(grip.center),slot:at(socket.face),left:at(scene.left.chain.b),right:at(scene.right.chain.b),
  bow:at(grip.at([-.309,.039,.078])),tip:at(grip.at([.658,.16,0])),
  pads:grip.right.contacts.map(c=>at(grip.at(c.point))),angle:drive.angle,drum:drive.drum,teeth:drive.teeth,depth:drive.depth}
 if(only){console.log(JSON.stringify(metrics));return}
 const art=figure(scene,frame,{density:1370})
 const mechanism=cabinet(view)+pendulum(view,drive)+hourbird(view,t)+dialArt(view,drive)+ledge(view,scene)+arbor(view,drive)
 const svg=doc(defs+windowArt(frame)+group('mechanism',mechanism,transform)+group('ama',art.art,transform)+garden(frame)+air(scene,frame))
 const ids=[...svg.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
 if(new Set(ids).size!==ids.length||[...svg.matchAll(/url\(#([^)]+)\)/g)].some(m=>!ids.includes(m[1]))||/\b(NaN|Infinity|undefined)\b/.test(svg))throw Error('Invalid SVG at '+t)
 const im=new Resvg(svg,{font:{loadSystemFonts:false},fitTo:{mode:'width',value:w}}).render()
 if(im.width!==w||im.height*16!==w*9)throw Error('Unexpected frame size')
 if(!process.stdout.write(im.pixels))await once(process.stdout,'drain')
 console.error(JSON.stringify({...metrics,quality:'detailed',pass:'color',triangles:art.triangles,digest:createHash('sha256').update(svg).digest('hex')}))
}
const [width,...times]=process.argv.slice(2)
if(!width||!times.length)throw Error('Supply width and frame times or a range such as 194..203.5')
for(const arg of times){
 const [start,stop]=arg.split('..').map(Number)
 if(!start)throw Error('Invalid time')
 for(let t=start;t<=(stop??start);t+=.5){
    await expose(t,Number(width),width==='measure')
    if(width!=='measure')global.gc?.()
 }
}
