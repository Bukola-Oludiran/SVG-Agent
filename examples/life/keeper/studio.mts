/** Film playback and a frame-accurate A/B still comparison. A single
 * video owns playback. A worker builds new art without touching film. */
import {wordsAt} from './captions.mts'
import type {FrameRecipe} from './recipe.mts'
import type {Shot,Control} from './timeline.mts'
import type {Level} from './scene.mts'
import type {Trail} from './traces.mts'
declare const showData:{pictures:string[],shots:number[],heads:string[],moments:number[],label:string[],
  traces:{main:Trail[],b:Trail[]},ids:Shot[],alternate:Control}
declare const workerSource:string
const element=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const input=(id:string)=>element<HTMLInputElement>(id)
const button=(id:string)=>element<HTMLButtonElement>(id)
const link=(id:string)=>element<HTMLAnchorElement>(id)
const videos=[element<HTMLVideoElement>('one'),element<HTMLVideoElement>('two')] as const
const names=['Gate','Stop','Towers','City','Jam','Glance','Key','Whistle','Spark','Flight','Six','Eye','Fish','Laugh','Dawn']
const headlines=showData.heads
const text=[
  "Pip flies through the moon gate. Oru and Ama follow him into the light.",
  "They run out of road. Oru stops first. Ama takes one more step.",
  "Pip weaves between the towers. No light shines in the windows.",
  "An entire city sleeps on the back of a clockwork whale.",
  "The clock has stopped at 5:59. Pip pushes the hand twice. Twice it springs back.",
  "Ama catches Oru’s eye. Then she looks down at the one thing she brought with her.",
  "The key still holds a little light. Pip comes closer.",
  "Oru draws a breath. Three bright pulses cross the gap.",
  "Pip dips his beak to the jewel and lifts a single spark.",
  "Back across the rooftops, Pip carries the spark toward the clock.",
  "This time the hand moves. Six strokes ring through the sky.",
  "For an instant Oru and Ama can see themselves in the whale’s eye.",
  "The whale takes her first breath. A fountain of fish breaks over the rooftops.",
  "One of the fish slips between them. They look at each other and laugh.",
  "As the sun rises, the keeper carries her city east."
]
type Mode='watch'|'compare'|'draw'
let mode:Mode='watch',index:0|1=0,t=1,quiet=false,shot=-1,cover=true,rolling=false
let ticket=0,job:Worker|undefined,loadURL='',url='',paramsURL='',takeURL='',loop=0
const player=()=>videos[index]
const split=()=>{const x=input('split').value;document.documentElement.style.setProperty('--seam',x+'%');videos[1].style.clipPath='inset(0 0 0 '+x+'%)'}
function display(id:string,v:boolean){element(id).toggleAttribute('hidden',!v)}
const message=(value:string)=>{element('info').textContent=value;display('info',!!value)}
const select=(id:string,v:boolean)=>element(id).setAttribute('aria-pressed',String(v))
const write=(id:string,s:string)=>element(id).textContent=s
const pad=(n:number)=>String(n).padStart(2,'0')
const position=(r:number)=>(r-1)/1079*100+'%'
const shotButtons=showData.shots.map((frame,i)=>{
  const b=document.createElement('button')
  b.className='shot';b.innerHTML='<img alt="" src="'+showData.pictures[i]+'"><span>'+pad(i+1)+' / '+String(frame).padStart(4,'0')+'</span><b>'+names[i]+'</b>'
  b.onclick=()=>jump(frame)
  element('shots').append(b)
  const tick=document.createElement('i')
  tick.style.left=position(frame);element('ticks').append(tick)
  return b
})
const moments=showData.moments.map((n,i)=>{
  const b=document.createElement('button')
  b.textContent=String(n).padStart(4,'0')
  b.title=showData.label[i]!
  b.setAttribute('aria-label',b.title+', frame '+n)
  b.onclick=()=>jump(n)
  element('moments').append(b)
  return b
})
const guides=()=>{
  const trail=element('trace')
  const active=input('trails').checked&&mode==='watch'&&!cover
  display('trace',active);display('legend',active);display('meter',mode==='watch')
  const line=input('cc').checked&&mode==='watch'&&!cover?wordsAt(t):''
  if(element('caption').textContent!==line)write('caption',line)
  display('caption',!!line)
  if(!active)return
  const {marks,focus}=index&&t>=391&&t<=672?showData.traces.b[t-391]!:showData.traces.main[t-1]!
  const colors=['#ff9b58','#48f7eb','#ffea8c','#ffa5b5']
  const parts:string[]=[]
  for(const {points:q,solid,id} of marks){
    const x=q[q.length-2]!,y=q[q.length-1]!,c=colors[id]!
    if(q.length>2)parts.push('<polyline points="'+q.join(' ')+'" stroke="'+c+'" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="5"/>')
    parts.push('<circle cx="'+x+'" cy="'+y+'" r="'+(solid?15:12)+'" stroke="'+(solid?'white':c)+'" stroke-width="5" fill="'+(solid?c:'#07132688')+'"/>')
  }
  trail.innerHTML=parts.join('')
  write('guide',focus)
}
function mark(r:number){
  t=Math.min(1080,Math.max(1,Math.round(r)))
  input('seek').value=String(t)
  document.documentElement.style.setProperty('--pos',position(t))
  if(document.activeElement!==input('row'))input('row').value=String(t)
  write('time','00:'+pad(Math.floor((t-1)/30))+':'+pad((t-1)%30))
  const cut=showData.shots.filter(q=>q<=t).length-1
  if(shot!==cut){
    shot=cut
    for(const [i,b] of shotButtons.entries())b.setAttribute('aria-pressed',String(shot===i))
    const nav=element('shots'),current=shotButtons[shot]!
    if(current.offsetLeft-nav.offsetLeft+current.offsetWidth>nav.scrollLeft+nav.clientWidth||current.offsetLeft-nav.offsetLeft<nav.scrollLeft)
      nav.scrollLeft=current.offsetLeft-nav.offsetLeft-nav.clientWidth*.43
    if(mode==='draw')update()
    write('title',headlines[shot]!)
    write('note',text[shot]!)
    write('number','Shot '+pad(shot+1)+' / 15')
  }
  moments.forEach((b,i)=>b.setAttribute('aria-pressed',String(showData.moments[i]===t)))
  write('delta',t>=391&&t<=672?'The lens turns 11.8° and drops 5°. Pip changes his wing angle.':'Both takes use the same drawings here.')
  write('drawing','Frame '+String(t).padStart(4,'0')+'  /  '+names[shot])
  const guide=shot===0?'The opening matches Chapter V. Pick a later shot to change the view.':
    shot===12||shot===14?'Try changing the number of fish or the movement of the whale.':
    [2,4,9,10,11].includes(shot)?'Turn the whale to see its new angle. The contact points move with the clock.':
    shot===8?'Change the camera angle or the wings. Check the beak at frame 636.':
    'Adjust the camera around the actors. The feet and key stay in place.'
  write('advice',guide)
  input('thisShot').disabled=shot===0
  guides()
}
function unmask(){
  cover=false;display('begin',false);display('cover',false)
}
function sync(){
  videos.forEach((v,i)=>{
    v.hidden=mode!=='compare'&&index!==i
    v.muted=quiet||index!==i
    v.playbackRate=Number(input('speed').value)
  })
  if(mode==='compare')split()
  else videos[1].style.clipPath='none'
  select('a',index===0);select('b',index===1)
  write('audio',quiet?'Muted':'Sound on')
  button('audio').setAttribute('aria-label',quiet?'Restore sound':'Mute sound')
}
function stop(){
  rolling=false;cancelAnimationFrame(loop)
  for(const v of videos)v.pause()
  write('go','Play')
}
function place(v:HTMLVideoElement){
  if(v.readyState>=1)v.currentTime=(t-.5)/30
  else v.preload='auto'
}
function jump(row:number){
  if(!Number.isFinite(row))return
  stop();cancel();unmask();mark(row);sync()
  for(const v of videos)if(!v.hidden)place(v)
}
function animate(){
  if(!rolling)return
  const frame=1+Math.floor(player().currentTime*30+1e-6)
  if(input('repeat').checked&&frame>=(showData.shots[shot+1]??1081)){
    const first=showData.shots[shot]!
    player().currentTime=(first-1)/30
    mark(first)
  }else if(frame!==t)mark(frame)
  loop=requestAnimationFrame(animate)
}
function play(){
  if(rolling){stop();return}
  if(mode!=='watch')setMode('watch')
  const first=cover
  unmask();cancel();sync();guides()
  const v=player()
  if(v.ended||t===1080||first){
    const start=input('repeat').checked?showData.shots[shot]!:1
    mark(start);v.currentTime=(start-1)/30
  }
  rolling=true;write('go','Pause')
  void v.play().catch(e=>{
    if(player()===v&&rolling&&e.name!=='AbortError'){
      stop();message('Open the MP4 beside Studio.html. Keep all files together.')
    }
  })
  animate()
}
function settings(){
  return {format:'six-keeper/v1' as const,orbit:+input('orbit').value,lift:+input('lift').value,
    yaw:+input('yaw').value,wing:+input('wing').value,tide:+input('tide').value/100,shoal:+input('shoal').value,
    only:input('thisShot').checked&&shot>0?[showData.ids[shot]!]:undefined}
}
const knobs=['orbit','lift','wing','yaw','tide','shoal'] as const
function asData(value:unknown){
  return URL.createObjectURL(new Blob([JSON.stringify(value,null,2)+'\n'],{type:'application/json'}))
}
function update(){
  for(const id of knobs)write(id+'Out',input(id).value+(id==='tide'?'%':id==='shoal'?'':'°'))
  if(takeURL)URL.revokeObjectURL(takeURL)
  link('take').href=takeURL=asData(settings())
  link('take').download='Keeper-take.json'
}
function reset(){
  const v=index===1&&t>=391&&t<=672?showData.alternate:{wing:0,orbit:0,lift:0,yaw:0,shoal:32,tide:1}
  for(const id of knobs)input(id).value=String(id==='tide'?Math.round(100*v.tide):v[id])
  input('thisShot').checked=true
  input('layer').value='all';input('paint').value='color'
  cancel();update()
}
function cancel(){
  ticket++
  job?.terminate();job=undefined
  if(loadURL)URL.revokeObjectURL(loadURL)
  if(url)URL.revokeObjectURL(url)
  if(paramsURL)URL.revokeObjectURL(paramsURL)
  loadURL=url=paramsURL=''
  element('art').removeAttribute('src')
  display('art',false);display('save',false);display('params',false)
  button('render').disabled=false
  write('result','');message('')
}
function setMode(next:Mode){
  stop();cancel()
  mode=next
  for(const s of ['watch','compare','draw'] as const)select(s,next===s)
  display('wipe',next==='compare');display('sides',next==='compare')
  display('view',next!=='draw');display('choice',next==='watch');display('bench',next==='draw')
  sync()
  if(next==='draw')reset()
  guides()
  const affected=t>=391&&t<=672
  if(next==='compare'&&!affected)jump(636)
  else if(next==='draw'&&cover)jump(636)
  else if(!cover)jump(t)
}
function take(i:0|1){
  const resume=rolling
  stop();index=i;reset();sync()
  if(!cover)jump(t)
  if(resume)play()
}
function draw(){
  stop();cancel()
  const id=ticket,pass=input('paint').value as FrameRecipe['pass'],layer=input('layer').value
  const include:Level[]|undefined=layer==='all'?undefined:layer==='cast'?['Oru','Ama','Pip']:[layer as Level]
  if(['Light','School','Sky','Landing','Shadows'].includes(layer)&&pass!=='color'){
    message('Select Color to draw this level.');return
  }
  const data:FrameRecipe={format:'six-keeper-frame/v1',t,edit:settings(),quality:'detailed',pass,include}
  message('Drawing frame '+t+'…');button('render').disabled=true
  const failure=(err:string)=>{if(id===ticket){cancel();message(err)}}
  try{
    loadURL=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}))
    const worker=new Worker(loadURL)
    job=worker
    worker.onerror=e=>failure(e.message||'Unable to load the local drawing engine.')
    worker.onmessage=async e=>{
      if(ticket!==id||e.data.ticket!==id)return
      worker.terminate();job=undefined
      const {error,svg,recipe,triangles,contact,painted,target,keys}=e.data
      if(error){failure(error);return}
      if(!painted.length){failure('No drawing on this level at frame '+t+'. Choose another level or frame.');return}
      const output=element<HTMLImageElement>('art')
      url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}))
      output.src=url
      try{await output.decode()}catch{failure('The preview could not be decoded.');return}
      if(ticket!==id)return
      const prefix='Keeper-'+String(t).padStart(4,'0')+'-'+layer+'-'+pass
      link('save').href=url;link('save').download=prefix+'.svg'
      link('params').href=paramsURL=asData(recipe);link('params').download=prefix+'.json'
      display('save',true);display('params',true);display('art',true)
      button('render').disabled=false
      write('result',(triangles?Number(triangles).toLocaleString('en-US')+' figure triangles. ':'')+
        (contact?(target==='tooth'?'Beak on the clock hand.':'Beak on the jewel.'):keys?'Three points hold the key.':painted.join(' · ')))
      message('')
    }
    worker.postMessage({ticket:id,job:data})
  }catch{failure('Use a browser that permits local web workers.')}
}
for(const v of videos){
  v.onloadedmetadata=()=>{if(!rolling&&!cover&&!v.hidden)place(v)}
  v.onended=()=>{
    if(v!==player())return
    stop()
    if(input('repeat').checked){jump(showData.shots[shot]!);play()}else mark(1080)
  }
  v.onpause=()=>{if(v===player()&&rolling&&!v.ended&&v.paused){rolling=false;cancelAnimationFrame(loop);write('go','Play')}}
  v.onerror=()=>{if(!v.hidden){stop();message('Keep both MP4 files beside Studio.html. Open the HD film directly if needed.')}}
}
button('native').onclick=()=>{stop();element<HTMLDialogElement>('projects').showModal()}
button('begin').onclick=play
button('go').onclick=play
button('prev').onclick=()=>jump(t-1)
button('next').onclick=()=>jump(t+1)
button('audio').onclick=()=>{quiet=!quiet;sync()}
element('speed').onchange=sync
input('cc').onchange=guides
input('trails').onchange=()=>{if(cover)jump(1);else guides()}
button('full').onclick=async ()=>{
  const panel=element('projection') as HTMLElement & {webkitRequestFullscreen?:()=>void}
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else if(panel.requestFullscreen)await panel.requestFullscreen()
    else panel.webkitRequestFullscreen?.()
  }catch{message('Use full screen in the browser menu.')}
}
element('screen').onclick=e=>{
  if(mode==='watch'&&!(e.target as HTMLElement).closest('button'))play()
}
input('seek').oninput=e=>jump(Number((e.target as HTMLInputElement).value))
input('split').oninput=split
input('row').onchange=()=>{jump(Math.min(1080,Math.max(1,+input('row').value||1)));input('row').value=String(t)}
input('row').onkeydown=e=>{if(e.key==='Enter')input('row').blur()}
button('a').onclick=()=>take(0);button('b').onclick=()=>take(1)
for(const k of ['watch','compare','draw'] as const)button(k).onclick=()=>setMode(k)
for(const b of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-frame]')))b.onclick=()=>jump(Number(b.dataset.frame))
for(const k of knobs)input(k).oninput=()=>{cancel();update()}
input('thisShot').onchange=()=>{cancel();update()}
button('reset').onclick=reset;button('render').onclick=draw
element('layer').onchange=element('paint').onchange=()=>cancel()
document.addEventListener('keydown',e=>{
  if(element<HTMLDialogElement>('projects').open||e.metaKey||e.ctrlKey||e.altKey||/INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement).tagName))return
  if(e.code==='Space'&&(e.target as HTMLElement).tagName!=='BUTTON'){e.preventDefault();play()}
  if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
    e.preventDefault();jump(t+(e.code==='ArrowLeft'?-1:1)*(e.shiftKey?10:1))
  }
})
mark(1);sync();update()
