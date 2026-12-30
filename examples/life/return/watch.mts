import cuts from './Edit.json'
import type {chart as sceneChart} from './chart.mts'
type Role='oru'|'ama'
type Lens='river'|'tower'|'close'
type View='river'|'tower'|'both'|'cut'
type Guide=ReturnType<typeof sceneChart>[number]
type P=[number,number]
declare const chart:Record<Role,Guide[]>
const id=<T extends HTMLElement=HTMLElement>(name:string)=>document.getElementById(name) as T
const video=id<HTMLVideoElement>('movie'),both=id<HTMLCanvasElement>('wide')
const stage=id('stage'),bar=id<HTMLInputElement>('pos'),overlay=document.getElementById('overlay')!
const isWide=matchMedia('(min-width:840px) and (min-aspect-ratio:1/1)')
const b=(q:string)=>Array.from(document.querySelectorAll<HTMLButtonElement>(q))
const buttons=b('#views button')
const cast=b('#role button')
const icon=(path:string)=>'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="'+path+'"/></svg>'
const play=icon('M6 3V21L21 12Z'),pause=icon('M5 3H10V21H5ZM14 3H19V21H14Z')
const speed=id<HTMLSelectElement>('speed')
const beats=[1,36,55,117,125,148,209,234]
const labels=['Offer','Sharing','Release','Stride','Stop','Turn','Wait','Touch']
const pad=(n:number)=>String(n).padStart(3,'0')
const name=(k:string)=>k.charAt(0).toUpperCase()+k.slice(1)
const bound=(n:number)=>Math.min(240,Math.max(1,Math.round(n)||1))
const query=new URLSearchParams(location.search)
let role:Role=query.get('carrier')==='ama'?'ama':'oru',view:View='river',guide=false
let frame=bound(Number(query.get('frame'))),generation=0,source='',needsPlay=false,loaded=false,request=0,painted=-1
const context=both.getContext('2d',{alpha:false})!
const shot=(n:number)=>cuts.findIndex(c=>n>=c.first&&n<=c.last)
const lens=(t:number):Lens=>view==='cut'?cuts[shot(t)]!.view as Lens:view==='tower'?'tower':'river'
const air='Airborne'
const glyph={offer:'Offer',close:'Close',share:'Share',unload:'Unload',withdraw:'Release',carry:'Carry'}
const position=(t:number)=>(Math.min(t-.65,239.38))/30
const nearest=()=>bound(1+Math.floor(video.currentTime*30+.00001))

id('ahead').innerHTML=icon('M4 4V20L16 12ZM17 4H20V20H17Z')
id('back').innerHTML=icon('M20 4V20L8 12ZM4 4H7V20H4Z')
id('teeth').innerHTML=Array.from({length:41},(_,k)=>'<path transform="rotate('+4.5*k+')" d="M-104 0H-'+(k%5?100:97)+'" stroke="'+(k%5?'#587383':'#abc4c8')+'" stroke-width="'+(k%5?1:1.6)+'"/>').join('')
const steps=beats.map((n,i)=>{
 const btn=document.createElement('button')
 btn.innerHTML='<span class="caps">'+pad(n)+'</span><span>'+labels[i]+'</span>'
 btn.onclick=()=>seek(n)
 btn.dataset.row=String(n)
 id('beats').append(btn)
 return btn
})
id('ticks').innerHTML=beats.slice(1).map(t=>'<i style="left:'+100*(t-1)/239+'%"></i>').join('')
// Exact control points overlay the matching plate, including occluded points.
function pins(c:Lens,n:number,transform:string){
 const here=chart[role][n-1]![c]!
 let out='<g transform="'+transform+'" clip-path="url(#crop)">'
 const ink='#0c1426'
 function dot([x,y]:P,col:string,r:number,ring=false){
   out+='<circle cx="'+x+'" cy="'+y+'" r="'+r+'" stroke="'+ink+'" stroke-width="8" fill="'+(ring?'none':col)+'"/>'
   out+='<circle cx="'+x+'" cy="'+y+'" r="'+r+'" stroke="'+col+'" stroke-width="4.5" fill="none"/>'
 }
 function line(list:P[],color:string){
   if(list.length<2)return
   const path='M'+list.map(p=>p.join(' ')).join('L')
   out+='<path fill="none" stroke="'+ink+'" stroke-width="7" d="'+path+'"/><path stroke="'+color+'" stroke-width="3.6" fill="none" d="'+path+'"/>'
 }
 for(const [i,actor] of here.cast.entries()){
   const col=(role==='oru')===(i===0)?'#ff9875':'#73ffe1'
   const tail:P[]=[]
   for(let t=Math.max(1,n-10);t<=n;t++)if(view!=='cut'||shot(n)===shot(t))tail.push(chart[role][t-1]![c]!.cast[i]!.hand)
   line(tail,col)
   dot(actor.hand,col,14,true)
   for(const p of actor.pads)dot(p,col,5.8)
   for(const foot of actor.foot){
     line(foot,col)
     for(const p of foot)dot(p,col,8)
   }
 }
 if(here.touch){
   out+='<path transform="translate('+here.touch.join(' ')+')" d="M0 -29L6 -6L29 0L6 6L0 29L-6 6L-29 0L-6 -6Z" fill="#fffce5" stroke="'+ink+'" stroke-width="3"/>'
 }
 return out+'</g>'
}
function composite(){
 const stacked=view==='both',wide=stacked&&isWide.matches
 const width=wide?3840:1920,height=stacked&&!wide?2160:1080
 if(stacked&&video.readyState>=2){
   if(wide){
     both.hidden=false
     video.style.opacity='0'
     context.drawImage(video,0,0,1920,1080,0,0,1920,1080)
     context.drawImage(video,0,1080,1920,1080,1920,0,1920,1080)
   }else{
     both.hidden=true
     video.style.opacity='1'
   }
 }else if(!stacked)video.style.opacity='1'
 overlay.setAttribute('viewBox','0 0 '+width+' '+height)
 const rebase=wide?'translate(1920 0)':'translate(0 1080)'
 overlay.innerHTML=guide?'<defs><clipPath id="crop"><path d="M0 0H1920V1080H0Z"/></clipPath></defs>'+
   (stacked?pins('river',frame,'translate(0 0)')+pins('tower',frame,rebase):pins(lens(frame),frame,'translate(0 0)')):''
}
function sync(n:number,force=false){
 n=bound(n)
 if(n===painted&&!force)return
 painted=frame=n
 bar.value=String(n)
 bar.style.setProperty('--pct',100*(n-1)/239+'%')
 id('ticket').textContent=pad(n)
 id('clock').querySelector('strong')!.textContent=pad(n)
 const row=chart[role][n-1]!,v=row.river
 const pads=v.cast.reduce((m,a)=>m+a.pads.length,0)
 const feet=v.cast[0]!.foot.filter(p=>p.length).length
 const support=feet===2?'2 boots down':feet===1?'1 boot down':air
 id('progressText').textContent=v.touch?'Fingertip contact':pads+' loaded pads · '+support
 id('loadName').textContent=name(role)
 id('percent').textContent=row.load+'%'
 id('loadbar').setAttribute('stroke-dasharray',String(2.85885*row.load)+' 300')
 id('needle').setAttribute('transform','rotate('+row.load*1.8+')')
 id('iris').textContent=row.opening+'%'
 id('phase').textContent=glyph[row.state as keyof typeof glyph]??name(row.state)
 id<HTMLAnchorElement>('drawlink').href='Make a take.html?camera='+lens(n)+'&frame='+n+'&carrier='+role
 steps.forEach((v,j)=>v.setAttribute('aria-current',n>=+v.dataset.row!&&n<+(steps[j+1]?.dataset.row??241)?'step':'false'))
 composite()
}
function state(){
 const active=!video.paused&&!video.ended
 id('veil').hidden=active||(!video.ended&&frame!==1)||!id('warning').hidden
 id('veil').innerHTML=play
 id('play').innerHTML=active?pause:play
 id('play').setAttribute('aria-label',active?'Pause':'Play')
}
function tick(){
 if(video.paused||video.ended||!loaded)return
 if(!video.seeking)sync(nearest())
 request=requestAnimationFrame(tick)
}
function to(t:number){
 if(video.readyState>0)video.currentTime=position(bound(t))
 sync(t,true)
}
function seek(t:number){
 needsPlay=false;video.pause();to(t);state()
}
async function run(){
 try{await video.play()}catch(e){if((e as Error).name!=='AbortError'){needsPlay=false;state()}}
}
function toggle(){
 if(!video.paused){needsPlay=false;video.pause();return}
 if(video.ended||frame===240)to(1)
 needsPlay=true
 void run()
}
function setView(q:View,who=role){
 const playerWasMoving=!video.paused&&!video.ended
 const n=frame
 if(q==='cut')who='oru'
 view=q;role=who
 stage.className='screen '+q
 id('deck').classList.toggle('double',q==='both')
 for(const k of buttons)k.setAttribute('aria-pressed',String(k.dataset.view===q))
 for(const k of cast)k.setAttribute('aria-pressed',String(k.dataset.actor===role))
 id('casting').textContent=name(role)+' receives the key from '+(role==='oru'?'Ama.':'Oru.')+(q==='cut'?' The cut follows Oru.':'')
 const file=view==='cut'?'The Return Trip.mp4':role==='oru'?'Both angles.mp4':'Studio/Ama.mp4'
 if(source!==file){
   const g=++generation
   needsPlay=playerWasMoving||needsPlay
   cancelAnimationFrame(request)
   loaded=false;source=file;id('warning').hidden=true
   video.pause()
   video.onloadedmetadata=()=>{
     if(g!==generation)return
     video.playbackRate=Number(speed.value)
     if(frame>1)video.currentTime=position(frame)
   }
   video.onloadeddata=()=>{
     if(g!==generation)return
     loaded=true;sync(frame,true);state()
     if(needsPlay)void run()
   }
   video.src=file
   video.load()
 }
 sync(n,true);state()
}
video.onplay=()=>{state();cancelAnimationFrame(request);request=requestAnimationFrame(tick)}
video.onplaying=()=>{loaded=true;state();cancelAnimationFrame(request);request=requestAnimationFrame(tick)}
video.onpause=()=>{cancelAnimationFrame(request);if(!video.seeking&&loaded)sync(nearest());state()}
video.onended=()=>{needsPlay=false;sync(240,true);state()}
video.onseeked=()=>{sync(nearest(),true);state()}
video.onerror=()=>{if(video.error?.code!==1){id('warning').hidden=false;state()}}
stage.onclick=toggle
id('play').onclick=toggle
id('ahead').onclick=()=>seek(frame+1)
id('back').onclick=()=>seek(frame-1)
id('loop').onclick=()=>{
 video.loop=!video.loop
 id('loop').setAttribute('aria-pressed',String(video.loop))
}
speed.onchange=()=>video.playbackRate=+speed.value
id('guides').onclick=()=>{guide=!guide;id('guides').setAttribute('aria-pressed',String(guide));id('explain').hidden=!guide;sync(frame,true)}
for(const el of buttons)el.onclick=()=>setView(el.dataset.view as View)
for(const el of cast)el.onclick=()=>setView(view==='cut'&&el.dataset.actor==='ama'?'river':view,el.dataset.actor as Role)
bar.oninput=()=>seek(+bar.value)
id('full').onclick=async()=>{
 if(document.fullscreenElement)await document.exitFullscreen()
 else if(document.fullscreenEnabled)await id('player').requestFullscreen()
 else window.open(video.src,'_blank','noopener')
}
isWide.addEventListener('change',()=>composite())
document.addEventListener('fullscreenchange',()=>composite())
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||e.target===speed)return
 if(['ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault()
 if(e.key==='ArrowLeft')seek(frame-(e.shiftKey?10:1))
 if(e.key==='ArrowRight')seek(frame+(e.shiftKey?10:1))
 if(e.key===' ')toggle()
 if(e.key.toLowerCase()==='g')id('guides').click()
 if(e.key.toLowerCase()==='l')id('loop').click()
 if(e.key.toLowerCase()==='f')id('full').click()
 if(/^[1-4]$/.test(e.key))buttons[Number(e.key)-1]?.click()
})
const first=query.get('view') as View
setView(['river','tower','both','cut'].includes(first)?first:'river')
