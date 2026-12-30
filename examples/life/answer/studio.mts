/** Local dailies and a frame-accurate A/B still comparison. A single
 * video owns playback. A worker builds new art without touching film. */
import type {FrameRecipe} from './recipe.mts'
import type {Level} from './scene.mts'
declare const showData:{pictures:string[],shots:number[],bells:number[],alternate:{hold:number,orbit:number,height:number}}
declare const workerSource:string
const element=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const input=(id:string)=>element<HTMLInputElement>(id)
const button=(id:string)=>element<HTMLButtonElement>(id)
const link=(id:string)=>element<HTMLAnchorElement>(id)
const videos=[element<HTMLVideoElement>('one'),element<HTMLVideoElement>('two')] as const
const names=['Strike','Listen','Breath','Flight','Offer','Catch','Answer','Bow']
const headlines=['The first strike','A sound in the brass','A held breath','Out of the clock','An open hand','The sixth stroke','A slow smile','A bow for a bow']
const text=[
  'Ama has stopped winding. Listen for the little whistle between the strokes.',
  'Ama watches the bird. Her eyes move first. The key stays in her right hand.',
  'Oru leans forward. A flash of the clock face runs across her goggles.',
  'The bird breaks free. Oru ducks as Ama steps away from the clock.',
  'Oru checks her glove. She opens her hand and waits for the bird to decide.',
  'Both feet touch the glove on the sixth stroke. Watch Oru’s wrist dip, then spring back.',
  'Ama covers her mouth. As she checks Oru’s face, the worry gives way to a smile.',
  'They share a look. The kingfisher bows. Oru returns the compliment.'
]
type Mode='watch'|'compare'|'draw'
let mode:Mode='watch',index:0|1=0,t=1,quiet=false,shot=-1,cover=true,rolling=false
let ticket=0,job:Worker|undefined,loadURL='',url='',paramsURL='',takeURL='',loop=0
const player=()=>videos[index]
const split=()=>{const x=input('split').value;document.documentElement.style.setProperty('--seam',x+'%');videos[1].style.clipPath='inset(0 0 0 '+x+'%)'}
const display=(id:string,v:boolean)=>element(id).hidden=!v
const message=(value:string)=>{element('info').textContent=value;display('info',!!value)}
const select=(id:string,v:boolean)=>element(id).setAttribute('aria-pressed',String(v))
const write=(id:string,s:string)=>element(id).textContent=s
const pad=(n:number)=>String(n).padStart(2,'0')
const position=(r:number)=>(r-1)/599*100+'%'
const shotButtons=showData.shots.map((frame,i)=>{
  const b=document.createElement('button')
  b.className='shot';b.innerHTML='<img alt="" src="'+showData.pictures[i]+'"><span>'+pad(i+1)+' / '+String(frame).padStart(3,'0')+'</span><b>'+names[i]+'</b>'
  b.onclick=()=>jump(frame)
  element('shots').append(b)
  const tick=document.createElement('i')
  tick.style.left=position(frame);element('ticks').append(tick)
  return b
})
const bells=showData.bells.map((n,i)=>{
  const b=document.createElement('button')
  b.textContent=['I','II','III','IV','V','VI'][i]!
  b.title='Frame '+n
  b.setAttribute('aria-label','Strike '+(i+1)+', frame '+n)
  b.onclick=()=>jump(n)
  element('bells').append(b)
  return b
})
function mark(r:number){
  t=Math.min(600,Math.max(1,Math.round(r)))
  input('seek').value=String(t)
  document.documentElement.style.setProperty('--pos',position(t))
  if(document.activeElement!==input('row'))input('row').value=String(t)
  write('time','00:'+pad(Math.floor((t-1)/30))+':'+pad((t-1)%30))
  const cut=showData.shots.filter(q=>q<=t).length-1
  if(shot!==cut){
    shot=cut
    for(const [i,b] of shotButtons.entries())b.setAttribute('aria-pressed',String(shot===i))
    write('title',headlines[shot]!)
    write('note',text[shot]!)
    write('number','Shot '+pad(shot+1)+' / 08')
  }
  bells.forEach((b,i)=>b.classList.toggle('heard',!cover&&showData.bells[i]!<=t))
  write('delta',t>=150&&t<=215?'Only Oru’s timing changes here.':shot===5?'Both cameras follow the same landing.':'These two frames match.')
  write('drawing','Frame '+String(t).padStart(3,'0')+'  /  '+names[shot])
  write('advice',t>=150&&t<=215?'Adjust the delay across the cut at frame 175.':shot===5?
    (t>354&&t<388?'Adjust the camera or the yield of the glove.':'Adjust the camera here. The wrist dips after frame 354.'):'Use Breath, Touch or Weight to see a timing, camera or wrist change.')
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
  if(frame!==t)mark(frame)
  loop=requestAnimationFrame(animate)
}
function play(){
  if(rolling){stop();return}
  if(mode!=='watch')setMode('watch')
  const first=cover
  unmask();cancel();sync()
  const v=player()
  if(v.ended||t===600||first){mark(1);v.currentTime=0}
  rolling=true;write('go','Pause')
  void v.play().catch(e=>{
    if(player()===v&&rolling&&e.name!=='AbortError'){
      stop();message('Open the MP4 beside Studio.html. Keep all files together.')
    }
  })
  animate()
}
function settings(){
  return {format:'six-reaction/v1' as const,hold:+input('hold').value,orbit:+input('orbit').value,
    height:+input('height').value,energy:+input('energy').value/100}
}
const knobs=['hold','orbit','height','energy'] as const
function asData(value:unknown){
  return URL.createObjectURL(new Blob([JSON.stringify(value,null,2)+'\n'],{type:'application/json'}))
}
function update(){
  for(const id of knobs)write(id+'Out',input(id).value+(id==='hold'?' f':id==='energy'?'%':'°'))
  if(takeURL)URL.revokeObjectURL(takeURL)
  link('take').href=takeURL=asData(settings())
  link('take').download='Six-take.json'
}
function reset(){
  const v=index===0?{hold:0,orbit:0,height:0}:showData.alternate
  input('hold').value=String(v.hold)
  input('orbit').value=String(v.orbit)
  input('height').value=String(v.height)
  input('energy').value='100'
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
  const affected=t>=150&&t<=215||shot===5
  if(next==='compare'&&!affected)jump(354)
  else if(next==='draw'&&cover)jump(360)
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
  const include:Level[]|undefined=layer==='all'?undefined:layer==='cast'?['Ama','Oru','Hourbird']:[layer as Level]
  if((layer==='Light'||layer==='Clock')&&pass!=='color'){
    message('Choose Color for the clock and light layers.');return
  }
  if((layer==='Oru'&&t<115)||(layer==='Ama'||layer==='Hourbird')&&shot===2||
     layer==='Clock'&&[2,4,6].includes(shot)){
    message('This layer is outside the shot. Try frame 354.');return
  }
  const data:FrameRecipe={format:'six-reaction-frame/v1',t,edit:settings(),quality:'detailed',pass,include}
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
      const {error,svg,recipe,triangles,contact}=e.data
      if(error){failure(error);return}
      const output=element<HTMLImageElement>('art')
      url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}))
      output.src=url
      try{await output.decode()}catch{failure('The preview could not be decoded.');return}
      if(ticket!==id)return
      const prefix='Six-'+String(t).padStart(4,'0')+'-'+layer+'-'+pass
      link('save').href=url;link('save').download=prefix+'.svg'
      link('params').href=paramsURL=asData(recipe);link('params').download=prefix+'.json'
      display('save',true);display('params',true);display('art',true)
      button('render').disabled=false
      write('result',(triangles?Number(triangles).toLocaleString('en-US')+' figure triangles. ':'')+
        (contact?'Both feet touch the glove.':'The key has three contacts.'))
      message('')
    }
    worker.postMessage({ticket:id,job:data})
  }catch{failure('Use a browser that permits local web workers.')}
}
for(const v of videos){
  v.onloadedmetadata=()=>{if(!rolling&&!cover&&!v.hidden)place(v)}
  v.onended=()=>{if(v===player()){stop();mark(600)}}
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
input('row').onchange=()=>{jump(Math.min(600,Math.max(1,+input('row').value||1)));input('row').value=String(t)}
input('row').onkeydown=e=>{if(e.key==='Enter')input('row').blur()}
button('a').onclick=()=>take(0);button('b').onclick=()=>take(1)
for(const k of ['watch','compare','draw'] as const)button(k).onclick=()=>setMode(k)
for(const b of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-frame]')))b.onclick=()=>jump(Number(b.dataset.frame))
for(const k of knobs)input(k).oninput=()=>{cancel();update()}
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
