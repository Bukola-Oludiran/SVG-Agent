/** Random access at any frame. The clean composite goes straight to
 * the encoder. A working cel has its own digest before it is released. */
import {createHash} from 'node:crypto'
import {cel} from '../passage/cel.mts'
import {raster,validate} from '../return/drawing.mts'
import {type Frame,type Take,range,act,takeSchema} from './score.mts'
import {compose,draw,epilogue,type Level,levels} from './scene.mts'
import {type Player} from './company.mts'
import {shot} from './camera.mts'
import {revolution,length} from './turn.mts'
import {gateTime,panel,travel} from './check.mts'
import {stationEnd} from './leap.mts'

const hash=(data:Uint8Array|string)=>createHash('sha256').update(data).digest('hex')
const blank=new Map<number,Buffer>()
export function empty(pixel:number){
  let bytes=blank.get(pixel)
  if(!bytes){
    bytes=cel({width:pixel,height:pixel*9/16,pixels:new Uint8Array(pixel*pixel*9/4)})
    if(blank.size>1)blank.clear()
    blank.set(pixel,bytes)
  }
  return bytes
}
export function actor({who,place,actor:a,head,face,marks,dress}:Player){
  return {who,root:place.p,yaw:place.yaw,pose:a.job.pose.points,
    arms:[a.left.chain,a.right.chain],wrists:[a.left.seat.wrist,a.right.seat.wrist],
    head,face,feet:[marks.left,marks.right],dress}
}
function action(f:Frame){
  const {t,key,load,pip,passenger}=f
  const guest=t>=453?{eye:pip.eye,toes:pip.toes,here:pip.here,up:pip.up,axis:pip.axis,
    fan:pip.fan,shut:pip.shut,pads:passenger.pads,weight:passenger.load}:undefined
  return {t,load,key,gate:gateTime(t),train:travel(t),doors:panel(t),guest,roles:[f.oru,f.ama,f.sena].map(actor)}
}
export function limit(take:Take){
  const plan=takeSchema.parse(take)
  return plan.performance==='turn'?length:plan.performance==='exchange'?306:range.end
}
export function drawing(t:number,input:Take){
  const take=takeSchema.parse(input),{performance,pass}=take
  if(!(Number.isInteger(t)&&t>0&&t<=limit(take)))throw Error('Frame is outside the performance')
  if(performance==='film'&&pass!=='color')throw Error('Use turn or exchange for construction passes')
  const turn=performance==='turn',last=t>stationEnd
  const f=turn||last?undefined:act(t,take)
  const scene=turn?draw(t,take):f?compose(f,take):epilogue(t)
  const whole=scene.image(),view='main' as const
  const who=f?action(f):turn?actor(revolution(t).p):{t,camera:scene.cam}
  const world=hash(JSON.stringify(who))
  const part=performance==='film'?shot(t)[1]:performance
  const state=f?.load.state??(turn?'turn':'flight'),share=f?.load.share??0
  validate(whole)
  const ink=(k:Level)=>scene.image([k])
  const paint=(k:Level,pixel:number,svg?:string)=>scene.layers[k]?cel(raster(svg??ink(k),pixel)):empty(pixel)
  function render(width:number,pixel:number,write:(k:Level,bytes:Buffer)=>void){
    const layers={} as Record<Level,{svg:string,png?:string}>
    for(const k of levels){
      const svg=ink(k)
      const png=pixel?paint(k,pixel,svg):undefined
      if(png)write(k,png)
      layers[k]={svg:hash(svg),png:png&&hash(png)}
    }
    const raw=raster(whole,width).pixels
    if(raw.length!==width*(width*9/16)*4)throw Error('Unexpected image size')
    for(let i=3;i<raw.length;i+=4)if(raw[i]!==255)throw Error('Open field in exposure '+t)
    const record={t,take,view,width,pixel,quality:'detailed',pass,state,share,part,world,cast:scene.cast,svg:hash(whole),rgba:hash(raw),layers}
    return {record,raw}
  }
  return {render,image:scene.image,png:(k:Level,pixel:number)=>paint(k,pixel)}
}
