import {keys,presets,shot,type Actor,type Frame} from '../poses.mts'
import {stage,type LifeInput,type Stage} from '../../../src/construction/life/model.ts'
import {type LifeSide} from '../../../src/construction/life/cues.ts'
import {drawStage,onPaper} from '../../../src/construction/life/drawing.ts'
import {socketGuide} from '../../../src/construction/life/form.ts'
import {tools} from '../../../src/construction/life/ink.ts'
import {clamp,dist,type P} from '../../../src/construction/space.ts'
import {lift} from './motion.mts'
import {shoulderPivot} from '../../../src/construction/life/shoulder.ts'
import {editLifePose} from '../../../src/construction/life/adjust.ts'

const el=(s:string)=>document.getElementById(s)!
const input=(s:string)=>el(s) as HTMLInputElement
const select=(s:string)=>el(s) as HTMLSelectElement
const buttons=(s:string)=>Array.from(el(s).querySelectorAll('button'))
const choose=(s:string,value:string)=>buttons(s).forEach(b=>b.setAttribute('aria-pressed',String(value===b.dataset.id)))
const selected=(s:string)=>buttons(s).find(b=>b.getAttribute('aria-pressed')==='true')!.dataset.id!
const set=(key:string,s:string)=>{el(key).textContent=s}
const pose=select('pose'),agent=select('build'),arm=select('arm')
for(const id of keys)pose.add(new Option(presets[id]!.name,id))
const dials=['cl','cf','sl','sf']
function clearTurns(){
 for(const key of dials)input(key).value='0'
}
const guide=input('guide'),outline=input('outline')
let next=0,save:{svg:string,source:LifeInput}|undefined
function oldGuide(v:Stage){
 const g=tools(v)
 const a=v.symbol('leftShoulder'),b=v.symbol('rightShoulder')
 const color='#785368'
 return g.line([a,b],4,'#fff8e8')+g.line([a,b],2.5,color)+[a,b].map(p=>g.dot(p,5.2,color,1.5,5.2,0,'white')).join('')
}
function display(v:Stage,announce:string,overlay:boolean){
 const w=v.job.width,h=v.job.height,legacy=v.job.shoulders==='classic'
 const core=drawStage(v)
 const aid=overlay?(legacy?oldGuide(v):socketGuide(tools(v))):''
 const tag=(content:string)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${announce}" stroke-linecap="round" stroke-linejoin="round">${onPaper(v,content)}</svg>`
 return {preview:tag(core+aid),svg:tag(core),source:v.job}
}
function paint(){
 next=0
 const actor=selected('actor') as Actor,frame=agent.value==='match'?actor:agent.value as Frame
 const mode=selected('modes'),close=selected('framing')==='bust'
 const exercise=pose.value==='lift',compare=mode==='compare',form=mode==='form'
 const stageMode=mode==='structure'
 const side=arm.value as LifeSide
 const azimuth=+input('yaw').value,elevation=+input('pitch').value
 const pass=stageMode?'structure':form?'form':outline.checked?'lines':'color'
 for(const k of ['yaw','pitch','lift','forward'])set(k+'Val',input(k).value+'°')
 el('reach').hidden=!exercise
 guide.disabled=stageMode
 outline.disabled=form||stageMode
 el('first').hidden=!compare
 el('frames').classList.toggle('single',!compare)
 const actorName=actor==='oru'?'Oru':'Ama'
 const action=exercise?'Arm raise':presets[pose.value]!.name
 let before:LifeInput,fitted:LifeInput
 if(exercise){
   const job=lift(actor,frame,side,+input('lift').value,+input('forward').value)
   before=job.before;fitted=job.fitted
 }else{
   fitted=shot(actor,pose.value,undefined,{shoulders:'fitted'},frame)
   before={...fitted,shoulders:'classic'}
 }
 const raw=dials.map(k=>Number(input(k).value))
 const editing=raw.some(i=>i!==0)
 set('handle','Adjust the '+side+' shoulder'+(editing?' · edited':''))
 let fraction=1
 if(editing){
   const p=shoulderPivot(fitted.pose,side)
   const turn=p.planted([raw[0]!,raw[1]!],[raw[2]!,raw[3]!])
   fraction=turn.fraction
   if(fraction>1e-6)fitted={...fitted,pose:editLifePose(fitted.pose,[{
     part:side==='left'?'leftShoulder':'rightShoulder',collar:turn.collar,socket:turn.socket,
   }])}
 }
 dials.forEach((k,i)=>set(k+'Val',String(Math.round(10*raw[i]!*fraction)/10)+'°'))
 el('limit').dataset.hit=String(fraction<1)
 set('limit',fraction<1
   ?'The arm reached its limit. The values show how far the joints turned with the wrist held in place.'
   :'These turns keep the wrist in place. Turn on Joint guides to see both pivots.')
 const draw={...fitted,azimuth,elevation,pass,width:850,height:840} as LifeInput
 const scene=stage(draw)
 const neck=scene.symbol('neck')
 const shift=exercise?(side==='right'?-1:1)*26:0
 const center:P=close?[neck[0]+shift,neck[1]+19]:scene.center
 const lens={azimuth,elevation,pass:draw.pass,zoom:close?208:scene.zoom,width:850,height:840,
   anchor:[center[0]/100,center[1]/100] as P}
 const guideOn=guide.checked&&!stageMode
 const after=stage({...fitted,...lens}),prior=stage({...before,...lens})
 const name=form?'Practice suit':stageMode?'Construction':'Fitted'
 const current=display(after,actorName+' · '+name,guideOn)
 if(compare)el('old').innerHTML=display(prior,actorName+' · previous',guideOn).preview
 else el('old').replaceChildren()
 el('drawing').innerHTML=current.preview
 save=current
 set('code',compare?'02':'●')
 set('title',name)
 set('art',(compare?'Save fitted SVG':'Save SVG')+' ↓')
 set('actionName',actorName+' · '+action)
 if(exercise||editing){
    const delta=100*dist(after.get(side+'Shoulder'),prior.get(side+'Shoulder'))/7.4
    set('measureLabel','Socket travel')
    set('measure',delta.toFixed(2)+'%')
    if(editing)set('note','Your adjustment changes only the '+side+' shoulder and elbow. Both wrists stay in place. Travel is a percentage of standing height.')
    else set('note','Both hands have matching targets. The previous socket stays fixed. The fitted socket follows the wrist. Travel is a percentage of standing height.')
 }else{
    const v=after
    const left=v.get('leftShoulder'),right=v.get('rightShoulder')
    set('measureLabel','Socket span')
    set('measure',(100*dist(left,right)/7.4).toFixed(2)+'%')
    set('note','The body, hand targets and camera match. Look at the shoulder slope and the folds where the arm meets the torso. Span is a percentage of standing height.')
 }
 if(guideOn||stageMode)set('note','Follow the open circle at the collar through the diamond at the shoulder pivot to the round arm socket. Orange marks the nearer side. '+(stageMode?'The saved construction includes the guides.':'The saved artwork leaves out these guides.'))
 if(form&&!guideOn)set('note','The practice suit follows the weighted surface. The two lines around each upper arm show its turn in depth.')
 set('error','')
}
function refresh(){
 if(next)return
 next=requestAnimationFrame(()=>{
   try{paint()}catch(e){next=0;save=undefined;set('error','Unable to draw this view. '+String(e));console.error(e)}
 })
}
for(const group of ['modes','actor','framing']){
 for(const button of buttons(group))button.addEventListener('click',()=>{if(group==='actor'&&selected(group)!==button.dataset.id)clearTurns();choose(group,button.dataset.id!);refresh()})
}
for(const node of Array.from(document.querySelectorAll('input, select')))node.addEventListener('input',refresh)
el('neutral').onclick=()=>{clearTurns();refresh()}
agent.onchange=()=>{clearTurns();refresh()}
pose.onchange=()=>{
 clearTurns()
 if(pose.value==='lift'){input('yaw').value=arm.value==='right'?'-32':'32';input('pitch').value='6'}
 else{
    const view=shot('oru',pose.value)
    input('yaw').value=String(view.azimuth);input('pitch').value=String(view.elevation)
 }
 refresh()
}
arm.onchange=()=>{clearTurns();if(pose.value==='lift')input('yaw').value=String(-Number(input('yaw').value));refresh()}
const frames=el('frames')
let drag:{x:number,y:number,a:number,b:number,id:number}|undefined
frames.addEventListener('pointerdown',e=>{
 if(!e.isPrimary)return
 frames.setPointerCapture(e.pointerId)
 drag={x:e.clientX,y:e.clientY,a:+input('yaw').value,b:+input('pitch').value,id:e.pointerId}
})
frames.addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId)return
 const yaw=drag.a-(e.clientX-drag.x)*.54
 input('yaw').value=String(Math.round(((yaw+540)%360+360)%360-180))
 input('pitch').value=String(Math.round(clamp(drag.b+(e.clientY-drag.y)*.39,-60,60)))
 refresh()
})
frames.addEventListener('lostpointercapture',()=>{drag=undefined})
function download(art:boolean){
 if(next){cancelAnimationFrame(next);paint()}
 if(!save)return
 const file=new Blob([art?save.svg:JSON.stringify(save.source,null,2)],{type:art?'image/svg+xml':'application/json'})
 const a=document.createElement('a')
 a.download=save.source.actor+'-'+pose.value+(art?'.svg':'.json')
 const link=URL.createObjectURL(file)
 a.href=link;document.body.appendChild(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(link),2500)
}
el('art').onclick=()=>download(true)
el('recipe').onclick=()=>download(false)
function reset(){
 choose('modes','compare');choose('actor','oru');choose('framing','bust')
 pose.value='lift';agent.value='match';arm.value='right'
 for(const key of ['yaw','pitch','lift','forward'])input(key).value=input(key).defaultValue
 clearTurns();(el('tweak') as HTMLDetailsElement).open=false
 guide.checked=false;outline.checked=false;refresh()
}
el('reset').onclick=reset
reset()
