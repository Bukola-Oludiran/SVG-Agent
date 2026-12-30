/** All rendering and downloads are local. Only the panel image is
 * replaced. A long detailed exposure never blocks the film controls. */
declare const workerSource:string
const el=<T extends HTMLElement=HTMLElement>(name:string)=>document.getElementById(name)! as T
const input=(name:string)=>el<HTMLInputElement>(name)
const btn=(name:string)=>el<HTMLButtonElement>(name)
const select=(name:string)=>el<HTMLSelectElement>(name)
const all=(selector:string)=>Array.from(document.querySelectorAll<HTMLButtonElement>(selector))
const pressed=(b:HTMLButtonElement,v:boolean)=>b.setAttribute('aria-pressed',String(v))
const movie=el<HTMLVideoElement>('movie')
const frameNo=()=>Math.min(480,1+Math.floor(movie.currentTime*30+.0001))
const id=(n:number)=>String(n).padStart(3,'0')
const beats=[1,79,166,262,338,421]
const names=['The glance','Front','Profile','Back','Return','The smile']
const message=el('message')
let tab='film',actor='oru',shot=false
function show(t:string){
  tab=t
  for(const b of all('[data-show]')){
    const here=b.dataset.show===t
    pressed(b,here)
    el(b.dataset.show!).hidden=!here
  }
  if(t!=='film')movie.pause()
  if(t==='desk')redraw()
  window.scrollTo(0,0)
}
for(const b of all('[data-show]'))b.onclick=()=>show(b.dataset.show!)
function seek(n:number){
  movie.pause()
  movie.currentTime=(Math.min(480,Math.max(1,n))-.72)/30
  clock()
}
for(const [k,n] of beats.entries()){
  const b=document.createElement('button')
  b.innerHTML=`<img src="Studio/${n}.jpg" alt=""><span>${id(n)} · ${names[k]}</span>`
  b.onclick=()=>seek(n)
  el('beats').append(b)
}
const poses=all('#beats button')
function clock(){
  const n=frameNo()
  el('stamp').textContent=id(n)+' / 480'
  poses.forEach((button,i)=>button.classList.toggle('active',n>=beats[i]!&&n<(beats[i+1]??481)))
}
let raf=0
function tick(){
  cancelAnimationFrame(raf);clock()
  if(!movie.paused)raf=requestAnimationFrame(tick)
}
movie.addEventListener('playing',tick)
movie.addEventListener('seeked',clock)
movie.addEventListener('timeupdate',clock)
el('next').onclick=()=>seek(frameNo()+1)
el('back').onclick=()=>seek(frameNo()-1)
const res=select('res'),rate=select('rate')
rate.onchange=()=>movie.playbackRate=+rate.value
let switching=false,restoreTime=0,resume=false
function change(s:string,play=switching?resume:!movie.paused){
  // Some browsers autoplay again on src changes. A paused frame must
  // stay paused and keep the exact exposure when resolution changes.
  if(!switching)restoreTime=Number.isFinite(movie.currentTime)?(frameNo()-.72)/30:0
  resume=play;switching=true
  movie.autoplay=false
  res.value=s
  movie.onloadedmetadata=()=>{
    movie.onloadedmetadata=null
    movie.currentTime=restoreTime
    movie.playbackRate=+rate.value
    switching=false
    if(resume)void movie.play().catch(()=>{})
    else movie.pause()
  }
  movie.pause()
  movie.src=s
  movie.load()
}
res.onchange=()=>{message.textContent='';change(res.value)}
function fallback(play:boolean){
  if(res.selectedIndex!==1){
    message.textContent='Switched to the smaller movie for playback.'
    change(res.options[1]!.value,play)
  }else message.textContent='Open One Turn.mp4 in a local video player. Keep the Studio folder beside this page.'
}
movie.addEventListener('error',()=>fallback(switching?resume:!movie.paused))
let stalled=0
setInterval(()=>{
  if(movie.paused||switching||movie.ended||document.hidden||movie.readyState>=3){stalled=0;return}
  if(++stalled===5)fallback(true)
},800)
if(matchMedia('(prefers-reduced-motion: reduce)').matches){movie.autoplay=false;movie.pause()}
clock()

let worker:Worker|undefined,drawing:{svg:string,source:string,stem:string}|undefined
const out=el('progress')
let busy=false,queued=false,printing=false,waiting=0,seq=0
function save(source:string,name:string,kind='image/svg+xml'){
  const url=URL.createObjectURL(new Blob([source],{type:kind}))
  const link=document.createElement('a')
  link.href=url;link.download=name;document.body.append(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
function ready(done:boolean){
  btn('save').disabled=btn('recipe').disabled=!done
  btn('print').disabled=busy||printing
}
function fail(msg:string){
  worker?.terminate();worker=undefined
  busy=printing=queued=false
  ready(false);out.textContent='Try again'
  if(tab==='film')message.textContent=msg
  else el('drag').textContent=msg
  btn('print').textContent='Save frame SVG'
}
let lastImage=''
function ensure(){
  if(worker)return worker
  const url=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}))
  const w=new Worker(url)
  URL.revokeObjectURL(url)
  w.onmessage=e=>{
    busy=false
    const r=e.data
    if(r.error){fail(r.error);return}
    if(r.print){
      save(r.svg,r.stem+'.svg');printing=false;btn('print').textContent='Save frame SVG'
      message.textContent='Saved the complete frame as an editable SVG.'
      ready(!!drawing)
    }else if(r.id===seq){
      drawing=r
      const img=new Image()
      const url=URL.createObjectURL(new Blob([r.svg],{type:'image/svg+xml'}))
      img.alt=(actor==='oru'?'Oru':'Ama')+' · '+select('pass').selectedOptions[0]!.text
      img.onload=()=>{
        if(r.id!==seq){URL.revokeObjectURL(url);return}
        el('surface').replaceChildren(img)
        if(lastImage)URL.revokeObjectURL(lastImage)
        lastImage=url
        out.textContent=select('quality').value
        ready(true)
      }
      img.onerror=()=>fail('Unable to display this drawing')
      img.src=url
    }else ready(false)
    if(queued)pump()
  }
  w.onerror=e=>fail(e.message||'Allow local workers in your browser.')
  worker=w
  return w
}
const number=(s:string)=>+input(s).value
function pump(){
  if(busy){queued=true;return}
  queued=false
  if(!printing&&tab!=='desk'){ready(!!drawing);return}
  busy=true
  ready(false)
  const frame=printing?frameNo():number('exposure')
  try{
    ensure().postMessage({id:seq,print:printing,shot,frame,name:actor,yaw:number('yaw'),elevation:number('elevation'),
      blink:number('blink')/100,mouth:number('mouth')/100,gaze:number('gaze')/100,
      pass:select('pass').value,quality:select('quality').value,full:input('full').checked})
  }catch(e){fail(String(e))}
}
function redraw(){
  seq++
  ready(false)
  clearTimeout(waiting)
  el('camera').hidden=shot;el('shot').hidden=!shot
  for(const b of all('[data-input]'))pressed(b,b.dataset.input===(shot?'shot':'camera'))
  for(const b of all('[data-actor]'))pressed(b,b.dataset.actor===actor)
  for(const b of all('[data-angle]'))b.classList.toggle('chosen',Number(b.dataset.angle)===number('yaw'))
  const a=number('yaw'),n=number('exposure')
  el('degrees').textContent=a+'°';el('alt').textContent=number('elevation')+'°'
  el('counter').textContent=id(n)+' / 480'
  el('lid').textContent=number('blink')+'%'
  el('lip').textContent=number('mouth')+'%'
  el('look').textContent=String(number('gaze'))
  el('what').textContent=actor+' / '+(shot?'F'+id(n):a+'°')+' / '+select('pass').selectedOptions[0]!.text
  el('scale').textContent=input('full').checked?'Full figure':'Head and shoulders'
  el('drag').textContent=shot?'Drag to scrub':'Drag to turn'
  out.textContent='Drawing…'
  waiting=window.setTimeout(pump,32)
}
for(const k of ['yaw','elevation','blink','mouth','gaze','exposure','full'])input(k).oninput=redraw
for(const k of ['quality','pass'])select(k).onchange=redraw
for(const b of all('[data-angle]'))b.onclick=()=>{input('yaw').value=b.dataset.angle!;redraw()}
for(const b of all('[data-actor]'))b.onclick=()=>{actor=b.dataset.actor!;redraw()}
for(const b of all('[data-input]'))b.onclick=()=>{shot=b.dataset.input==='shot';redraw()}
function reset(){
  shot=false
  for(const k of ['yaw','elevation','blink','mouth','gaze'])input(k).value=input(k).defaultValue
  select('quality').selectedIndex=select('pass').selectedIndex=0
  input('full').checked=false
}
el('reset').onclick=()=>{reset();redraw()}
el('try').onclick=()=>{actor='oru';reset();show('desk')}
el('inspect').onclick=()=>{
  movie.pause();input('exposure').value=String(frameNo());shot=true;input('full').checked=false
  select('quality').value='detailed';select('pass').value='color';show('desk')
}
el('toFilm').onclick=()=>{show('film');seek(number('exposure'))}
el('print').onclick=()=>{
  clearTimeout(waiting);movie.pause();printing=true;message.textContent=''
  btn('print').textContent='Drawing…';pump()
}
el('save').onclick=()=>{if(drawing)save(drawing.svg,drawing.stem+'.svg')}
el('recipe').onclick=()=>{if(drawing)save(drawing.source,drawing.stem+'.json','application/json')}
function offset(d:number){
  if(tab==='film'){seek(frameNo()+d);return}
  const slider=input(shot?'exposure':'yaw')
  slider.value=String(+slider.value+d)
  redraw()
}
el('prevF').onclick=()=>offset(-1);el('nextF').onclick=()=>offset(1)
let drag:{x:number,start:number}|undefined
const surface=el('surface')
surface.onpointerdown=e=>{
  if(e.button!==0)return
  surface.setPointerCapture(e.pointerId);drag={x:e.clientX,start:number(shot?'exposure':'yaw')}
}
surface.onpointermove=e=>{
  if(!drag)return
  const q=drag.start+Math.round((e.clientX-drag.x)/surface.clientWidth*(shot?480:335))
  input(shot?'exposure':'yaw').value=String(shot?q:((q+180)%360+360)%360-180)
  redraw()
}
surface.onlostpointercapture=()=>{drag=undefined}
document.addEventListener('keydown',e=>{
  if(e.shiftKey||e.metaKey||e.ctrlKey||e.altKey||tab==='checks'||(e.target as HTMLElement)?.matches('select,input,video'))return
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();offset(e.key==='ArrowLeft'?-1:1)}
})
