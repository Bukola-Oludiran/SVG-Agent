import {frame} from './scene.mts'
import {take,study,fps} from './performance.mts'
import {lifeBust} from '../../../src/construction/life/bust.ts'
import {lifeSvg} from '../../../src/construction/life/drawing.ts'
import {lifeDrawing,type Aim} from '../../../src/construction/life/model.ts'

type Request={id:number,shot:boolean,frame:number,name:'oru'|'ama',yaw:number,elevation:number,
  quality:Aim['quality'],pass:Aim['pass'],blink:number,mouth:number,gaze:number,full:boolean,print?:boolean}
function draw(q:Request){
  const time=(q.frame-1)/fps
  if(q.print)return {id:q.id,svg:frame(time).svg,print:true,stem:'One-Turn-'+String(q.frame).padStart(4,'0')}
  const input=q.shot?take(q.name,time,q.pass,q.quality):study(q.name,q.yaw,q.pass,q.quality,
    {elevation:q.elevation,blink:q.blink,mouth:q.mouth,gaze:[q.gaze,.055]})
  const job=lifeDrawing.parse({...input,width:1200,height:1360})
  const bust=q.full?undefined:lifeBust(job)
  const svg=bust?bust.svg:lifeSvg(job)
  if(/NaN|Infinity|undefined|<image|<filter|<script/.test(svg))throw Error('Invalid portrait.')
  const stem=[job.actor,q.shot?'f'+q.frame:q.yaw+'deg',job.pass,job.quality,q.full?'figure':'bust'].join('-')
  return {id:q.id,svg,source:JSON.stringify(job,null,2)+'\n',stem,print:false}
}
self.onmessage=(e:MessageEvent<Request>)=>{
  try{self.postMessage(draw(e.data))}
  catch(err){self.postMessage({id:e.data.id,error:err instanceof Error?err.message:String(err)})}
}
