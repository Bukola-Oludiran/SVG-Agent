/** Film playback and a frame-accurate A/B still comparison. A single
 * video owns playback. A worker builds new art without touching film. */
import type {FrameRecipe} from './recipe.mts'
import type {Level} from './scene.mts'
import type {Trail} from './traces.mts'
declare const showData:{pictures:string[],shots:number[],heads:string[],moments:number[],label:string[],
  traces:{main:Trail[],b:Trail[]},alternate:{bank:number,orbit:number,height:number,energy:number}}
declare const workerSource:string
const element=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const input=(id:string)=>element<HTMLInputElement>(id)
const button=(id:string)=>element<HTMLButtonElement>(id)
const link=(id:string)=>element<HTMLAnchorElement>(id)
const videos=[element<HTMLVideoElement>('one'),element<HTMLVideoElement>('two')] as const
const names=['Glove','Gallery','Boots','Canal','Look','Leap','Glass','Ascent','Smile','Gate']
const headlines=showData.heads
const text=[
  'The kingfisher whistles twice and springs from Oru’s glove. Ama still holds the key.',
  'Oru sets the pace through the arcade. The bird looks back to see who will follow.',
  'Each heel takes the weight first. The toe drives the next step as the heel rises.',
  'The tip of the beak catches the water for one frame. Look for the first ring of light.',
  'The path ends. Ama checks Oru’s face. Oru already has her eye on the far side.',
  'Oru jumps first. As the first glass step comes up, Ama throws herself after her.',
  'The next steps rise out of the canal. Each one settles before a boot touches it.',
  'Follow the kingfisher up through the spray. The current climbs beside them.',
  'Ama looks at Oru first. For a moment they run side by side.',
  'The kingfisher banks between the wings of the gate. Beyond it, the river climbs into the sky.'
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
const position=(r:number)=>(r-1)/749*100+'%'
const shotButtons=showData.shots.map((frame,i)=>{
  const b=document.createElement('button')
  b.className='shot';b.innerHTML='<img alt="" src="'+showData.pictures[i]+'"><span>'+pad(i+1)+' / '+String(frame).padStart(3,'0')+'</span><b>'+names[i]+'</b>'
  b.onclick=()=>jump(frame)
  element('shots').append(b)
  const tick=document.createElement('i')
  tick.style.left=position(frame);element('ticks').append(tick)
  return b
})
const moments=showData.moments.map((n,i)=>{
  const b=document.createElement('button')
  b.textContent=String(n).padStart(3,'0')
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
  if(!active)return
  const {marks,focus}=index&&t>=341&&t<=460?showData.traces.b[t-341]!:showData.traces.main[t-1]!
  const colors=['#ff9b58','#48f7eb','#ffea8c']
  const parts:string[]=[]
  for(const {points:q,solid,id} of marks){
    const x=q[q.length-2]!,y=q[q.length-1]!,c=colors[id]!
    if(q.length>2)parts.push('<polyline points="'+q.join(' ')+'" stroke="'+c+'" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="5"/>')
    parts.push('<circle cx="'+x+'" cy="'+y+'" r="'+(solid?15:12)+'" stroke="'+(solid?'white':c)+'" stroke-width="5" fill="'+(solid?c:'#07132688')+'"/>')
  }
  trail.innerHTML=parts.join('')
  write('guide',focus==='hands'?'Follow the wrist and the key. Filled dots show the toes on the glove.':focus==='beak'?'The dot fills as the beak touches water.':'The paths follow the ankles. Filled dots mark contact with the ground.')
}
function mark(r:number){
  t=Math.min(750,Math.max(1,Math.round(r)))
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
    write('number','Shot '+pad(shot+1)+' / 10')
  }
  moments.forEach((b,i)=>b.setAttribute('aria-pressed',String(showData.moments[i]===t)))
  write('delta',shot===5?'The two cameras see the same footfalls.':t>=341&&t<=460?'The arm swing and wing bank ease into and out of the jump.':'Both takes use the same drawings here.')
  write('drawing','Frame '+String(t).padStart(3,'0')+'  /  '+names[shot])
  write('advice',shot===5?'The lens moves around the same jump. The footsteps stay fixed.':
    t>=341&&t<=460?'The swing changes here. Select Flight to move the camera.':'Select Launch, Flight or Landing to adjust the jump.')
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
  if(frame!==t)mark(frame)
  loop=requestAnimationFrame(animate)
}
function play(){
  if(rolling){stop();return}
  if(mode!=='watch')setMode('watch')
  const first=cover
  unmask();cancel();sync();guides()
  const v=player()
  if(v.ended||t===750||first){mark(1);v.currentTime=0}
  rolling=true;write('go','Pause')
  void v.play().catch(e=>{
    if(player()===v&&rolling&&e.name!=='AbortError'){
      stop();message('Open the MP4 beside Studio.html. Keep all files together.')
    }
  })
  animate()
}
function settings(){
  return {format:'six-passage/v1' as const,bank:+input('bank').value,orbit:+input('orbit').value,
    height:+input('height').value,energy:+input('energy').value/100}
}
const knobs=['bank','orbit','height','energy'] as const
function asData(value:unknown){
  return URL.createObjectURL(new Blob([JSON.stringify(value,null,2)+'\n'],{type:'application/json'}))
}
function update(){
  for(const id of knobs)write(id+'Out',input(id).value+(id==='energy'?'%':'°'))
  if(takeURL)URL.revokeObjectURL(takeURL)
  link('take').href=takeURL=asData(settings())
  link('take').download='Passage-take.json'
}
function reset(){
  const v=index===0?{bank:0,orbit:0,height:0,energy:1}:showData.alternate
  input('bank').value=String(v.bank)
  input('orbit').value=String(v.orbit)
  input('height').value=String(v.height)
  input('energy').value=String(Math.round(v.energy*100))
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
  const affected=t>=341&&t<=460
  if(next==='compare'&&!affected)jump(409)
  else if(next==='draw'&&cover)jump(409)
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
  const include:Level[]|undefined=layer==='all'?undefined:layer==='cast'?['Oru','Ama','Kingfisher']:[layer as Level]
  if(['Light','River','Shadows','City'].includes(layer)&&pass!=='color'){
    message('Choose Color for a set or light layer.');return
  }
  if(t<=70&&['Shadows','River'].includes(layer)){
    message('The runners reach the water at frame 71.');return
  }
  if(layer==='Kingfisher'&&[2,4,8].includes(shot)){
    message('The camera is on the runners. Try frame 409.');return
  }
    const data:FrameRecipe={format:'six-passage-frame/v1',t,edit:settings(),quality:'detailed',pass,include}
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
      const prefix='Passage-'+String(t).padStart(4,'0')+'-'+layer+'-'+pass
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
  v.onended=()=>{if(v===player()){stop();mark(750)}}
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
input('row').onchange=()=>{jump(Math.min(750,Math.max(1,+input('row').value||1)));input('row').value=String(t)}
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
