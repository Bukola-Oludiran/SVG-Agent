/** Local playback and pose inspection. Frames in the UI are one-based. */
import type {Row} from './timeline.mts'

declare const timeline:Row[], workerSource:string, toothTimes:number[]
const get=<E extends Element=HTMLElement>(id:string)=>document.getElementById(id)! as unknown as E
const button=(id:string)=>get<HTMLButtonElement>(id)
const input=(id:string)=>get<HTMLInputElement>(id)
const choice=(id:string)=>get<HTMLSelectElement>(id)
const film=get<HTMLVideoElement>('film'),stage=get<HTMLImageElement>('drawing')
const range=input('seek'),number=input('number'),fps=30,last=timeline.length
const cap=(t:number)=>Math.max(1,Math.min(last,Math.round(t)||1))
const pad=(t:number)=>String(t).padStart(3,'0')
const pct=(v:number)=>Math.round(100*v)+'%'
const hide=(name:string,yes=true)=>{get(name).hidden=yes}
const write=(name:string,value:string)=>{get(name).textContent=value}
const attr=(name:string,k:string,value:boolean)=>get(name).setAttribute(k,String(value))
const chapters:[number,string][]=[[25,'Take the key'],[60,'Rise'],[104,'Step'],[179,'Brace'],
  [211,'Insert'],[334,'Wind'],[386,'Six o’clock'],[439,'Hourbird']]
function instruction(t:number):[string,string]{
  if(t<25)return ['Find the grip','Ama holds the shaft in her left hand. Her right thumb moves behind the bow of the key.']
  if(t<37)return ['Share the weight','Three pads close on the bow. The left hand stays beneath the shaft until the new grip takes the load.']
  if(t<55)return ['Lean forward','Her chest travels over her boots. The seat takes less weight before her hips start to rise.']
  if(t<83)return ['Rise from the seat','Both boots carry her now. Watch her knees straighten and the hem of her coat follow her hips.']
  if(t<109)return ['Lead with the heel','Ama turns toward the clock. She shifts onto her right boot so that her left foot can swing clear.']
  if(t<143)return ['Bring the foot through','The left heel lands first. Her right boot rolls through the toe as she frees her left hand.']
  if(t<179)return ['Reach for the ledge','The right hand carries the key alone. Her left hand opens and the fingers extend over the ledge.']
  if(t<205)return ['Brace and align','Her left palm settles on the ledge. The tip of the key lines up with the slot before it slides in.']
  if(t<223)return ['Seat the key','Watch the bit enter the slot. The socket takes the weight while her right hand keeps the bow level.']
  if(t<232)return ['Take up the slack','The key is seated. Ama holds it still for a moment before she turns her wrist.']
  if(t<261)return ['First turn','She turns the key a quarter turn. The little pointer on the barrel advances one tooth with each click.']
  if(t<283)return ['Reset the wrist','Her hand follows the key back. The ratchet holds the spring at six teeth.']
  if(t<306)return ['Second turn','The spring pushes back. Watch the bend in her elbow and the pressure on her left palm.']
  if(t<327)return ['Hold the gain','The drum stays at twelve teeth. The key returns to the start of its arc.']
  if(t<354)return ['One last push','Her shoulders lean into the final turn. The spring resists most just before the last tooth catches.']
  if(t<378)return ['Listen for the tick','The eighteenth tooth releases the escapement. Ama eases her wrist back as the clock starts to run.']
  if(t<395)return ['Six o’clock','The minute hand reaches twelve. Ama draws out the key as the little bird begins to emerge.']
  if(t<420)return ['The hourbird','The key clears the barrel. A folding brass arm carries the bird toward Ama.']
  if(t<473)return ['A little reply','Ama lifts her gaze from the lock to the bird. Her grip relaxes as the wings open.']
  return ['Back in motion','Both boots stay planted. Her chest settles as the clock ticks and the pendulum swings beneath it.']
}
const primary='#62d8ca',peach='#fc9377',brass='#ffc67a'
const dots=input('dots'),trace=input('trace')
function plot(id:'seat'|'pressure',color:string){
  const line=timeline.map((r,i)=>((i*1080)/(last-1)).toFixed(2)+','+(57-50*r[id]).toFixed(1)).join(' ')
  return `<polygon points="0,57 ${line} 1080,57" fill="${color}" opacity=".15"/>
    <polyline points="${line}" fill="none" stroke="${color}" stroke-width="1.6" vector-effect="non-scaling-stroke"/>`
}
get('chart').innerHTML=plot('seat',primary)+plot('pressure',brass)+timeline.map((r,i)=>{
  if(!i||r.lens===timeline[i-1]!.lens)return ''
  return `<path d="M${i*1080/(last-1)} 0v64" stroke="#8590b4" stroke-width="1.2" opacity=".4"/>`
}).join('')
const overlay=get('overlay')
function marks(r:Row){
  const p=r.t
  let art=''
  const path=timeline.slice(Math.max(0,p-16),p).filter(k=>k.lens===r.lens).map(k=>k.wrist.join(',')).join(' ')
  if(trace.checked){
    art+=`<polyline points="${path}" fill="none" stroke="#130e28" stroke-width="11" stroke-linecap="round"/>
      <polyline points="${path}" fill="none" stroke="${peach}" stroke-width="5" stroke-linecap="round"/>
      <circle cx="${r.wrist[0]}" cy="${r.wrist[1]}" r="10" fill="${peach}" stroke="#2c1427" stroke-width="4"/>`
  }
  const pin=([x,y,v]:number[],color:string)=>{
    if(!v||!x||!y||x<0||y<0||x>1920||y>1080)return
    const radius=7+v*11
    art+=`<circle cx="${x}" cy="${y}" r="${radius}" fill="${color}" stroke="#18142e" fill-opacity=".77" stroke-width="4"/>
      <circle cx="${x}" cy="${y}" r="3.5" fill="white"/>`
  }
  if(dots.checked){
    for(const h of r.left)pin(h,primary)
    for(const h of r.right)pin(h,peach)
    r.heel.forEach((h,i)=>pin(h,i<2?primary:peach))
  }
  if(art||overlay.firstChild)overlay.innerHTML=art
}
function weights(bar:string,out:string,values:number[]){
  const root=get(bar),whole=values.reduce((s,v)=>s+v,0)
  const units=values.map(x=>Math.round(x/whole*100))
  const largest=units.indexOf(Math.max(...units))
  units[largest]=units[largest]!+100-units.reduce((s,x)=>s+x,0)
  Array.from(root.children).forEach((v,i)=>{(v as HTMLElement).style.width=100*values[i]!/whole+'%'})
  write(out,units.join(' · ')+'%')
}
function dial(r:Row){
  const prev=timeline[r.t-2]
  const goingBack=prev&&r.angle<prev.angle
  const cue=goingBack?'Returning the wrist':r.t>=353?'Clock running':
    r.pressure>0?'Resistance '+pct(r.pressure):r.teeth?'Spring held':r.insertion===1?'Key in position':'At rest'
  write('sense',cue)
  write('angle',Math.round(r.angle)+'° turn')
  write('count',r.teeth+' of 18')
  const ring=Array.from({length:18},(_,i)=>`<path d="M0 -50v7" transform="rotate(${i*20})" stroke="${i<r.teeth?brass:'#475067'}" stroke-linecap="round" stroke-width="5"/>`).join('')
  get('dial').innerHTML=ring+`<circle r="35" fill="#0f1526" stroke="#424967"/>
    <path d="M-28 0H28M0 -28V28" stroke="#364054" stroke-width="1.25"/>
    <g transform="rotate(${r.angle})" stroke="${brass}"><path d="M-5 8L0 -30L5 8Z" fill="${brass}"/></g>
    <circle r="7" fill="#153141" stroke="${brass}" stroke-width="2"/><circle r="3" fill="${primary}"/>`
}
let t=1,request=0,active=false,redrawing=false
let svg='',recipe='',filename='',imageURL='',worker:Worker|undefined
const frame=()=>timeline[t-1]!
function saveState(allowed:boolean){
  button('save').disabled=button('pose').disabled=!allowed
}
const reframe='SVG Agent redraws the selected frame on this device. The study cameras show the full key.'
function resetDrawing(){
  if(redrawing){worker?.terminate();worker=undefined}
  request++
  redrawing=false
  if(imageURL)URL.revokeObjectURL(imageURL)
  imageURL=recipe=svg=''
  hide('drawing');hide('return')
  saveState(false)
  button('rebuild').disabled=false
  write('outcome',reframe)
}
function enterFilm(){
  if(stage.hidden===false||svg||redrawing)resetDrawing()
  if(!active){active=true;hide('watch')}
}
const stops=chapters.map(([n,label])=>{
  const b=document.createElement('button')
  b.innerHTML=`<img alt="" src="Studio/${pad(n)}.jpg"><strong>${label}</strong><small>Frame ${pad(n)}</small>`
  b.onclick=()=>{showOptions(false);jump(n)}
  get('stops').appendChild(b)
  return b
})
function display(newFrame:number){
  t=cap(newFrame)
  const r=frame()
  const name='Frame '+pad(t)
  const [title,note]=instruction(t)
  if(document.activeElement!==number||film.paused)number.value=String(t)
  range.value=String(t)
  write('stamp',name)
  write('target',name+'   /   '+r.lens)
  write('hint',r.pressure>0?'Draw at 0% and 100% to compare her shoulders and supporting palm.':'Select Last turn to inspect the effect of spring resistance.')
  write('beat',title)
  write('note',note)
  write('time','00:'+String(t===last?18:Math.floor((t-1)/fps)).padStart(2,'0'))
  dial(r)
  weights('toolbar','bearing',[...r.tool,r.insertion])
  weights('bodybar','balance',[...r.foot,r.seat,r.brace])
  const partition=[1,37,83,143,196,232,364,395]
  stops.forEach((el,i)=>el.setAttribute('aria-current',String(t>=partition[i]!&&t<(partition[i+1]??last+1))))
  marks(r)
}
// Some WebKit decoders accept a seek immediately after pause but
// continue showing the old frame. Verify the displayed timestamp.
// Reissue only a missed seek, still inside the requested frame.
// A new request, playback or a manual scrub cancels the retry.
function pausedSeek(media:HTMLVideoElement){
  let ticket=0,callback=0
  const canReport=typeof media.requestVideoFrameCallback==='function'
  function cancel(){
    ticket++
    if(callback&&canReport)media.cancelVideoFrameCallback(callback)
    callback=0
  }
  media.addEventListener('play',()=>{if(!media.paused)cancel()})
  function to(index:number){
    cancel()
    media.pause()
    const id=ticket
    let target=0
    const offsets=[.35,.68,.16]
    function verify(){
      callback=media.requestVideoFrameCallback((_,data)=>{
        callback=0
        if(id!==ticket)return
        if(Math.round(data.mediaTime*fps)===index)cancel()
        else verify()
      })
    }
    function seek(attempt:number){
      if(id!==ticket)return
      target=(index+offsets[attempt]!)/fps
      media.currentTime=target
      if(!canReport)return
      const deadline=performance.now()+2400
      function check(){
        if(ticket!==id)return
        if(!media.paused || Math.abs(media.currentTime-target)>.002 || performance.now()>deadline){cancel();return}
        if(media.seeking || media.readyState<2){window.setTimeout(check,48);return}
        if(attempt+1<offsets.length)seek(attempt+1)
        else cancel()
      }
      window.setTimeout(check,attempt?165:96)
    }
    if(canReport)verify()
    seek(0)
  }
  return {to,cancel}
}
const mainSeek=pausedSeek(film)
function jump(index:number){
  enterFilm()
  film.pause()
  const n=cap(index)
  // Aim inside the display interval, clear of decoder rounding at a cut.
  mainSeek.to(n-1)
  display(n)
}
function sync(){
  if(film.paused||film.seeking)return
  const n=cap(1+Math.floor(film.currentTime*fps+.0001))
  if(n!==t)display(n)
}
let tick=0
function loop(){
  sync()
  if(!film.paused)tick=requestAnimationFrame(loop)
}
function playing(on:boolean){
  cancelAnimationFrame(tick)
  get('play').querySelector('path')!.setAttribute('d',on?'M5 4H10V20H5ZM14 4H19V20H14Z':'M6 3L21 12L6 21Z')
  get('play').setAttribute('aria-label',on?'Pause':'Play')
  if(on)loop()
}
function toggle(){
  if(!active)display(1)
  enterFilm()
  if(film.paused){
    if(film.ended||t===last){film.currentTime=0;display(1)}
    film.play().catch(e=>{if(e.name!=='AbortError')hide('notice',false)})
  }else{
    sync()
    film.pause()
  }
}
film.onplay=()=>{enterFilm();playing(true)}
film.onpause=()=>playing(false)
film.ontimeupdate=sync
film.onended=()=>{playing(false);display(last)}
film.onerror=()=>hide('notice',false)
if(film.error)hide('notice',false)
film.onclick=button('watch').onclick=button('play').onclick=toggle
button('return').onclick=()=>{resetDrawing();jump(t)}
button('prev').onclick=()=>jump(t-1)
button('next').onclick=()=>jump(t+1)
range.oninput=()=>jump(range.valueAsNumber)
number.onfocus=()=>{sync();film.pause()}
number.onchange=()=>jump(number.valueAsNumber||t)
number.onkeydown=e=>{if(e.key==='Enter'){jump(number.valueAsNumber||t);number.blur()}}
choice('speed').onchange=()=>{film.playbackRate=Number(choice('speed').value)}
function updateSound(){
  attr('mute','aria-pressed',film.muted)
  write('mute',film.muted?'Sound off':'Sound on')
}
button('mute').onclick=()=>{film.muted=!film.muted;updateSound()}
film.onvolumechange=updateSound
const viewer=document.querySelector<HTMLElement>('.viewer')!
if(!viewer.requestFullscreen||!document.fullscreenEnabled)hide('full')
button('full').onclick=async()=>{
  if(document.fullscreenElement)await document.exitFullscreen()
  else await viewer.requestFullscreen()
}
document.addEventListener('fullscreenchange',()=>get('full').setAttribute('aria-label',document.fullscreenElement?'Exit full screen':'Full screen'))
const closeup=get<HTMLDialogElement>('turns')
document.addEventListener('keydown',e=>{
  if(closeup.open)return
  if(e.metaKey||e.ctrlKey||e.altKey||e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();jump(t+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?10:1))}
  if(e.code==='Space'&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();toggle()}
  if(e.key==='Escape'&&(!stage.hidden||redrawing))jump(t)
})
dots.onchange=trace.onchange=()=>{if(!active)jump(t);else marks(frame())}
function showOptions(yes:boolean){
  if(yes){sync();film.pause()}
  else if(!stage.hidden||redrawing)jump(t)
  hide('measure',yes);hide('options',!yes)
  attr('read','aria-pressed',!yes);attr('edit','aria-pressed',yes)
}
button('read').onclick=()=>showOptions(false)
button('edit').onclick=()=>showOptions(true)
const camera=choice('camera'),pass=choice('pass'),yaw=input('yaw'),height=input('height'),force=input('effort'),fast=input('fast')
function adjust(){
  if(!stage.hidden||redrawing)jump(t)
  hide('free',!['study','grip'].includes(camera.value))
  write('yawOut',yaw.value+'°')
  write('heightOut',height.value+'°')
  write('force',force.value+'%')
  write('rebuild',fast.checked?'Draw a preview':'Draw in detail')
}
for(const control of [camera,pass,yaw,height,force,fast])control.oninput=adjust
function fail(text:string){
  resetDrawing()
  write('outcome',text)
}
type Answer={id:number,error?:string,triangles:number,count:number,recipe:string,svg:string,name:string}
function getWorker(){
  if(worker)return worker
  const resource=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}))
  worker=new Worker(resource)
  URL.revokeObjectURL(resource)
  worker.onerror=()=>{
    worker?.terminate();worker=undefined
    fail('The drawing engine could not start. Open this page in a browser that allows local workers.')
  }
  worker.onmessage=({data}:MessageEvent<Answer>)=>{
    if(data.id!==request)return
    if(data.error){fail(data.error);return}
    svg=data.svg
    recipe=data.recipe
    filename=data.name
    imageURL=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}))
    stage.onload=()=>{
      if(data.id!==request)return
      redrawing=false
      button('rebuild').disabled=false
      hide('drawing',false);hide('return',false)
      saveState(true)
      write('outcome','Frame '+pad(t)+'  ·  '+data.triangles.toLocaleString('en-US')+' triangles  ·  '+data.count+' hand contacts')
    }
    stage.onerror=()=>{if(data.id===request)fail('Could not display the SVG. Try the quick preview.')}
    stage.src=imageURL
  }
  return worker
}
function draw(){
  if(!active)jump(t)
  sync();film.pause();enterFilm()
  resetDrawing()
  redrawing=true
  button('rebuild').disabled=true
  write('outcome','Drawing frame '+pad(t)+'…')
  try{
    getWorker().postMessage({id:request,t,shot:camera.value,pass:pass.value,azimuth:yaw.valueAsNumber,
      elevation:height.valueAsNumber,effort:force.valueAsNumber/100,fast:fast.checked})
  }catch{
    fail('This browser does not allow a local drawing worker. Try a different browser or use the source files.')
  }
}
button('rebuild').onclick=draw
function preset(n:number,shot:string,angle:number,elevation:number){
  jump(n);camera.value=shot;pass.value='color'
  yaw.value=String(angle);height.value=String(elevation)
  force.value='100';fast.checked=false
  adjust();draw()
}
button('side').onclick=()=>preset(104,'study',-3,5)
button('other').onclick=()=>preset(240,'grip',166,18)
button('turn').onclick=()=>{
  jump(334);camera.value='film';pass.value='color';fast.checked=false
  adjust();draw()
}
function download(pose:boolean){
  if(!svg||!recipe)return
  const link=document.createElement('a')
  const data=new Blob([pose?recipe:svg],{type:pose?'application/json':'image/svg+xml'})
  const url=URL.createObjectURL(data)
  link.href=url
  link.download=filename+(pose?'.json':'.svg')
  document.body.append(link)
  link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
button('save').onclick=()=>download(false)
button('pose').onclick=()=>download(true)
// The poster is the exact winding exposure. Playback starts at the beginning.
display(334)
adjust()
updateSound()

// The continuous shot has two new drawings per film interval.
// Keep its frame clock separate. Only Find in film changes the main view.
if(toothTimes.length===18 && typeof closeup.showModal==='function'){
 const detail=get<HTMLVideoElement>('detail')
 const closeSeek=pausedSeek(detail)
 const moments=Array.from(closeup.querySelectorAll<HTMLButtonElement>('[data-at]'))
 const start=194,count=420
 const index=()=>Math.min(count-1,Math.max(0,Math.floor(detail.currentTime*fps+.0001)))
 let timer=0
 let pending:number|undefined
 let seen=-1
 const now=()=>pending??index()
 function update(){
   const i=now()
   if(i===seen)return
   seen=i
   const source=start+i/2
   const id=source<232?0:source<283?1:source<327?2:source<378?3:4
   const teeth=toothTimes.filter(t=>t<=source+1e-7).length
   const label=source<205?'Line up the key':source<223?'Insert the key':source<232?'Key seated':
     source<260?'First turn':source<283?'Ratchet holds':source<305?'Second turn':source<327?'Ratchet holds':
     source<353?'Last turn':source<378?'Clock running':source<399?'Withdraw the key':'Key clear'
   write('phase',label)
   write('index','Tooth '+teeth+' of 18  ·  Frame '+source)
   button('earlier').disabled=i===0
   button('later').disabled=i===count-1
   for(let j=0;j<moments.length;j++)moments[j]!.setAttribute('aria-current',String(j===id))
 }
 function refresh(){
   update()
   if(!detail.paused&&closeup.open)timer=requestAnimationFrame(refresh)
 }
 function stop(){
   cancelAnimationFrame(timer)
   timer=0
 }
 function locate(i:number){
   detail.pause()
   stop()
   pending=Math.min(count-1,Math.max(0,i))
   closeSeek.to(pending)
   update()
 }
 function toggleDetail(){
   if(!detail.paused){detail.pause();return}
   if(now()===count-1){pending=undefined;detail.currentTime=0}
   detail.play().catch(e=>{if(e.name!=='AbortError' && e.name!=='NotAllowedError')hide('detailMissing',false)})
 }
 hide('cadence')
 hide('inspect',false)
 button('inspect').onclick=()=>{
   sync()
   film.pause()
   detail.muted=film.muted
   if(!detail.hasAttribute('src')||detail.error)detail.src='Three Turns.mp4'
   hide('detailMissing')
   closeup.showModal()
   pending=undefined
   detail.currentTime=0
   update()
   toggleDetail()
 }
 detail.onerror=()=>hide('detailMissing',false)
 detail.onplay=()=>{stop();pending=undefined;refresh()}
 detail.onpause=()=>{stop();update()}
 detail.onseeked=()=>{pending=undefined;update()}
 detail.ontimeupdate=update
 detail.onended=()=>{stop();update()}
 button('exit').onclick=()=>closeup.close()
 closeup.onclose=()=>{closeSeek.cancel();detail.pause();stop()}
 button('earlier').onclick=()=>locate(now()-1)
 button('later').onclick=()=>locate(now()+1)
 button('relate').onclick=()=>{
   detail.pause()
   const selected=Math.round(start+now()/2)
   closeup.close()
   showOptions(false)
   jump(selected)
   if(viewer.getBoundingClientRect().top<0)viewer.scrollIntoView({block:'center'})
 }
 for(const b of moments)b.onclick=()=>locate((Number(b.dataset.at)-start)*2)
 closeup.addEventListener('keydown',e=>{
   if(e.metaKey||e.ctrlKey||e.altKey)return
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
     e.preventDefault()
     locate(now()+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?10:1))
   }else if(e.code==='Space'&&!(e.target instanceof HTMLButtonElement)){
     e.preventDefault()
     toggleDetail()
   }
 })
}
