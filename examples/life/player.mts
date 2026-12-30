import {shot,keys,presets,photos,bodies,sourceKey,type Actor,type Frame} from './poses.mts'
import {stage,type LifeInput,type Aim} from '../../src/construction/life/model.ts'
import {drawStage,onPaper,lifeSvg} from '../../src/construction/life/drawing.ts'
import {head} from '../../src/construction/life/head.ts'
import {tools,pair} from '../../src/construction/life/ink.ts'
import {overlay,marksSchema} from '../../src/construction/life/overlay.ts'
import {directLifePose,type LifeDirection} from '../../src/construction/life/direct.ts'
import {editor} from './editor.mts'
import observations from './measurements.json'

type SetSummary={prior:{edge:number},basic:{edge:number},selected:{edge:number},count:number,better:number,betterThanBasic:number}
declare const STATS:{points:Record<string,[number,number,number]>,form:{mean:number,lengths:number,selected:number},first:SetSummary,second:SetSummary}
const stats=STATS
const $=<T extends HTMLElement=HTMLElement>(name:string)=>{
  const e=document.getElementById(name)
  if(!e)throw Error(name)
  return e as T
}
const select=(id:string)=>$<HTMLSelectElement>(id)
const input=(id:string)=>$<HTMLInputElement>(id)
const button=(id:string)=>$<HTMLButtonElement>(id)
const modal=(id:string)=>$<HTMLDialogElement>(id)
const mark=(el:HTMLElement,yes:boolean)=>el.setAttribute('aria-pressed',String(yes))
const name=(key:string)=>key[0]!.toUpperCase()+key.slice(1)
const degrees=(n:number)=>String(n).replace('-','−')+'°'
const show=(id:string,v:string)=>{$(id).textContent=v}
const change=(id:string,fn:()=>void)=>$(id).addEventListener('change',fn)
const click=(id:string,fn:()=>void)=>$(id).addEventListener('click',fn)
let actor:Actor='oru',body:Frame=actor,pose=1,pass:Aim['pass']='color'
let turn=-32,pitch=16,slot=2,comparison:'basic'|'prior'|'build'|'source'='prior'
let other:Frame='ama',solo=false,reference=false
const copies=new Map<number,LifeDirection>()
const changed=()=>copies.has(pose)
const key=()=>keys[pose]!
const action=()=>presets[key()]!
const angles=()=>photos(key())
const lookup=(b:Frame)=>stats.points[sourceKey(b,pose)+'--'+turn+','+pitch]!
const buildName=(b:Frame)=>name(b)+(b==='tall'||b==='compact'?' frame':' build')
const setting=()=>({pass,azimuth:turn,elevation:pitch,width:720,height:904})
const previous=()=>comparison==='source'?'Original pose':comparison==='prior'?'Previous rules':comparison==='basic'?'Simple fit':name(other)
const current=()=>comparison==='build'?name(body):comparison==='source'?'Edited pose':'Trained'
const frame=(left:boolean)=>left&&comparison==='build'?other:body
function base(left:boolean){
  return shot(actor,pose,undefined,{...setting(),method:left&&(comparison==='prior'||comparison==='basic')?comparison:'trained'},frame(left))
}
const usesChanges=(left:boolean)=>changed()&&!(left&&comparison==='source')
function job(left:boolean){
  const q=base(left)
  return usesChanges(left)?{...q,pose:directLifePose(q.pose,copies.get(pose)!).pose}:q
}
function measured(input:LifeInput,b:Frame,visible:boolean){
  if(!visible||slot<0||changed())return lifeSvg(input)
  const v=stage(input)
  const table=observations[sourceKey(b,pose) as keyof typeof observations]
  const art='<g opacity=".22">'+drawStage(v)+'</g>'+overlay(v,marksSchema.parse(table),slot)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 904" width="720" height="904" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="MakeHuman and SVG Agent measurements for ${name(actor)}">${onPaper(v,art)}</svg>`
}
function highlight(id:string,value:string){
  for(const b of Array.from($(id).querySelectorAll<HTMLElement>('[data-value]')))mark(b,b.dataset.value===value)
}
function numbers(){
  const free=slot<0||changed()
  show('previous',previous())
  show('selected',current())
  $('score').dataset.rising='false'
  $('oldMetric').hidden=$('newMetric').hidden=free
  $('legend').hidden=!reference||free
  $('snap').hidden=!free
  show('which',free?'Free view. Return to a numbered view for scores.':'Measured views · '+(slot+1)+' of 7')
  show('note',free?'Drag to turn · Free view':reference?'Targets and predictions':'Drag a drawing to turn the camera')
  input('overlay').disabled=free
  input('overlay').checked=reference&&!free
  input('overlay').parentElement!.title=free?'Choose a numbered view to use the MakeHuman measurements.':'Measure the forearms and shins.'
  input('overlay').parentElement!.style.opacity=free?'.46':'1'
  show('snap',changed()?'Restore original pose':'Return to a measured view')
  if(changed()){
    show('score','Edited pose')
    show('which','Pose edited. Reference scores are off.')
    show('note','Drag a drawing to turn the camera')
    input('overlay').parentElement!.title='Restore the original pose for reference measurements.'
    show('meaning','The engine has solved the bends again. The original measurements no longer apply. Export a recipe to save your changes.')
    return
  }
  if(free){
    show('score','Free camera')
    show('meaning','You can explore the drawing at any angle. The seven numbered cameras have measured edge targets.')
    return
  }
  const l=comparison==='build'?lookup(other)[2]:lookup(body)[comparison==='basic'?1:0]
  const r=lookup(body)[2]
  show('oldMetric',l.toFixed(2)+'%')
  show('newMetric',r.toFixed(2)+'%')
  if(comparison==='build'&&!solo){
    show('score',name(other)+' and '+name(body))
    show('meaning','Both figures use the trained rules. Each percentage compares that build with its own MakeHuman reference.')
  }else if(solo){
    show('score',r.toFixed(2)+'% edge error')
    show('meaning','This is the average error at 24 points on the forearms and shins, as a share of standing height.')
  }else{
    const delta=100*(1-r/l)
    show('score',Math.abs(delta).toFixed(1)+'% '+(delta>=0?'less':'more')+' edge error')
    $('score').dataset.rising=String(delta<0)
    show('meaning','This view only. Each score is the mean distance from 24 forearm and shin targets, as a share of standing height. Lower is better.')
  }
}
function draw(){
  if(!changed()&&comparison==='source')comparison='prior'
  select('method').querySelector<HTMLOptionElement>('[value="source"]')!.hidden=!changed()
  slot=angles().findIndex(([a,e])=>turn===a&&pitch===e)
  $('leftCanvas').hidden=solo
  $('art').classList.toggle('single',solo)
  $('solo').querySelector('span')!.textContent=solo?'Compare':'Single view'
  show('number',String(pose+1).padStart(2,'0')+' / '+keys.length)
  show('headline',action().name)
  show('action',action().name)
  const label=comparison==='build'&&!solo?'Compare builds':body===actor?'Original build':buildName(body)
  show('caption',name(actor)+'   /   '+label+'   ·   '+(changed()?'Edited pose':pose<17?'First test':'New poses'))
  show('yawOutput',degrees(turn))
  show('pitchOutput',degrees(pitch))
  input('yaw').value=String(turn)
  input('pitch').value=String(pitch)
  select('body').value=body
  select('method').value=comparison
  $('frameChoice').hidden=comparison!=='build'
  select('other').value=other
  highlight('actors',actor)
  highlight('passes',pass)
  highlight('views',String(slot))
  numbers()
  if(!solo)$('oldArt').innerHTML=measured(job(true),frame(true),reference)
  $('newArt').innerHTML=measured(job(false),body,reference)
}
function aim(i:number){
  const a=angles()[i]!
  turn=a[0]!
  pitch=a[1]!
  draw()
}
function choose(n:number){
  pose=(n+keys.length)%keys.length
  $('views').replaceChildren(...angles().map(([a,e],i)=>{
    const b=document.createElement('button')
    b.textContent=String(i+1)
    b.title='Turn '+degrees(a!)+', elevation '+degrees(e!)
    b.setAttribute('aria-label','View '+(i+1)+'. '+b.title)
    b.dataset.value=String(i)
    b.onclick=()=>aim(i)
    return b
  }))
  aim(action().slot)
}
function alternate(){
  if(body===other)other=body==='oru'?'ama':'oru'
  select('other').replaceChildren(...bodies.filter(x=>x!==body).map(b=>new Option(name(b),b)))
}
for(const who of ['oru','ama'] as const){
  const v=stage(shot(who,2,2,{expression:'happy',azimuth:who==='ama'?37:-33,elevation:8}))
  const p=v.pt(v.skull)
  const portrait='<svg viewBox="-71 -94 142 161" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g transform="translate('+pair([-p[0],-p[1]])+')">'+head(tools(v))+'</g></svg>'
  $(who+'Icon').innerHTML=portrait
  $(who+'Icon').parentElement!.onclick=()=>{actor=who;body=who;alternate();draw()}
}
for(const b of Array.from($('passes').querySelectorAll('button')))b.onclick=()=>{pass=b.dataset.value as Aim['pass'];draw()}
change('body',()=>{body=select('body').value as Frame;alternate();draw()})
change('method',()=>{comparison=select('method').value as typeof comparison;solo=false;draw()})
change('other',()=>{other=select('other').value as Frame;draw()})
change('overlay',()=>{reference=input('overlay').checked;draw()})
click('solo',()=>{solo=!solo;draw()})
click('back',()=>choose(pose-1))
click('next',()=>choose(pose+1))
click('reset',()=>aim(action().slot))
click('snap',()=>{
  if(changed()){copies.delete(pose);draw();return}
  const distance=angles().map(([a,e])=>Math.hypot((((a!-turn)+540)%360)-180,e!-pitch))
  aim(distance.indexOf(Math.min(...distance)))
})
function schedule(){
  if(pending)return
  pending=requestAnimationFrame(()=>{pending=0;draw()})
}
let pending=0
input('yaw').oninput=()=>{turn=Number(input('yaw').value);schedule()}
input('pitch').oninput=()=>{pitch=Number(input('pitch').value);schedule()}
for(const id of ['oldArt','newArt']){
  const p=$(id)
  let anchor:{x:number,y:number,turn:number,pitch:number,id:number}|undefined
  p.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return
    p.setPointerCapture(e.pointerId)
    anchor={x:e.clientX,y:e.clientY,turn,pitch,id:e.pointerId}
  }
  p.onpointermove=e=>{
    if(!anchor||anchor.id!==e.pointerId)return
    turn=(Math.round(anchor.turn+(anchor.x-e.clientX)*168/p.clientWidth)+540)%360-180
    pitch=Math.max(-60,Math.min(60,Math.round(anchor.pitch+(e.clientY-anchor.y)*96/p.clientHeight)))
    schedule()
  }
  p.onpointercancel=p.onlostpointercapture=p.onpointerup=()=>{anchor=undefined}
}
function dialog(id:string){
  const q=modal(id)
  q.querySelector('button.close')!.addEventListener('click',()=>q.close())
  q.addEventListener('click',e=>{if(e.target===q){const r=q.getBoundingClientRect()
   if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)q.close()
  }})
  return q
}
const library=dialog('library'),about=dialog('about'),out=dialog('output')
const direct=editor(dialog('director'))
click('direct',()=>direct({source:base(false),draft:copies.get(pose)??{},angles:angles(),
  label:name(actor)+'   /   '+action().name,apply:(draft,a,e)=>{
    const any=directLifePose(base(false).pose,draft).moves.length>0
    if(any){copies.set(pose,draft);comparison='source';solo=false}
    else copies.delete(pose)
    turn=a;pitch=e;draw()
  }}))
const categories=(n:number)=>[4,5,6,7,8,9,53].includes(n)?'seat':n>=10&&n<17||n>55?'sport':n<2||n>36&&n<43||n>=45?'action':'casual'
const previews=new Map<string,string>()
let drawCount=0
function search(){
  const token=++drawCount
  const text=input('search').value.trim().toLowerCase(),category=select('category').value
  const queue:{n:number,el:HTMLElement}[]=[]
  const rows=keys.flatMap((k,n)=>{
    const a=presets[k]!
    if(category&&categories(n)!==category||!((a.name+' '+k).toLowerCase().includes(text)))return []
    const b=document.createElement('button'),m=document.createElement('span')
    b.dataset.pose=k
    m.className='mini'
    b.append(m,document.createTextNode(a.name))
    mark(b,n===pose)
    b.onclick=()=>{library.close();choose(n)}
    queue.push({n,el:m})
    return [b]
  })
  $('choices').replaceChildren(...rows)
  $('choices').scrollTop=0
  if(!rows.length)$('choices').textContent='No matching poses.'
  function next(){
    if(!library.open||token!==drawCount)return
    for(const {n,el} of queue.splice(0,4)){
      const id=[actor,body,n].join('-')
      let svg=previews.get(id)
      if(!svg){
        svg=lifeSvg(shot(actor,n,undefined,{width:260,height:300,pass:'silhouette'},body))
        if(previews.size>130)previews.clear()
        previews.set(id,svg)
      }
      el.innerHTML=svg
    }
    if(queue.length)requestAnimationFrame(next)
  }
  requestAnimationFrame(next)
}
click('browse',()=>{input('search').value='';select('category').value='';library.showModal();search()})
input('search').oninput=search
change('category',search)

function save(name:string,contents:string,mime:string){
  const blob=new Blob([contents],{type:mime})
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download=name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),6000)
}
const leftExport=()=>select('exportMode').value==='old'
function filename(){
  const left=leftExport()
  const tag=name(actor)+'-'+action().name.replace(/\W+/g,'-')+'-'+frame(left)+'-'+job(left).method+'-'+pass+'-az'+turn+'-el'+pitch+(usesChanges(left)?'-edited':'')
  button('moves').hidden=!usesChanges(left)||!directLifePose(base(left).pose,copies.get(pose)!).moves.length
  show('filename',tag)
  return tag
}
click('export',()=>{
  const q=select('exportMode')
  q.options[0]!.textContent=current()
  q.options[1]!.textContent=previous()
  q.value='new'
  filename()
  button('refsvg').disabled=slot<0||changed()
  out.showModal()
})
change('exportMode',filename)
click('svg',()=>save(filename()+'.svg',lifeSvg(job(leftExport())),'image/svg+xml'))
click('json',()=>save(filename()+'.json',JSON.stringify(job(leftExport()),null,2)+'\n','application/json'))
click('moves',()=>{
  const left=leftExport()
  if(!usesChanges(left))return
  const result=directLifePose(base(left).pose,copies.get(pose)!)
  save(filename()+'-moves.json',JSON.stringify(result.moves,null,2)+'\n','application/json')
})
click('refsvg',()=>save(filename()+'-reference.svg',measured(job(leftExport()),frame(leftExport()),true),'image/svg+xml'))
const metric=(a:number)=>a.toFixed(2)+'%'
const stat=(title:string,s:SetSummary)=>`<tr><td>${title}</td><td>${metric(s.prior.edge)}</td><td>${metric(s.basic.edge)}</td><td>${metric(s.selected.edge)}</td></tr>`
const first=stats.first,second=stats.second
$('notes').innerHTML=`<p>Each drawing starts with 3D landmarks, rest lengths and radii. The pose file omits the elbows, knees and sampled surface edges. The engine estimates those parts before it draws the clothes.</p>
<h4>How to read the drawings</h4>
<p>Switch on <strong>Show reference</strong> to compare the orange MakeHuman marks with the teal prediction. Switch to Guide for the body construction. The colored clothing includes extra room for fabric and boots.</p>
<p>Every measured view has 24 edge targets. On each forearm and shin, the test compares both sides at a quarter, half and three quarters of the way along the limb. It divides the mean projected distance by standing height.</p>
<h4>Direct a new pose</h4>
<p>Use <strong>Edit pose</strong> to move a wrist, ankle or pelvis. Turn the chest and neck. Use Head to adjust the gaze at a fixed pivot. Drag the paper to see the same pose from another angle. The editor limits the reach of moved contacts. Check balance, collisions and support in a second view.</p>
<p>Choose <strong>Use this pose</strong> to compare it with the starting pose. Changes stay with this action while the page is open. They also apply to other builds, within their own reach limits. Export a drawing recipe to keep the result. The extra moves file replays on the same starting pose with <code>--move</code>.</p>
<h4>Mean edge error</h4><table><thead><tr><th>Views</th><th>Previous</th><th>Simple fit</th><th>Trained</th></tr></thead><tbody>${stat('First 476',first)}${stat('Next 1,316',second)}</tbody></table>
<p>The previous rules use the Force leaning-arm and free-knee directions and its contour rule on these same inputs. The simple fit uses five direction cues and a fitted taper. These are controlled comparisons in a shared renderer.</p>
<p>SkillOpt selected four procedures on validation examples. The fit used 28 poses on eight builds. Validation used nine other poses on two more builds. Both tests use Oru, Ama, Tall and Compact. Each pose appears from seven angles, so the view counts include repeated poses.</p>
<p>On the first test, the trained procedure reduced edge error in 476 of 476 views against the previous rules and in 390 against the simple fit. The elbow error alone was worse than the simple fit. Try either archer pose.</p>
<p>The same procedure then drew 47 additional poses at new angles. It beat the previous rules in ${second.better.toLocaleString('en-US')} views and the simple fit in ${second.betterThanBasic.toLocaleString('en-US')}. Try “Hip turn” for a difficult case.</p>
<h4>Body proportions</h4>
<p>A separate fit used 72 bodies for training and 16 for validation. Across 24 held-out builds, mean absolute relative error was ${metric(stats.form.lengths)} for length cues and ${metric(stats.form.selected)} for the selected rules. The test covers widths and depths at the hips, waist and ribs, plus upper-arm and thigh widths.</p>
<p>These measurements describe geometry. They cannot score expression, costume, balance or acting. Each body is an original MakeHuman preset. Choose another body to see how the costume fits.</p>
<p>Sources include the <a target="_blank" rel="noreferrer" href="https://static.makehumancommunity.org/assets/assetpacks/">MakeHuman CC0 pose packs</a>, <a target="_blank" rel="noreferrer" href="https://github.com/makehumancommunity/mpfb2">MPFB</a> and <a target="_blank" rel="noreferrer" href="https://github.com/microsoft/SkillOpt">Microsoft SkillOpt</a>. Only the source links need internet access.</p>`
click('evidence',()=>about.showModal())
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return
  if(e.metaKey||e.ctrlKey||e.altKey)return
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault()
    aim(((slot<0?action().slot:slot)+(e.key==='ArrowRight'?1:-1)+7)%7)
  }
})
alternate()
choose(1)
