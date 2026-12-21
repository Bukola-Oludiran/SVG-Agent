import {options,signature,type Assets,type Brush,type Options,type Reply,type Key,type ViewMode,type Sketch} from './common'

const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id)! as T
const data=JSON.parse(get('data').textContent!) as Assets
const {drawings,studies,rows}=data
const node=<K extends keyof HTMLElementTagNameMap>(tag:K,value='')=>{
  const e=document.createElement(tag)
  e.textContent=value
  return e
}
const image=(id:string)=>get<HTMLImageElement>(id)
const anchor=(id:string)=>get<HTMLAnchorElement>(id)
const input=(id:string)=>get<HTMLInputElement>(id)
const button=(id:string)=>get<HTMLButtonElement>(id)
const select=(id:string)=>get<HTMLSelectElement>(id)
const set=(id:string,value:string)=>{get(id).textContent=value}
const show=(id:string,value:boolean)=>{get(id).hidden=!value}
const nodes=(s:string)=>Array.from(document.querySelectorAll<HTMLButtonElement>(s))
const picker=select('picker')
const url=(file:string,ext='svg')=>encodeURI(file+'.'+ext).replaceAll('#','%23')
const blob=(s:string,type:string)=>URL.createObjectURL(new Blob([s],{type}))
const bundled=typeof DecompressionStream!=='undefined'
const openArt=new Map<number,Promise<string>>()
async function extract(n:number,file:string){
  if(!bundled)return url(file)
  const raw=atob(get('piece'+n).textContent!)
  const bytes=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
  const source=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  const data=await new Response(source).arrayBuffer()
  const type=n>=drawings.length+studies.length?'application/json':'image/svg+xml'
  return URL.createObjectURL(new Blob([data],{type}))
}
function asset(n:number,file:string){
  const existing=openArt.get(n)
  if(existing){openArt.delete(n);openArt.set(n,existing);return existing}
  const next=extract(n,file)
  openArt.set(n,next)
  // Keep a small rolling cache for review. Retain the visible drawing
  // and its comparison while the artist browses study sheets.
  if(openArt.size>14){
    for(const [index,old] of openArt){
      if(index===held?.index||index===current||index===scene().reference||index===drawings.length+plate)continue
      if(index>=drawings.length+studies.length)continue
      old.then(v=>{if(bundled&&v!==active?.picture)URL.revokeObjectURL(v)})
      openArt.delete(index)
      break
    }
  }
  return next
}
const source=blob(data.worker,'text/javascript')
let worker:Worker|undefined,current=0,state:Options,shown:Options,plate=0
let handle=0,generation=0
type RecordArt={picture:string;plan:string}
const made=new Map<string,RecordArt>()
let active:RecordArt|undefined
let held:{picture:string;caption:string;index:number}|undefined
const describe=(v:Options)=>((v.mode==='both'||v.mode==='cast')&&v.deep?'Darker':v.mode[0]!.toUpperCase()+v.mode.slice(1))+' · '+
   ({previous:'Original',first:'Pass 1',trained:'Pass 2',light:'Lighter'})[v.brush]
const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x))
const group=(n:number)=>drawings[n]!
const scene=()=>group(current)
const keys:Record<string,Key>={left:[-.67,1.19,.802],right:[.71,.48,1.36],behind:[.82,.865,-.11]}
const setPressed=(q:HTMLElement,v:boolean)=>q.setAttribute('aria-pressed',String(v))
const modeNotes:Record<ViewMode,string>={
  line:'Follow the lower eyelid and the edge of the sleeve. Compare the ends of the strokes.',
  single:'The first shadow rule uses one flat tone. Hold this view on the left, then try Both to see the effect of two tones and a cast shadow.',
  form:'The light changes where each surface turns away. Watch the cheek and the shin.',
  cast:'Look for the shadow of one object on another. Try the visor on Sena or the rims of Ama’s glasses.',
  both:'A turn changes the tone of the form. A brim, sleeve or wing also casts a shadow on the surface below.',
}
function saveLink(id:string,href:string,name:string){
  const a=anchor(id)
  a.href=href
  a.download=name
  a.removeAttribute('aria-disabled')
}
function enableLinks(){
  button('hold').disabled=!active
  button('savePng').disabled=!active||rasterBusy
  for(const id of ['saveSvg','savePlan']){
    const a=anchor(id)
    if(active&&(a.hasAttribute('aria-disabled')||!a.hasAttribute('href'))){
      const stem=scene().label.replaceAll(' · ',' - ')+' - '+state.mode
      if(id==='saveSvg')saveLink(id,active.picture,stem+'.svg')
      else saveLink(id,active.plan,stem+'.json')
    }
  }
}
function lockLinks(){
  button('hold').disabled=true
  button('savePng').disabled=true
  for(const id of ['saveSvg','savePlan']){
    const a=anchor(id)
    a.setAttribute('aria-disabled','true')
    a.removeAttribute('href')
  }
}
function cancel(){
  clearTimeout(handle)
  generation++
  worker?.terminate()
  worker=undefined
  show('busy',false)
}
function status(text:string){set('message',text)}
const cacheKey=()=>current+'|'+signature(state)
function updateCaption(){
  const q=scene().plan.items.length
  set('caption',q+(q===1?' object':' objects')+'  ·  '+scene().plan.size+' px  ·  '+state.mode)
}
function accept(next:RecordArt,warnings:string[]=[]){
  cancel()
  active=next
  shown=structuredClone(state)
  set('nowLabel',describe(shown))
  delete image('picture').dataset.file
  image('picture').src=next.picture
  image('picture').alt=scene().label+' · '+state.mode
  lockLinks();enableLinks()
  updateCaption()
  status(warnings.slice(0,2).join(' '))
  get('stage').dataset.ready='yes'
}
let savedPlan=''
function loadCopy(s:Sketch,index:number,reset=false){
  const token=generation
  get('stage').dataset.ready='no'
  lockLinks()
  asset(index,s.file).then(picture=>{
    if(token!==generation)return
    if(savedPlan)URL.revokeObjectURL(savedPlan)
    savedPlan=blob(JSON.stringify(s.plan,null,2)+'\n','application/json')
    accept({picture,plan:savedPlan})
    image('picture').dataset.file=s.file
    if(reset)sideBySide(compare)
  }).catch(()=>{if(token===generation)status('Could not read the embedded SVG.')})
}
function undo(message=''){
  cancel()
  state=structuredClone(shown)
  controls()
  enableLinks()
  status(message)
  get('stage').dataset.ready='yes'
}
function live(){
  cancel()
  const cached=made.get(cacheKey())
  if(cached){accept(cached);return}
  const version=scene().versions[signature(state)]
  if(version!==undefined){
    const s=group(version)
    loadCopy(s,version)
    return
  }
  status('')
  lockLinks()
  get('stage').dataset.ready='no'
  show('busy',true)
  get('busy').querySelector('span')!.textContent=state.mode==='line'?'Drawing lines…':'Drawing shadows…'
  const token=generation
  handle=window.setTimeout(()=>{
    try{
      const task=worker=new Worker(source)
      task.onmessage=(e:MessageEvent<Reply>)=>{
        if(generation!==token)return
        const r=e.data
        if('error' in r){undo(r.error);return}
        const entry={picture:blob(r.svg,'image/svg+xml'),plan:blob(JSON.stringify(r.plan,null,2)+'\n','application/json')}
        made.set(cacheKey(),entry)
        accept(entry,r.warnings)
        while(made.size>10){
          const key=[...made].find(([,q])=>q.picture!==held?.picture)![0]
          const old=made.get(key)!
          URL.revokeObjectURL(old.plan);URL.revokeObjectURL(old.picture)
          made.delete(key)
        }
      }
      task.onerror=event=>{
        if(generation===token)undo(event.message||'The browser could not start the local drawing engine.')
      }
      task.postMessage({plan:scene().plan,options:state})
    }catch(e){undo(e instanceof Error?e.message:'Cannot start the local drawing engine.')}
  },120)
}
get('stop').onclick=()=>undo()
const view=get('stage'),curtain=get('curtain')
let zoom=1,tx=0,ty=0,compare=false,split=50
function place(){
  const box=view.getBoundingClientRect()
  const side=Math.min(box.width,box.height)*zoom
  const dx=Math.max(0,(side-box.width)/2),dy=Math.max(0,(side-box.height)/2)
  tx=clamp(tx,-dx,dx);ty=clamp(ty,-dy,dy)
  for(const id of ['picture','earlier'])image(id).style.transform='translate('+tx+'px,'+ty+'px) scale('+zoom+')'
  view.classList.toggle('magnified',zoom>1)
  set('actual',Math.round(zoom*100)+'%')
  button('smaller').disabled=zoom<=1
  button('bigger').disabled=zoom>=5
}
function scale(factor:number){
  const k=clamp(factor,1,5)
  tx*=k/zoom;ty*=k/zoom
  zoom=k;place()
}
function wipe(x:number){
  split=clamp(x,0,100)
  curtain.style.clipPath='inset(0 '+(100-split)+'% 0 0)'
  const d=get('divider')
  d.style.left=split+'%'
  d.setAttribute('aria-valuenow',String(Math.round(split)))
}
function sideBySide(on:boolean){
  compare=on
  const prev=group(scene().reference)
  setPressed(get('compare'),on)
  show('split',on);show('curtain',on)
  if(!on)held=undefined
  setPressed(get('hold'),!!held)
  set('hold',held?'Release view':'Hold current on left')
  if(on&&held){
    image('earlier').src=held.picture
    set('refLabel',held.caption)
    wipe(50)
  }else if(on){
    const idx=scene().reference
    asset(idx,prev.file).then(src=>{
      if(!held&&compare&&scene().reference===idx)image('earlier').src=src
    })
    set('refLabel',prev===scene()?'As saved':describe(options(prev.plan)))
    wipe(50)
  }
}
get('compare').onclick=()=>sideBySide(!compare)
get('hold').onclick=()=>{
  if(!active||button('hold').disabled)return
  const index=scene().versions[signature(shown)]??-1
  held=held?undefined:{picture:active.picture,caption:describe(shown),index}
  sideBySide(true)
}
get('smaller').onclick=()=>scale(zoom/1.42)
get('bigger').onclick=()=>scale(zoom*1.42)
get('actual').onclick=()=>scale(1)
view.ondblclick=e=>{
  if((e.target as Element).closest('button,#divider'))return
  if(zoom>1){scale(1);return}
  const b=view.getBoundingClientRect()
  tx=b.x+b.width/2-e.clientX;ty=b.y+b.height/2-e.clientY
  scale(2.4)
}
const move=(el:HTMLElement,begin:(e:PointerEvent)=>boolean,drag:(e:PointerEvent)=>void,end:()=>void)=>{
 let pointer:number|undefined
 el.onpointerdown=e=>{
   if(e.button!==0||pointer!==undefined||!begin(e))return
   e.preventDefault();e.stopPropagation()
   pointer=e.pointerId
   el.setPointerCapture(pointer)
   drag(e)
 }
 el.onpointermove=e=>{if(pointer===e.pointerId)drag(e)}
 el.onlostpointercapture=e=>{if(pointer===e.pointerId){pointer=undefined;end()}}
}
let offset=[0,0]
move(view,e=>{
 if(zoom<=1||(e.target as Element).closest('button'))return false
 offset=[e.clientX-tx,e.clientY-ty]
 view.classList.add('moving')
 return true
},e=>{tx=e.clientX-offset[0]!;ty=e.clientY-offset[1]!;place()},()=>view.classList.remove('moving'))
move(get('divider'),()=>true,e=>{
 const b=view.getBoundingClientRect()
 wipe(100*(e.clientX-b.left)/b.width)
},()=>{})
get('divider').onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
 e.preventDefault();e.stopPropagation()
 wipe(e.key==='Home'?0:e.key==='End'?100:split+(e.key==='ArrowRight'?5:-5))
}
view.onkeydown=e=>{
 if(e.key==='+'||e.key==='=')scale(zoom*1.42)
 if(e.key==='-')scale(zoom/1.42)
 if(e.key==='0')scale(1)
}
window.addEventListener('resize',place)

const sun=get<HTMLCanvasElement>('sphere')
const lightUnit=():Key=>state.key.map(v=>v/Math.hypot(...state.key)) as Key
function showLight(){
 const [x,y,z]=lightUnit()
 const g=sun.getContext('2d')!,r=sun.width*.406,c=sun.width/2
 const pic=g.createImageData(sun.width,sun.height)
 for(let j=0;j<sun.height;j++)for(let i=0;i<sun.width;i++){
    const u=(i-c)/r,v=(c-j)/r,w=1-u*u-v*v
    if(w<0)continue
    const a=u*x+v*y+Math.sqrt(w)*z
    const value=state.amount*(a<.038?.314:a<.386?.181:0)
    const index=(j*sun.width+i)*4
    for(const [q,t] of [52,40,70].entries())pic.data[index+q]=255+(t-255)*value
    pic.data[index+3]=255
 }
 g.putImageData(pic,0,0)
 const circle=(u:number,v:number,k:number,fill:string,stroke:string,line:number)=>{
   g.beginPath();g.arc(u,v,k,0,2*Math.PI)
   g.fillStyle=fill;g.fill();g.strokeStyle=stroke;g.lineWidth=line;g.stroke()
 }
 circle(c,c,r,'transparent','#292436',2.35)
 g.save()
 if(z<0)g.setLineDash([4,6])
 g.beginPath();g.strokeStyle='#bb4328';g.lineWidth=2.5
 g.moveTo(c,c);g.lineTo(c+r*x,c-r*y);g.stroke()
 g.restore()
 circle(c,c,3.3,'#292436','#fff',1)
 circle(c+r*x,c-r*y,11.5,'#b84129','#fff',3)
 for(const b of nodes('[data-key]'))setPressed(b,JSON.stringify(keys[b.dataset.key!])===JSON.stringify(state.key))
 sun.title=(z<0?'Behind':'In front')+' · '+[x,y,z].map(k=>k.toFixed(2)).join(', ')
}
function aim(x:number,y:number,side:number){
  const mag=Math.max(1,Math.hypot(x,y)/.999)
  const k=x/mag,t=y/mag
  state.key=[k,t,(side<0?-1:1)*Math.sqrt(Math.max(0,1-k*k-t*t))]
  showLight()
}
move(sun,()=>true,e=>{
  const b=sun.getBoundingClientRect()
  aim(((e.clientX-b.left)/b.width-.5)/.406,(.5-(e.clientY-b.top)/b.height)/.406,state.key[2])
},()=>{controls();live()})
sun.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','b','B'].includes(e.key))return
  e.preventDefault()
  const [x,y,z]=lightUnit()
  aim(x+.085*(Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft')),
      y+.085*(Number(e.key==='ArrowUp')-Number(e.key==='ArrowDown')),e.key.toLowerCase()==='b'?-z:z)
  controls();live()
}
for(const k of nodes('[data-key]'))k.onclick=()=>{
  state.key=[...keys[k.dataset.key!]!]
  controls();live()
}
function readings(){
  set('weightValue',state.weight.toFixed(2)+'×')
  set('amountValue',Math.round(state.amount*100)+'%')
  showLight()
}
function controls(){
  for(const b of nodes('#mode button'))setPressed(b,b.dataset.value===state.mode)
  for(const b of nodes('#pressure button'))setPressed(b,b.dataset.value===state.brush)
  input('weight').value=String(state.weight)
  input('amount').value=String(state.amount)
  input('amount').disabled=state.mode==='line'
  const cast=state.mode==='cast'||state.mode==='both'
  input('deep').disabled=!cast
  input('deep').checked=cast&&state.deep
  input('floor').checked=state.floor&&cast
  input('floor').disabled=state.mode!=='cast'&&state.mode!=='both'
  const grounded=scene().plan.items.some(m=>m.type==='figure'&&m.phase!=='airborne')
  show('floorRow',grounded)
  input('adaptive').checked=!state.full
  set('help',state.deep&&cast?'Only the cast shadow gets darker. Keep an eye on the edge of the shadow under the visor or glasses.':modeNotes[state.mode])
  readings()
}
for(const b of nodes('#mode button'))b.onclick=()=>{
  state.mode=b.dataset.value! as ViewMode
  controls();live()
}
for(const b of nodes('#pressure button'))b.onclick=()=>{
  state.brush=b.dataset.value! as Brush
  controls();live()
}
for(const field of ['amount','weight'] as const){
  const range=input(field)
  range.oninput=()=>{state[field]=+range.value;readings()}
  range.onchange=()=>{state[field]=+range.value;readings();live()}
}
input('deep').onchange=()=>{state.deep=input('deep').checked;live()}
input('floor').onchange=()=>{state.floor=input('floor').checked;live()}
input('adaptive').onchange=()=>{state.full=!input('adaptive').checked;live()}
function choose(i:number){
  cancel()
  held=undefined
  current=(i+drawings.length)%drawings.length
  const s=scene()
  picker.value=String(current)
  state=options(s.plan)
  controls()
  loadCopy(s,current,true)
  scale(1)
}
const groups=new Map<string,HTMLOptGroupElement>()
for(const [i,d] of drawings.entries()){
  let set=groups.get(d.group)
  if(!set){
    set=node('optgroup');set.label=d.group
    groups.set(d.group,set);picker.append(set)
  }
  set.append(new Option(d.label,String(i)))
}
get('prev').onclick=()=>choose(current-1)
get('next').onclick=()=>choose(current+1)
picker.onchange=()=>choose(+picker.value)
get('reset').onclick=()=>{sideBySide(false);choose(current)}


const shelf=select('studySelect')
function label(n:number){return String(n+1).padStart(2,'0')}
function read(i:number){
  plate=(i+studies.length)%studies.length
  const d=studies[plate]!
  set('plateTitle',d.heading)
  set('pages',label(plate)+' / '+studies.length)
  delete image('sheet').dataset.index
  anchor('sheetSvg').removeAttribute('href')
  anchor('large').removeAttribute('href')
  image('sheet').alt=d.heading
  asset(drawings.length+plate,d.file).then(src=>{
    if(d!==studies[plate])return
    image('sheet').src=src
    image('sheet').dataset.index=String(plate)
    anchor('large').href=src
    saveLink('sheetSvg',src,d.id+'.svg')
  })
  shelf.value=String(plate)
  for(const [n,e] of nodes('#index button').entries()){
    e.setAttribute('aria-current',String(n===plate))
    if(n===plate){
      const p=e.parentElement!.parentElement!
      const a=e.getBoundingClientRect(),b=p.getBoundingClientRect()
      if(a.top<b.top)p.scrollTop+=a.top-b.top-24
      if(a.bottom>b.bottom)p.scrollTop+=a.bottom-b.bottom+24
    }
  }
}
let rasterBusy=false
async function savePng(src:string,name:string,width?:number){
  const img=new Image()
  img.src=src
  await img.decode()
  const canvas=document.createElement('canvas')
  canvas.width=width??img.naturalWidth
  canvas.height=Math.round(canvas.width*img.naturalHeight/img.naturalWidth)
  canvas.getContext('2d')!.drawImage(img,0,0,canvas.width,canvas.height)
  const png=await new Promise<Blob>((done,fail)=>canvas.toBlob(p=>p?done(p):fail()))
  const save=node('a')
  save.href=URL.createObjectURL(png)
  save.download=name+'.png'
  save.click()
  setTimeout(()=>URL.revokeObjectURL(save.href),20000)
}
button('savePng').onclick=async()=>{
  if(rasterBusy||!active||get('stage').dataset.ready!=='yes')return
  rasterBusy=true
  button('savePng').disabled=true
  try{await savePng(active.picture,anchor('saveSvg').download.slice(0,-4))}
  catch{status('The browser could not save this PNG. You can save the full SVG.')}
  finally{
    rasterBusy=false
    button('savePng').disabled=get('stage').dataset.ready!=='yes'
  }
}
button('sheetPng').onclick=async()=>{
  const study=studies[plate]!
  const e=button('sheetPng')
  e.disabled=true
  try{await savePng(await asset(drawings.length+plate,study.file),study.id,2880)}
  catch{if(study===studies[plate])set('plateTitle','Could not export this PNG. Try SVG.')}
  finally{e.disabled=false}
}
let last=''
for(const [n,p] of studies.entries()){
  if(p.chapter!==last){get('index').append(node('h3',p.chapter));last=p.chapter}
  const b=node('button')
  const no=node('span',label(n));no.className='count'
  b.append(no,node('span',p.heading))
  b.onclick=()=>read(n)
  get('index').append(b)
  shelf.append(new Option(label(n)+' · '+p.heading,String(n)))
}
shelf.onchange=()=>read(+shelf.value)
get('prevStudy').onclick=()=>read(plate-1)
get('nextStudy').onclick=()=>read(plate+1)
get('try').onclick=()=>{
  sideBySide(false)
  const entry=studies[plate]!
  choose(entry.link)
  if(entry.id.startsWith('06l '))sideBySide(true)
  location.hash='light'
}
for(const r of rows){
  if(!r.error)continue
  const [first,after]=r.error
  const name=r.original?'Line width error on a second episode':r.name==='Line weights'?'Line width error':'Shadow error'
  const article=node('article')
  const percent=Math.round((1-after/(r.original??first))*100)
  article.append(node('strong',(percent<0?'+':'−')+Math.abs(percent)+'%'),node('h3',name),node('p',
    r.original?'Original '+r.original.toFixed(3)+'  ·  Pass 1 '+first.toFixed(3)+'  ·  Pass 2 '+after.toFixed(3)+'.':'Mean error went from '+first.toFixed(3)+' to '+after.toFixed(3)+'. '+r.wins+' of '+r.count+' views improved.'))
  const study=r.original?'06i':r.name==='Line weights'?'06a':'06k'
  const viewStudy=node('button',r.original?'Compare measured widths':r.name==='Line weights'?'Compare the eyes':'Compare shadow values')
  viewStudy.onclick=()=>{plate=studies.findIndex(d=>d.id.startsWith(study+' '));location.hash='studies'}
  article.append(viewStudy)
  if(study==='06k'){
    const darker=node('button','Try a darker cast shadow')
    darker.onclick=()=>{plate=studies.findIndex(d=>d.id.startsWith('06l '));location.hash='studies'}
    article.append(node('br'),darker)
  }
  get('scores').append(article)
}
for(const r of rows){
  const d=node('details'),s=node('summary')
  const stage=node('span',r.stage);stage.className='tag'
  s.append(stage,node('b',r.name),node('strong',r.before+' → '+r.after+' of '+r.count))
  const box=node('div',r.note+' The score rose in '+r.wins+' cases, fell in '+r.losses+
      ' and stayed the same in '+(r.count-r.wins-r.losses)+'.')
  const a=node('a','Open measurements')
  a.href='Evidence/'+encodeURIComponent(r.id)+'/results.json';a.target='_blank'
  if(bundled)extract(drawings.length+studies.length+rows.indexOf(r),'').then(src=>a.href=src)
  box.append(node('br'),a)
  if(r.original){
     const raw=node('a','Open all three brush measurements')
     raw.href='Evidence/'+encodeURIComponent(r.id)+'/widths.json';raw.target='_blank'
     if(bundled)extract(drawings.length+studies.length+rows.length,'').then(src=>raw.href=src)
     box.append(node('br'),raw)
  }
  d.append(s,box);get('rows').append(d)
}
get('openProof').onclick=()=>{choose(0);sideBySide(true);location.hash='light'}
function navigate(){
  let name=location.hash.slice(1)
  if(!['light','studies','results'].includes(name))name='light'
  for(const a of document.querySelectorAll<HTMLAnchorElement>('nav a')){
    const shown=a.dataset.view===name
    show(a.dataset.view!,shown)
    if(shown)a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
  }
  if(name==='studies')read(plate)
  if(name==='light')place()
  window.scrollTo(0,0)
}
window.onhashchange=navigate
document.addEventListener('keydown',e=>{
  const t=e.target as HTMLElement
  if(e.defaultPrevented||e.metaKey||e.altKey||e.ctrlKey||t.closest('input,select,button,canvas,a,[role=slider]'))return
  if(e.key==='Escape'){if(worker||!get('busy').hidden)undo();else{scale(1);sideBySide(false)}}
  if(!get('studies').hidden&&(e.key==='ArrowLeft'||e.key==='ArrowRight'))read(plate+(e.key==='ArrowLeft'?-1:1))
  if(!get('light').hidden&&e.key.toLowerCase()==='c')sideBySide(!compare)
})
image('picture').onerror=()=>status('Open the drawing in a browser with gzip decompression, or keep the Drawings folder beside this file.')
choose(0);navigate()
