import type {page} from './recipe.mts'
import type {z} from 'zod'
declare const sourceCode:string
type Job=z.output<typeof page>
const id=<T extends HTMLElement=HTMLElement>(name:string)=>document.getElementById(name) as T
const num=(k:string)=>id<HTMLInputElement>(k)
const anchor=(k:string)=>id<HTMLAnchorElement>(k)
const image=id<HTMLImageElement>('image')
const query=new URLSearchParams(location.search)
const name=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1)
const pad=(n:number)=>String(n).padStart(3,'0')
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,Math.round(n)||min))
const tags:Job['include']=['Sky','Spires','Bridge','Gate','Shadows','Rear','Front','Light']
const choices=['carrier','camera','pass']
const values:Record<string,string>={}
let worker:Worker|undefined,busy=false,ticket=0,hasFrame=false,last='',url='',serial=0
const script=URL.createObjectURL(new Blob([sourceCode],{type:'text/javascript'}))
const links:Record<string,string>={}
function blob(k:string,doc:Blob){
  if(links[k])URL.revokeObjectURL(links[k]!)
  return links[k]=URL.createObjectURL(doc)
}
function exportJSON(key:string,value:unknown){
  anchor(key).href=blob(key,new Blob([JSON.stringify(value,null,2)+'\n'],{type:'application/json'}))
}
function layerButtons(){
  return Array.from(document.querySelectorAll<HTMLInputElement>('#layers input'))
}
function style(input:HTMLInputElement){
  input.style.setProperty('--pct',(100*(+input.value-+input.min)/(+input.max-+input.min))+'%')
}
function changed(){
  const t=+num('timeline').value,d=+num('delay').value
  id('current').textContent=pad(t)+' / 240'
  style(num('timeline'));style(num('delay'))
  id('count').textContent='+'+d
  id('when').textContent='Release on frame '+(52+d)+'. Clear the key by '+(63+d)+'.'
  const possible=layerButtons().some(c=>c.checked)||values.pass!=='color'
  id<HTMLButtonElement>('draw').disabled=!possible
  if(hasFrame&&last!==JSON.stringify(settings())){
    const depth=id('layers').querySelectorAll('label')
    depth[5]!.lastChild!.textContent='Rear'
    depth[6]!.lastChild!.textContent='Front'
  }
  if(!busy){
    id('draw').textContent='Draw frame '+pad(t)
    if(hasFrame&&last!==JSON.stringify(settings())){
      id('state').textContent='Settings changed. Draw the frame to see the new take.'
      id('save').hidden=true
    }else if(hasFrame){
      id('state').textContent=id('state').dataset.saved??''
      id('save').hidden=false
    }
    if(!possible)id('state').textContent='Select a level to draw.'
  }
}
function choose(k:string,value:string){
  const buttons=Array.from(id(k).querySelectorAll<HTMLButtonElement>('button'))
  values[k]=buttons.some(b=>b.dataset.value===value)?value:buttons[0]!.dataset.value!
  for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.value===values[k]))
  id('levelSection').hidden=values.pass!=='color'
}
function settings(){
  return {format:'six-return/v1',t:+num('timeline').value,camera:values.camera,
    take:{carrier:values.carrier,delay:+num('delay').value},pass:values.pass,plain:values.pass!=='color',
    include:values.pass==='color'?layerButtons().filter(l=>l.checked).map(l=>l.value):['Sky','Rear','Front']}
}
function row(n:number){
  num('timeline').value=num('row').value=String(clamp(n,1,240))
  changed()
}
function error(message:string){
  busy=false;id('shutter').hidden=false
  id('shutter').classList.add('error')
  id('shutter').querySelector('span')!.textContent=message
  id('draw').textContent='Retry drawing'
  id('state').textContent='Check the frame settings and draw again.'
  id('save').hidden=true
}
function build(){
  if(busy){worker?.terminate();worker=undefined;busy=false}
  const input=settings(),n=++ticket
  if(!input.include.length)return
  busy=true;id('draw').textContent='Redraw with these settings'
  id('shutter').classList.remove('error')
  id('shutter').querySelector('span')!.textContent='Drawing frame '+pad(input.t)+' · '+name(input.camera!)+' view'
  id('shutter').hidden=false;id('save').hidden=true;id('summary').hidden=true
  id('state').textContent='Solving the grip and testing the dressed figures…'
  if(!worker)worker=new Worker(script)
  worker.onerror=e=>{error(e.message||'The worker stopped. Open this page in a browser.');worker=undefined}
  worker.onmessage=e=>{
    const r=e.data
    if(n!==ticket||r.id!==n)return
    if(r.error){error(r.error);return}
    const {job,summary}=r
    const title='Return-'+name(job.take.carrier)+'-'+job.camera+'-'+pad(job.t)
    serial=job.t
    url=blob('vector',new Blob([r.svg],{type:'image/svg+xml;charset=utf-8'}))
    anchor('vector').href=url
    anchor('vector').download=title+'.svg'
    image.onload=()=>{
      if(ticket!==n)return
      busy=false;hasFrame=true
      image.hidden=false;id('shutter').hidden=true
      const lines=[name(job.camera)+' · '+pad(job.t),summary.pads,summary.feet,r.pass?'Passed':'Review']
      id('summary').querySelectorAll('b').forEach((node,i)=>node.textContent=String(lines[i]))
      id('summary').hidden=false
      id('layers').querySelectorAll('label').forEach((l,i)=>{
        if(i===5||i===6)l.lastChild!.textContent=tags[i]+' · '+name(r.cast[i-5].who)
      })
      id('state').dataset.saved=name(job.take.carrier)+' receives the key. The receiving hand carries '+Math.round(summary.load*100)+'% of the modeled load.'+(summary.touch?' The free hands touch.':'')
      last=JSON.stringify(input)
      changed()
    }
    image.onerror=()=>error('The browser could not display this vector drawing.')
    image.src=url
    image.alt=name(job.camera)+' view of frame '+job.t+'. '+name(job.take.carrier)+' receives the clock key.'
    exportJSON('recipe',job);exportJSON('take',job.take);exportJSON('contacts',{...r.metrics,cast:r.cast})
  }
  worker.postMessage({id:n,input})
}
for(const k of choices){
  choose(k,query.get(k)??(k==='camera'?'close':''))
  id(k).querySelectorAll('button').forEach(b=>b.onclick=()=>{choose(k,b.dataset.value!);changed()})
}
for(const k of tags){
  const label=document.createElement('label'),input=document.createElement('input')
  input.type='checkbox';input.value=k;input.checked=true;input.onchange=changed
  label.append(input,document.createTextNode(k));id('layers').append(label)
}
id('actors').onclick=()=>{for(const input of layerButtons())input.checked=['Rear','Front'].includes(input.value);changed()}
id('whole').onclick=()=>{for(const input of layerButtons())input.checked=true;changed()}
num('delay').oninput=changed;num('delay').value=String(clamp(Number(query.get('delay')),0,6))
num('row').onchange=()=>row(+num('row').value)
num('timeline').oninput=()=>row(+num('timeline').value)
for(const [k,d] of [['prev',-1],['next',1]] as const)id(k).onclick=()=>row(+num('timeline').value+d)
document.querySelectorAll<HTMLButtonElement>('.beats button').forEach(b=>b.onclick=()=>row(Number(b.dataset.frame)))
id('draw').onclick=build
document.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!(e.target instanceof HTMLButtonElement||e.target instanceof HTMLAnchorElement)){
    if(e.target===num('row'))row(+num('row').value)
    build()
  }
})
id('png').onclick=()=>{
  const c=document.createElement('canvas')
  c.width=3840;c.height=2160
  const context=c.getContext('2d')
  if(!context||!serial)return
  context.drawImage(image,0,0,3840,2160)
  const filename=anchor('vector').download.replace('.svg','.png')
  c.toBlob(p=>{
    if(!p){error('Could not export the PNG. The SVG contains the full drawing.');return}
    const link=document.createElement('a')
    link.href=blob('png',p);link.download=filename;link.click()
  },'image/png')
}
image.onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else if(document.fullscreenEnabled)await id('board').requestFullscreen()
    else window.open(url,'_blank','noopener')
  }catch{window.open(url,'_blank','noopener')}
}
row(Number(query.get('frame')??36))
build()
