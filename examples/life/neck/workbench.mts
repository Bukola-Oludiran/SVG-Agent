import {keys,shot,presets,sourceKey,type Frame,type Actor} from '../poses.mts'
import {stage,type Stage,type LifeInput} from '../../../src/construction/life/model.ts'
import {drawStage,onPaper} from '../../../src/construction/life/drawing.ts'
import {neckGuide} from '../../../src/construction/life/neck-art.ts'
import {tools} from '../../../src/construction/life/ink.ts'
import {closeUp} from './crop.mts'
import {add,sub,dist,clamp,type V} from '../../../src/construction/space.ts'
import {editLifePose} from '../../../src/construction/life/adjust.ts'
const el=(id:string)=>document.getElementById(id)!
const input=(id:string)=>el(id) as HTMLInputElement
const select=(id:string)=>el(id) as HTMLSelectElement
const buttons=(id:string)=>Array.from(el(id).querySelectorAll('button'))
const set=(id:string,s:string)=>{el(id).textContent=s}
const choose=(s:string,value:string)=>buttons(s).forEach(b=>b.setAttribute('aria-pressed',String(value===b.dataset.id)))
const selected=(s:string)=>buttons(s).find(b=>b.getAttribute('aria-pressed')==='true')!.dataset.id!
const pose=select('pose'),build=select('build'),guide=input('guide'),outline=input('outline')
const rig=input('rig')
const measured:Record<string,NonNullable<LifeInput['pose']['neckLinks']>>=JSON.parse(el('rigData').textContent!)
const hasRig=Object.keys(measured).length>0
el('rigCompare').hidden=el('rigHelp').hidden=!hasRig
const keys3=['turn','nod','tilt'],dials=[...keys3,'yaw','pitch']
const numeric=(s:string)=>Number(input(s).value)
for(const name of keys)pose.add(new Option(presets[name]!.name,name))
let next=0,saved:{svg:string,source:LifeInput}|undefined
const workerURL=URL.createObjectURL(new Blob([el('worker').textContent!],{type:'text/javascript'}))
let worker:Worker|undefined,timer=0,request=''
type Plate={key:string,art:string,guide:string,error?:string}
let latest:Plate|undefined
function stop(){
  if(timer)clearTimeout(timer)
  timer=0
  worker?.terminate();worker=undefined;request=''
  el('busy').hidden=true
}
function fail(message:string){
  stop()
  set('error',message);saved=undefined
  input('art').disabled=true;input('recipe').disabled=true
}
function ask(source:LifeInput){
  const key=JSON.stringify(source)
  if(latest?.key===key){stop();return latest}
  if(request===key)return undefined
  stop()
  request=key
  el('busy').hidden=false
  timer=window.setTimeout(()=>{
    try{
      const w=worker=new Worker(workerURL)
      w.onmessage=({data}:{data:Plate})=>{
        if(worker!==w||data.key!==request)return
        if(data.error){fail(data.error);return}
        latest=data;stop();refresh()
      }
      w.onerror=e=>{if(worker===w)fail(e.message||'The ink pass could not start. Open this file in a browser with local workers.')}
      w.postMessage({key,source})
    }catch(e){fail(String(e))}
  },225)
}
function paper(v:Stage,art:string,guideArt:string){
  const {width:w,height:h}=v.job
  const marks=guideArt?`<g opacity=".285">${art}</g>`+guideArt:art
  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${v.ama?'Ama':'Oru'} in ${v.job.pass}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" stroke-linecap="round" stroke-linejoin="round">${onPaper(v,marks)}</svg>`
}
function oldGuide(v:Stage){
  const g=tools({...v,job:{...v.job,pass:'ink'}})
  const a=v.symbol('neck'),b=v.symbol('head')
  return g.line([a,b],3.3,'#fff8e8')+g.line([a,b],1.55,'#84536b')+g.dot(b,3.5,'#84536b',.85,3.5,0,'white')
}
function paint(){
  next=0
  try{
    const mode=selected('modes'),actor=selected('actor')as Actor
    const comparison=mode==='compare',moving=selected('compare')==='motion'
    const pairRig=comparison&&selected('compare')==='rig'&&hasRig
    const useRig=hasRig&&(pairRig||rig.checked)
    const frame=build.value==='match'?actor:build.value as Frame
    const special=mode==='form'||mode==='structure'||mode==='portrait'
    const pass=mode==='form'||mode==='structure'?mode:mode==='portrait'?'ink':outline.checked?'lines':'color'
    set('error','')
    for(const key of dials)set(key+'Val',input(key).value+'°')
    const close=selected('framing')==='bust'
    const base=shot(actor,pose.value,0,{neck:'fitted',shoulders:'fitted',pass,stroke:1,expression:'happy',
      ...(close?{scarf:'none'}:{}),azimuth:numeric('yaw'),elevation:numeric('pitch')},frame)
    const angle=keys3.map(numeric) as V
    const links=useRig?measured[sourceKey(frame,pose.value)]:undefined
    if(useRig&&!links)throw Error('Missing rig controls for this pose.')
    const original=links?{...base.pose,neckLinks:links}:base.pose
    const moved=editLifePose(original,[{part:'neck',turn:angle}])
    const prior=pairRig?editLifePose(base.pose,[{part:'neck',turn:angle}]):structuredClone(moved)
    if(moving){
      // Translate the whole skull back to its old pivot. Orientation,
      // expression, chest and hand positions remain identical.
      delete prior.neckLinks
      const d=sub(base.pose.points.head!,moved.points.head!)
      for(const k of ['head','top','chin','leftEye','rightEye'])prior.points[k]=add(prior.points[k]!,d)
    }
    const prep=stage({...base,pose:moved})
    const source:LifeInput={...base,pose:moved,...(close?closeUp(prep,comparison?prior.points.head:undefined):{})}
    const v=stage(source),before=stage({...source,pose:prior,neck:pairRig?'fitted':'classic'})
    const travel=dist(base.pose.points.head!,moved.points.head!)
    set('measure',(travel*100/7.4).toFixed(2)+'%')
    el('frames').classList.toggle('single',!comparison)
    el('first').hidden=!comparison
    el('compare').hidden=!comparison
    el('rigLabel').hidden=!hasRig||pairRig
    el('lineLabel').hidden=special
    el('chainLabel').hidden=mode==='structure'
    el('legend').hidden=!guide.checked&&mode!=='structure'
    el('recipe').removeAttribute('disabled');el('art').removeAttribute('disabled')
    set('oldTitle',pairRig?'Estimated':moving?'Fixed pivot':'Old neck')
    set('title',pairRig?'Measured':comparison?(moving?'Moving neck':'Fitted skin'):mode==='structure'?'The joint chain':
      mode==='form'?'Practice suit':mode==='portrait'?'Detailed portrait':'Fitted costume')
    set('code',comparison?'02':'01')
    set('actionName',(actor==='oru'?'Oru':'Ama')+'  ·  '+presets[pose.value]!.name)
    set('note',pairRig?'Both drawings start at the same head position. The right uses two more joints and three directions from the rig. Save the right drawing or change to Ink portrait.':comparison?moving?'The head angle matches. Watch the pivot move above the collar on the right.':
      'The pose matches. Follow the two edges from the collar to the skull.':
      mode==='portrait'?'The head and neck share one depth and shadow pass. Save the source and use --portrait to reproduce the ink.':
      'The camera can orbit the figure without changing the pose. Pivot travel is a percentage of body height.')
    set('instruction',comparison?'Drag either drawing to turn the camera.':'Drag the drawing to turn the camera.')
    if(comparison)el('old').innerHTML=paper(before,drawStage(before),guide.checked?(pairRig?neckGuide(tools(before)):oldGuide(before)):'')
    const ink=mode==='portrait'
    if(!ink)stop()
    const detail=ink?ask(source):undefined
    const art=detail?.art??drawStage(v)
    const overlay=guide.checked&&mode!=='structure'?(detail?.guide??neckGuide(tools(v))):''
    const svg=paper(v,art,overlay)
    el('drawing').innerHTML=svg
    if(ink&&!detail)input('art').disabled=true
    saved={svg,source}
  }catch(e){fail(String(e))}
}
function refresh(){if(!next)next=requestAnimationFrame(paint)}
function setTurns(t:number[]){
  t.forEach((n,i)=>{input(dials[i]!).value=String(n)})
  refresh()
}
for(const s of ['actor','framing','modes','compare'])for(const button of buttons(s)){
  button.onclick=()=>{
    choose(s,button.dataset.id!)
    if(s==='compare'&&button.dataset.id==='rig'&&hasRig)rig.checked=true
    refresh()
  }
}
const presets3:Record<string,number[]>={up:[12,-22,-4,-55,1],down:[-18,21,5,40,3],tilt:[-4,-5,-20,-24,4],turn:[-40,3,7,28,1]}
for(const b of buttons('examples'))b.onclick=()=>setTurns(presets3[b.dataset.id!]!)
for(const b of buttons('views'))b.onclick=()=>{
  const target=b.dataset.id==='three'?40:b.dataset.id==='back'?157:89
  const sign=numeric('yaw')<0?-1:1
  const yaw=sign*target+numeric('turn')
  input('yaw').value=String(yaw>180?yaw-360:yaw< -180?yaw+360:yaw)
  input('pitch').value=b.dataset.id==='back'?'7':'1'
  refresh()
}
for(const node of Array.from(document.querySelectorAll('input,select')))node.addEventListener('input',refresh)
rig.onchange=()=>{
  if(!rig.checked&&selected('compare')==='rig')choose('compare','surface')
  refresh()
}
pose.onchange=()=>{
  const s=shot('oru',pose.value)
  setTurns([0,0,0,s.azimuth!,s.elevation!])
}
el('neutral').onclick=()=>setTurns([0,0,0])
const frames=el('frames')
let drag:{x:number,y:number,a:number,b:number,id:number}|undefined
frames.addEventListener('pointerdown',e=>{
  if(!e.isPrimary)return
  frames.setPointerCapture(e.pointerId)
  drag={x:e.clientX,y:e.clientY,a:numeric('yaw'),b:numeric('pitch'),id:e.pointerId}
})
frames.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return
  const a=drag.a-(e.clientX-drag.x)*.54
  input('yaw').value=String(Math.round(((a+540)%360+360)%360-180))
  input('pitch').value=String(Math.round(clamp(drag.b+(e.clientY-drag.y)*.39,-60,60)))
  refresh()
})
frames.addEventListener('lostpointercapture',()=>{drag=undefined})
function download(art:boolean){
  if(next){cancelAnimationFrame(next);paint()}
  if(!saved||(art&&input('art').disabled))return
  const blob=new Blob([art?saved.svg:JSON.stringify(saved.source,null,2)],{type:art?'image/svg+xml':'application/json'})
  const a=document.createElement('a'),link=URL.createObjectURL(blob)
  a.download=saved.source.actor+'-neck-'+pose.value+(art?'.svg':'.json')
  a.href=link;document.body.appendChild(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(link),2500)
}
el('art').onclick=()=>download(true)
el('recipe').onclick=()=>download(false)
function reset(){
  choose('modes','compare');choose('actor','oru');choose('framing','bust');choose('compare','motion')
  pose.value=keys[22]!;build.value='match'
  for(const key of dials)input(key).value=input(key).defaultValue
  guide.checked=false;outline.checked=false;rig.checked=false;refresh()
}
el('reset').onclick=reset
reset()
if(location.hash==='#reach'&&hasRig){
  pose.value='sohh_posing5'
  choose('compare','rig')
  rig.checked=guide.checked=true
  setTurns([0,0,0,-118,23])
}
