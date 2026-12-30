/** The player and the drawing worker share original exposure numbers.
 * Each cut may have its own view, but never owns the animation clock. */
type Point=[number,number]
type Pins={mass:Point,sites:Point[],wrists:Point[]}
type Row={t:number,lens:'wide'|'hands',weight:number,drop:number,fingers:string[],pressure:number[],hands:Pins,wide:Pins}
declare const timeline:Row[],workerSource:string
const select=<T extends HTMLElement=HTMLElement>(name:string)=>document.getElementById(name) as T
const button=(name:string)=>select<HTMLButtonElement>(name)
const input=(name:string)=>select<HTMLInputElement>(name)
const choice=(name:string)=>select<HTMLSelectElement>(name)
const video=select<HTMLVideoElement>('film'),bar=input('scrub')
const guide=input('guide'),trail=input('trail'),overlay=document.getElementById('dots')!,drawing=select<HTMLImageElement>('drawing')
const note=select('message'),share=input('share')
const set=(id:string,s:string)=>{select(id).textContent=s}
const takes={
  film:{path:'The Last Key.mp4',first:1,step:1,count:240},
  wide:{path:'Studio/Wide.mp4',first:1,step:1,count:240},
  hands:{path:'Studio/Hands.mp4',first:56,step:.5,count:300}
}
type Take=keyof typeof takes
const list=[
  [1,'The offer','Oru pinches the brass ring between her thumb and index finger. Ama opens her palm.'],
  [67,'The approach','Ama reaches under the smooth shaft. Her thumb stays clear of the teeth.'],
  [82,'First contact','The shaft meets Ama’s palm. Oru keeps the weight while the fingers curl.'],
  [111,'The grip','Ama closes her thumb over the shaft. Oru starts to release the weight.'],
  [127,'A hesitation','Oru draws back a little. The fingertips stay planted on the key.'],
  [140,'The nod','Ama nods. Both hands still touch the same points on the metal.'],
  [161,'Taking the weight','Ama takes the last of the weight. Her wrist dips under the pull of the ring.'],
  [171,'Letting go','Oru opens her grip. The key stays with Ama as the glove moves away.'],
  [205,'Safe in hand','Ama raises the key to see the dial. Oru’s hand settles back.']
] as const
const beats=[[46,'Offer'],[82,'Touch'],[109,'Curl'],[145,'Nod'],[177,'Release'],[227,'Lift']] as const
let take:Take='film',index=0,desk=false,started=false,lastUrl='',drawId=0,busy=false
let displayed=-1,jump=0,lastFrame=0
let job:{name:string,svg:string,pose:string}|undefined,artist:Worker|undefined
const info=()=>takes[take]
const pose=()=>info().first+index*info().step
const row=()=>timeline[Math.round((pose()-1)*2)]!
const format=(n:number)=>String(Math.floor(n)).padStart(3,'0')+(n%1?'½':'')
const clamp=(v:number)=>Math.max(0,Math.min(info().count-1,Math.round(v)))
const setIndex=(t:number)=>clamp((t-info().first)/info().step)
function cross([x,y]:Point){
  return `<g stroke-width="3.4" stroke="#341b34" transform="translate(${x} ${y})"><circle r="16" fill="#ffd476"/><path d="M-9 0H9M0-9V9"/></g>`
}
function site([x,y]:Point,give:boolean,effort:number){
  return `<circle cx="${x}" cy="${y}" r="${9+6*effort}" stroke="#fffde9" stroke-width="3.2" fill="${give?'#c74123':'#09878a'}" fill-opacity=".92"/>`
}
function trace(view:'wide'|'hands',t:number){
  const last=Math.round((t-1)*2)
  // Stay in the active camera, including at the first frame after a cut.
  const samples=timeline.slice(Math.max(0,last-30),last+1)
  return ['#ff9158','#57f3dc'].map((colour,i)=>{
    const pts=samples.map(q=>q[view].wrists[i]!)
    const [x,y]=pts.at(-1)!
    const path=pts.map(a=>a.join(',')).join(' ')
    return `<g stroke-linecap="round" stroke-linejoin="round" fill="none">
      <polyline points="${path}" stroke="#22152f" stroke-width="9" opacity=".68"/>
      <polyline points="${path}" stroke="${colour}" stroke-width="4.5"/>
      <circle cx="${x}" cy="${y}" r="12" stroke="#fff9e4" stroke-width="3" fill="#22152f"/>
      <circle cx="${x}" cy="${y}" r="7.2" fill="${colour}"/></g>`
  }).join('')
}
function marks(){
  const q=row(),view=take==='film'?q.lens:take,p=q[view]
  overlay.innerHTML=desk||displayed!==index||video.seeking||video.readyState<2?'':(trail.checked?trace(view,q.t):'')+
    (guide.checked?p.sites.map((x,i)=>site(x,q.fingers[i]!.startsWith('bow'),q.pressure[i]!)).join('')+cross(p.mass):'')
}
function timelineAt(t:number){
  const q=row()
  const a=Math.round(100*q.weight)
  const beat=list.filter(([start])=>start<=t).at(-1)!
  set('chapter',beat[1]);set('cue',beat[2])
  set('time',((t-1)/30).toFixed(2)+' s')
  set('give',(100-a)+'%');set('take',a+'%')
  select('load').style.width=a+'%'
  const who=(key:string)=>q.fingers.filter(k=>k.startsWith(key)).map(k=>k.split('-')[1]).join(', ')
  set('glove',who('bow')?'Thumb and index':'Released')
  const bearing=who('barrel')
  set('palm',!bearing?'Approaching':q.fingers.filter(k=>k.startsWith('barrel')).length===6?'Palm and five fingers':bearing[0]!.toUpperCase()+bearing.slice(1))
  set('counter',format(t)+' / 240')
  bar.value=String(index)
  bar.setAttribute('aria-valuetext','Frame '+t)
  for(const b of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-stop]')))b.setAttribute('aria-current',String(Number(b.dataset.stop)===t))
  marks()
}
function alertText(text=''){
  note.hidden=!text;note.textContent=text
}
function playing(){
  if(!video.paused)started=true
  button('start').hidden=desk||started||!note.hidden
  button('play').setAttribute('aria-label',video.paused?'Play':'Pause')
  document.getElementById('state')!.setAttribute('d',video.paused?'M6 3L22 12 6 21Z':'M5 4H10V20H5ZM14 4H19V20H14Z')
}
// Seek targets are available immediately. Paint the markers only after
// the decoder has put that picture on screen. Use presentation time
// during playback so a late decode cannot move dots onto another hand.
function present(k:number){
  if(video.seeking||video.readyState<2)return
  if((video.paused||desk)&&k!==index)return
  if(k===displayed&&k===index)return
  displayed=k
  if(index===k)marks()
  else{index=k;timelineAt(pose())}
}
function observe(){
  if(typeof video.requestVideoFrameCallback!=='function')return
  const source=take
  video.requestVideoFrameCallback((now,metadata)=>{
    if(source===take&&!video.seeking){
      lastFrame=now
      present(clamp(metadata.mediaTime*30))
    }
    observe()
  })
}
function afterSeek(){
  const ticket=jump
  // A seek to the same decoded image may produce no fresh callback.
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(ticket===jump)present(clamp(Math.floor(video.currentTime*30+.0001)))
  }))
}
function refresh(now:number){
  if(!desk&&!video.paused&&now-lastFrame>155)
    present(clamp(Math.floor(video.currentTime*30+.0001)))
  requestAnimationFrame(refresh)
}
function seek(n:number,manual=true){
  if(manual){started=true;video.pause()}
  jump++;displayed=-1;index=clamp(n)
  if(video.readyState>=1)video.currentTime=(index+.112)/30
  timelineAt(pose())
  if(desk)prepare()
  afterSeek();playing()
}
function choose(id:Take,at=pose()){
  const live=!video.paused
  if(desk)closeDesk()
  alertText()
  if(take!==id){
    video.pause()
    take=id
    const m=info()
    if(at<m.first||at>m.first+(m.count-1)*m.step)at=m.first
    bar.max=String(m.count-1)
    video.src=m.path;video.load()
  }
  for(const b of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-take]')))b.setAttribute('aria-pressed',String(take===b.dataset.take))
  select('marks').innerHTML=beats.filter(([t])=>t>=info().first&&setIndex(t)<info().count-1)
    .map(([t])=>`<i style="left:${100*setIndex(t)/(info().count-1)}%"></i>`).join('')
  seek(setIndex(at),false)
  if(live)void video.play().catch(()=>playing())
}
async function toggle(){
  if(desk)closeDesk()
  if(video.paused){
    if(video.ended||index===info().count-1)seek(0)
    try{await video.play()}catch{alertText('Open the local MP4 to play this take.')}
  }else video.pause()
  playing()
}

function stale(){
  job=undefined
  button('save').disabled=true;button('rig').disabled=true
  if(busy){artist?.terminate();artist=undefined;drawId++;busy=false}
  alertText()
  drawing.hidden=true;video.hidden=false
  set('outcome','Choose Redraw to build this pose.')
}
function portion(){
  set('portion',Math.round(Number(share.value))+'%')
}
function prepare(){
  stale()
  set('frameText','Frame '+format(pose()))
  share.disabled=pose()<111||pose()>170
  share.value=String(100*row().weight);share.dataset.changed='no';portion()
  set('adjust',share.disabled?'To vary pressure, choose a frame from 111 to 170.':'Adjust contact pressure at this fixed pose. Playback keeps the original timing.')
}
function showDesk(){
  video.pause();started=true;desk=true
  choice('angle').value=take==='hands'||take==='film'&&row().lens==='hands'?'hands':'wide'
  select('paper').hidden=false;select('watch').hidden=true;marks();prepare();playing()
  redraw()
}
function closeDesk(){
  stale()
  desk=false;select('paper').hidden=true;select('watch').hidden=false
  if(lastUrl){URL.revokeObjectURL(lastUrl);lastUrl=''}
  marks();playing()
}
function redraw(){
  stale()
  const id=++drawId
  const fail=(s:string)=>{busy=false;alertText();set('outcome',s)}
  alertText('Drawing frame '+format(pose())+'…')
  set('outcome','Rebuilding the hand surfaces and checking the grip.')
  try{
    if(!artist){
      const url=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}))
      artist=new Worker(url)
      URL.revokeObjectURL(url)
    }
    busy=true
    artist.onerror=e=>{e.preventDefault();artist?.terminate();artist=undefined;fail('Cannot start the drawing worker here. Open Studio.html in a desktop browser.')}
    artist.onmessage=(event)=>{
      const r=event.data
      if(r.id!==drawId||!desk)return
      if(r.error){fail(r.error);return}
      const url=URL.createObjectURL(new Blob([r.svg],{type:'image/svg+xml'}))
      drawing.onerror=()=>{URL.revokeObjectURL(url);fail('Cannot display the selected SVG.')}
      drawing.onload=()=>{
        if(r.id!==drawId||!desk){URL.revokeObjectURL(url);return}
        if(lastUrl)URL.revokeObjectURL(lastUrl)
        lastUrl=url;busy=false;job=r
        drawing.hidden=false;video.hidden=true;alertText()
        button('save').disabled=false;button('rig').disabled=false
        set('outcome',r.count+' contacts · '+(r.quality==='detailed'?'Detailed':'Standard')+' · Grip checked')
      }
      drawing.src=url
    }
    artist.postMessage({id,t:pose(),view:choice('angle').value,quick:input('quick').checked,pass:choice('pass').value,
      plain:input('plain').checked,share:!share.disabled&&share.dataset.changed==='yes'?Number(share.value)/100:undefined})
  }catch(e){fail(e instanceof Error?e.message:'Cannot initialize the drawing desk.')}
}
function save(kind:'svg'|'pose'){
  if(!job)return
  const link=document.createElement('a')
  const type=kind==='svg'?'image/svg+xml':'application/json'
  const url=URL.createObjectURL(new Blob([job[kind]],{type}))
  link.href=url;link.download=job.name+(kind==='svg'?'.svg':'.json')
  document.body.appendChild(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
for(const [t,title] of beats){
  const b=document.createElement('button')
  b.dataset.stop=String(t)
  b.innerHTML=`<img alt="" src="Studio/${t}.jpg"><b>${format(t)}</b>${title}`
  b.onclick=()=>{
    const wasDesk=desk
    if(take==='hands'&&(t<56||t>205.5))choose('film',t)
    seek(setIndex(t))
    if(wasDesk&&!desk)showDesk()
    else if(desk)redraw()
  }
  select('stops').appendChild(b)
}
for(const b of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-take]')))b.onclick=()=>choose(b.dataset.take as Take)
for(const key of ['prev','next'])button(key).onclick=()=>seek(index+(key==='prev'?-1:1))
bar.oninput=()=>seek(Number(bar.value))
choice('speed').onchange=()=>{video.playbackRate=Number(choice('speed').value)}
button('loop').onclick=()=>{
  video.loop=!video.loop;button('loop').setAttribute('aria-pressed',String(video.loop))
}
button('play').onclick=button('start').onclick=video.onclick=toggle
button('expand').onclick=async()=>{
  const stage=select('stage')
  const ios=(video as HTMLVideoElement&{webkitEnterFullscreen?:()=>void})
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else if(stage.requestFullscreen)await stage.requestFullscreen()
    else if(!desk)ios.webkitEnterFullscreen?.()
  }catch{stage.scrollIntoView({block:'center'})}
}
guide.onchange=trail.onchange=()=>{if(!started)seek(index);marks()}
button('open').onclick=showDesk;button('close').onclick=closeDesk
button('save').onclick=()=>save('svg')
button('rig').onclick=()=>save('pose')
button('redraw').onclick=redraw
for(const key of ['angle','pass','plain','quick'])select(key).onchange=stale
share.oninput=()=>{share.dataset.changed='yes';stale();portion()}
video.onplay=video.onpause=playing
video.onseeking=()=>{displayed=-1;marks()}
video.onseeked=video.onloadeddata=afterSeek
video.onended=()=>{displayed=index=info().count-1;timelineAt(pose());playing()}
video.onloadedmetadata=()=>{
  if(index||video.currentTime>0)video.currentTime=(index+.1)/30
  video.playbackRate=Number(choice('speed').value)
}
video.onerror=()=>{alertText('Keep the films and the Studio folder beside Studio.html.');playing()}
window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&desk){closeDesk();return}
  if((e.target as HTMLElement)?.matches('input,select,button,a')||e.altKey||e.metaKey||e.ctrlKey)return
  if(e.code==='Space'){e.preventDefault();void toggle()}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();seek(index+(e.key==='ArrowLeft'?-1:1))}
})
choose('film',1);observe();requestAnimationFrame(refresh)
