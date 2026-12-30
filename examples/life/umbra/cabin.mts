import {type V,sub,dot} from '../../../src/construction/space.ts'
import {cover} from '../../../src/construction/life/cover.ts'
import type {MovingArt} from '../../../src/construction/life/moving-art.ts'
import {clearPane} from '../../../src/construction/life/head-trace.ts'
import type {PlateView} from '../../../src/construction/life/head-depth.ts'
import {printPlayer} from '../station/print.mts'
import {blank,frame} from '../lantern/stage.mts'
import {rect,group,shove,path,round,star,oval,glint,mask} from '../station/style.mts'
import {fillSky,pigments,brassWindow,dust} from './blue-hour.mts'
import {swing,type Swing} from './swing.mts'
import {signalLamp,housing} from './pendant.mts'
import type {Finish} from './score.mts'

type Options={pass:Finish,density?:number,inspect?:MovingArt['inspect']}
const owns=(name:string)=>name.startsWith('work:'+housing)

export function inspectSwing(t:number,density=384){
  const pose=swing(t)
  if(pose.steady)throw Error('Choose a frame in the swing')
  let result:ReturnType<typeof lampCover>|undefined
  const inspect=(c:PlateView,q:Parameters<typeof cover>[1])=>{result=lampCover(c,q)}
  captain(pose,{pass:'lines',density,inspect})
  return result!
}

export function lampCover(c:PlateView,q:Parameters<typeof cover>[1]){
  const {front,back,visible}=cover(c,q,owns)
  const sum=(counts:Record<string,number>)=>Object.values(counts).reduce((a,b)=>a+b,0)
  const face=Object.entries(front).filter(([name])=>name.startsWith('sena-'))
  const behindVisor=back['visor-surface']??0
  return {coveredFace:sum(Object.fromEntries(face)),behindVisor,lantern:sum(visible),
    opal:visible['work:pendant/opal']??0,over:sum(front),under:sum(back)}
}

export function cabin(pose:Swing,pass:Finish='color',inspect?:Options['inspect']){
  const {camera}=pose
  const layers=blank()
  const pan=(camera.azimuth-(pose.steady?-14:25))*13
  if(pass==='color'){
    fillSky(layers,pose.t,pan*3.314)
    layers.Deck=brassWindow(pose.t,pan)
    layers.Wind=dust(pose.t,pan)
    layers.Light=rect(0,0,1920,1080,'@corner')
  }else layers.Sky=rect(0,0,1920,1080,'#fffcf7')
  const {arco,glass}=captain(pose,{pass,inspect})
  const {who,density,triangles}=arco
  layers.Front=arco.art
  layers.Crystal=glass
  return frame(layers,camera,[{who,density,triangles}],pigments())
}

function captain(pose:Swing,options:Options){
  const {sena:p,camera,lamp,t,steady}=pose
  const {pass,density=758}=options
  const pivot=p.eye,sun:V=[-.618,.821,.603]
  const prop=steady?undefined:signalLamp(lamp)
  const light=steady?undefined:{source:lamp.center,distance:2.373,colour:'#ffac5a',amount:.643,housing}
  let glass=''
  const inspect:MovingArt['inspect']=(c,q)=>{
    options.inspect?.(c,q)
    if(light&&pass==='color')glass=lightGlass(c,pose)
  }
  const motion={light,inspect}
  const arco=printPlayer(p,camera,{pass,density,pivot,weight:1.267,sun,motion,time:t,prop})
  return {arco,glass:group('lantern',glass,arco.plate.transform)}
}

function lightGlass(c:PlateView,{camera,sena,lamp}:Swing){
  const {height,origin}=sena.portrait.seat
  const plate=camera.plate(sena.place,sena.place.local(sena.eye))
  const local=sub(lamp.center,origin)
  const x=dot(local,plate.view.x)/height,y=dot(local,plate.view.y)/height
  const match=c.fields.map(f=>f.name==='work:pendant/opal')
  const aperture=glassMask(c,{x,y},match)
  const d=aperture(.26)
  if(!d)return ''
  const ix=100*x,iy=-100*y
  const shine=path(d,'@lightEye')
  const halo=round(ix,iy,47,'@flare',undefined,0,.482)+round(ix,iy,26,'@blaze',undefined,0,.409)
  const starburst=star(ix,iy,11,glint)+oval(ix,iy,62,.154,glint,.555)
  const z=dot(local,plate.view.eye)/height
  const open=aperture(.66,z+.15)
  const sighted=mask('glow-field',open,halo)+mask('bulb',d,starburst)
  return shove(...plate.view.pt(origin),shine+sighted,0,height)
}

/** For the glow, include surfaces beyond the front of the housing.
 * The core stays within the glass itself. */
function glassMask(c:PlateView,center:{x:number,y:number},match:boolean[]){
  type Pixel=Parameters<Parameters<typeof clearPane>[4]>
  return (radius:number,limit=-Infinity)=>{
    const visible=(...pixel:Pixel)=>{
      const [,,depth,surface]=pixel
      return !!match[surface]||depth<limit
    }
    return clearPane(c,center.x,center.y,radius,visible)
  }
}
