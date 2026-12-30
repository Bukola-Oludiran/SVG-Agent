import {dist} from '../../src/construction/space'
import reference from './comparison.json'
import {studyView,type StudyActor,type StudyView,type Study} from '../../src/construction/force/view'
import {studyArt} from '../../src/construction/force/drawing'
import {colors,type Pass} from '../../src/construction/force/pen'
import {benchMotion,timing,listenMotion} from '../../src/construction/force/timing'
import {forceRule} from '../../src/construction/force/policy'
import {forceFlow} from '../../src/construction/force/flow'
import type {ForceRequest} from '../../src/construction/force/pose'
import type {Lesson} from '../../src/construction/lessons'
import type {Route} from '../../src/construction/force/flow'

type Card=Lesson&{image:string;plan:unknown;name:string}
type Result={first:{mae:number};selected:{mae:number};wins:number;count:number}
declare const ATLAS:{actors:Record<'oru'|'ama',StudyActor>;lessons:Card[];score:{
  train:Result;validation:Result;test:Result;cases:(Result&{id:string})[]}}
const $=(id:string)=>document.getElementById(id)!
const input=(id:string)=>$(id) as HTMLInputElement
const value=(id:string)=>input(id).value
const set=(id:string,val:string)=>{input(id).value=val}
const txt=(id:string,str:string)=>{$(id).textContent=str}
const all=(selector:string)=>[...document.querySelectorAll<HTMLElement>(selector)]
const tick=(id:string)=>input(id).checked
const act=(id:string,cb:()=>void)=>{$(id).onclick=cb}
const number=(i:number)=>String(i).padStart(2,'0')
const frames=timing.frames
const atlas=ATLAS.lessons
const thumb=(obj:object)=>JSON.stringify(obj,null,2)+'\n'
function save(name:string,blob:string,mime='application/json'){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([blob],{type:mime}))
 a.download=name
 document.body.append(a)
 a.click()
 a.remove()
 setTimeout(()=>URL.revokeObjectURL(a.href),3200)
}
let who:'oru'|'ama'='oru',active=0,topic='force-prop'
let request:ForceRequest,view:StudyView,body:StudyActor
type Clock=ReturnType<typeof benchMotion>
let rigBody:StudyActor,rigSource:object|undefined
let run:Clock,alternate:Clock,rigMotion:Clock,running=false,handle=0,preview=true
const otherActor=()=>who==='oru'?'ama':'oru'
const action=()=>value('action')
const isBench=()=>action()==='bench'
const animated=()=>isBench()||action()==='listen'
const frame=()=>Number(value('time'))
const cap=(k:string)=>k.charAt(0).toUpperCase()+k.slice(1)
const asFrame=(x:number)=>Math.max(0,Math.min(frames-1,Math.round(x)))
const named:Record<string,string>={
  'left-bow':'Bow to the left','right-bow':'Bow to the right',
  'left-to-right':'Left ribs to right hip','right-to-left':'Right ribs to left hip'
}
const poseLabels:Record<string,string>={
  flow:'Follow the turn through the torso.',volume:'The bands turn with the masses.',
  support:'The inset shows the support area from above.',silhouette:'Look for the air between the limbs.',
  other:'Same joints and support, new angle.',even:'Both edges receive an equal bow.'
}
const posePrompts:Record<string,string>={
  notice:'The eyes turn first. Follow the small tilt of the ear before the arm moves.',
  reach:'Trace the arc of the wrist from the belt. The elbow folds as the ribs turn over the hips.',
  answer:'A small nod leads the response. Keep the listening hand close to the ear.',
  wait:'The hand rests at the high hip. The other knee softens. Compare the shoulder line with the belt.',
  listen:'Follow the cupped hand to the ear. Check the space between the other arm and the body.',
  sit:'The stool takes part of the weight. Follow the apron from the waist onto the thighs.',
  touch:'The palm finds the bench. The feet can still support the body on their own.',
  lean:'Keep the palm fixed. Follow the change in direction from the shoulder through the elbow.',
  lift:'The wing turns at the wrist. As Pip leaves the hand, the figure starts to recover.',
  push:'The elbow opens and the head rises. The heels and the contact on the bench stay put.',
  settle:'The feet can take over again. The hand has stayed at the same point through the change.'
}
function resetMotion(){
  body=ATLAS.actors[who]
  $('piece').innerHTML=action()==='listen'?'A sound in the <i>workshop</i>':
    action()==='wait'?'Waiting on <i>one hip</i>':action()==='sit'?'At the <i>workbench</i>':'The weight of <i>a hand</i>'
  $('birdOption').hidden=!(isBench()||action()==='sit')
  const options={side:value('side') as 'right'|'left',path:value('route') as Route}
  const make=isBench()?benchMotion:listenMotion
  run=make(body,options)
  alternate=make(ATLAS.actors[otherActor()],options)
  rigBody={...body,segments:reference.reference}
  rigMotion=make(rigBody,options)
  const cues:[number,string][]=isBench()?[[0,'Touch'],[44,'Lean'],[63,'Lift'],[84,'Push'],[107,'Settle']]:
    [[0,'Wait'],[19,'Look'],[39,'Reach'],[61,'Listen'],[107,'Nod']]
  all('[data-seek]').forEach((button,i)=>{
    const [f,word]=cues[i]!
    button.dataset.seek=String(f)
    button.textContent=word
    if(i>0&&i<cues.length-1)button.style.left=String(f*100/(frames-1))+'%'
  })
}
/** Project two complete solves into the same view. A straight overlay
 * between the joint centers is enough to show the different split. */
function compareRig(original:Study,changed:Study){
  const side=original.side
  const jointLine=(v:Study,limb:string[],reference:boolean)=>{
    const points=limb.map(n=>v.joint(side+n))
    const [x,y]=points[1]!
    const line=points.map(p=>p.map(u=>u.toFixed(2)).join(',')).join(' ')
    const hue=reference?'#00716d':'#bd421f'
    const dash=reference?'':' stroke-dasharray="6 6"'
    return {paper:'<polyline points="'+line+'" fill="none" stroke="white" stroke-width="9"/>',edge:
      '<polyline points="'+line+'" fill="none" stroke="'+hue+'" stroke-width="4.5"'+dash+'/>',dot:
      '<circle cx="'+x+'" cy="'+y+'" r="'+(reference?6.3:10)+'" stroke="'+(reference?'white':hue)+'" fill="'+(reference?hue:'none')+'" stroke-width="'+(reference?2:3.7)+'"/>'}
  }
  const bodies=[['Shoulder','Elbow','Wrist'],['Hip','Knee','Ankle']]
  const guide=bodies.map(names=>{
    const a=jointLine(original,names,false),b=jointLine(changed,names,true)
    return a.paper+b.paper+a.edge+b.edge+a.dot+b.dot
  }).join('')
  const shift=(name:string)=>{
    const where=(v:Study)=>v.space.point(v.j[side+name]!)
    return (dist(where(original),where(changed))/original.s.scale).toFixed(2)+' H'
  }
  txt('rigDistance','Elbow '+shift('Elbow')+' · Knee '+shift('Knee')+' · Wrist '+shift('Wrist'))
  return '<g opacity=".46">'+studyArt(changed)+'</g><g data-part="joint-comparison"'+
    (original.mirror===1?'':' transform="translate(660 0) scale(-1 1)"')+'>'+guide+'</g>'
}
function refresh(){
  const f=frame(),bench=isBench(),a=action(),angle=Number(value('angle'))
  const pip=tick('pip')&&(bench||a==='sit')
  const scene=animated()?run(f):undefined
  request=scene?.request??{beat:a as ForceRequest['beat'],side:value('side') as 'right'|'left',path:value('route') as Route}
  view={...scene?.view,azimuth:angle,pip:pip?(scene?.view.pip??true):false,
    material:value('material') as StudyView['material'],pass:value('right') as Pass}
  const mode=value('left')
  const v=studyView(body,request,view)
  const paired=mode==='cast',measured=mode==='mpfb'
  $('rigInfo').hidden=!measured
  const match=animated()?(paired?alternate(f):measured?rigMotion(f):undefined):undefined
  const secondary:StudyView=paired||measured?{...view,...match?.view,pip:pip?(match?.view.pip??true):false}:
    mode==='other'?{...view,azimuth:angle>44?angle-20:angle+29}:
    mode==='even'?{...view,shape:'even'}:{...view,pass:mode as Pass}
  const second=paired||measured?studyView(measured?rigBody:ATLAS.actors[otherActor()],match?.request??request,secondary):
    mode==='other'||mode==='even'?studyView(body,request,secondary):
    {...v,pass:secondary.pass!,c:colors(secondary.pass!,v.ama),view:secondary}
  const open='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 660 880" width="660" height="880" stroke-linejoin="round" stroke-linecap="round" role="img">'
  rigSource=measured?{format:'force-study/v1',actor:rigBody,request:match?.request??request,
    view:{...secondary,shape:forceRule},frame:animated()?f:undefined}:undefined
  const study=measured?compareRig(v,second):studyArt(second)
  $('a').innerHTML=open+'<title>'+cap(paired?otherActor():who)+' · '+mode+'</title>'+study+'</svg>'
  $('b').innerHTML=open+'<title>'+cap(who)+' · '+view.pass+'</title>'+studyArt(v)+'</svg>'
  const beat=a==='listen'?(f<10?'wait':f<25?'notice':f<55?'reach':f<80?'listen':'answer'):
    !bench?a:f<=11?'touch':f<59?'lean':f<=65?'lift':f<=87?'push':'settle'
  const headline:Record<string,string>={touch:'First touch',lean:'Take the weight',lift:pip?'Takeoff':'The turn',push:'Push back',settle:'Settle',sit:'At the stool',wait:'At ease',listen:'Listen',notice:'A sound',reach:'Reach',answer:'Answer'}
  txt('cue',headline[beat]!)
  txt('prompt',beat==='lift'&&!pip?'Watch the open hand move before the body has settled.':
    a==='sit'&&who==='oru'?'The seat carries part of the weight. Compare the two feet and the angle of each shin.':posePrompts[beat]!)
  const reading=forceFlow(v.pose,request.path,v.s.rhythm?.leg)
  txt('acap',measured?'Teal dots show MPFB. Rust rings show the original joints.':paired?cap(otherActor())+' · same action and camera angle.':mode==='flow'?named[reading.route]+' · red shows the main action.':
    mode==='other'?secondary.azimuth+'° · '+poseLabels[mode]:poseLabels[mode]!)
  txt('bcap',cap(who)+(pip?' and Pip':'')+' · '+angle+'° · '+(view.pass==='ink'?'clean line':view.pass==='color'?'flat color':'silhouette'))
  txt('degrees',angle+'°')
  txt('clock',String(f).padStart(3,'0')+' / 107')
  input('prev').disabled=f<=0
  input('next').disabled=f>=frames-1
  $('transport').hidden=!animated()
  input('pip').disabled=!bench&&a!=='sit'
  txt('sideName',bench?'Bench hand':a==='sit'?'Near side':a==='listen'?'Listening side':'Loaded side')
  const weight=v.r.support
  const margin=weight.bearing?.without??weight.margin??0
  const left=margin/(v.s.scale||1)
  const unit=(Math.abs(left)<.005?'0.00':(left>0?'+':'−')+Math.abs(left).toFixed(2))
  txt('margin',unit+' H')
  const prop=a==='sit'?'stool':'bench'
  txt('basis',weight.bearing?'Without the '+prop:'Over the feet')
  $('margin').style.color=left<0?'var(--amber)':'var(--teal)'
  txt('observation',(!weight.bearing?(left<0?'The estimated center falls outside the foot area.':'The estimated center falls inside the foot area.'):
    left<0?'Without the '+prop+', the estimated center falls outside the foot area.':
      'The estimated center still falls inside the foot area without the '+prop+'.')+' The margin uses head lengths (H). This is a static check.')
  topic=mode==='volume'?'force-surface':mode==='even'?'force-stagger':mode==='silhouette'?'force-shape':
    mode==='other'?'force-overlap':a==='sit'?'force-prop':a==='wait'?'force-fork':a==='listen'?'force-sequence':
    f<12?'force-gravity':f>58&&f<83&&pip?'force-wing':f>82?'force-leader':mode==='flow'?'force-rhythm':'force-prop'
  txt('learnMore','Read “'+atlas.find(x=>x.id===topic)!.title+'”')
  for(const t of all('[data-seek]'))t.classList.toggle('current',Number(t.dataset.seek)===f)
  for(const t of all('#actor button'))t.setAttribute('aria-pressed',String(who===t.dataset.value))
}
function pause(){
  running=false;cancelAnimationFrame(handle);txt('play','▶');$('play').setAttribute('aria-label','Play study')
}
function seek(f:number){preview=false;pause();set('time',String(asFrame(f)));refresh()}
function play(){
 if(running){pause();return}
 if(preview||frame()===frames-1){set('time','0');refresh()}
 preview=false
 const start=performance.now(),at=frame()
 running=true
 txt('play','Ⅱ');$('play').setAttribute('aria-label','Pause study')
 function update(now:number){
    if(!running)return
    const f=asFrame(at+(now-start)*timing.fps/1000)
    if(f!==frame()){set('time',String(f));refresh()}
    if(f>=frames-1)pause()
    else handle=requestAnimationFrame(update)
 }
 handle=requestAnimationFrame(update)
}
function sync(){
  pause()
  resetMotion()
  refresh()
}
function defaults(){
  who='oru';preview=true
  for(const [id,s] of Object.entries({angle:'55',time:'44',left:'flow',right:'ink',action:'bench',route:'auto',side:'right',material:'canvas'}))set(id,s)
  input('pip').checked=true;sync()
}
for(const button of all('#actor button')){
  button.onclick=()=>{who=button.dataset.value as typeof who;set('material',who==='ama'?'soft':'canvas');sync()}
}
act('reset',defaults);act('play',play);act('prev',()=>seek(frame()-1));act('next',()=>seek(frame()+1))
for(const t of all('[data-seek]'))t.onclick=()=>seek(Number(t.dataset.seek))
for(const key of ['pip','angle','time','material','right','left'])input(key).oninput=()=>{if(key==='time')preview=false;pause();refresh()}
input('route').onchange=()=>{set('left','flow');sync()}
input('action').onchange=()=>{
  set('angle',isBench()?'55':action()==='sit'?'48':'36')
  preview=true
  if(animated())set('time',isBench()?'44':'61')
  if(action()==='sit'&&!['cast','mpfb'].includes(value('left')))set('left','support')
  if(action()==='listen'&&value('left')==='support')set('left','flow')
  sync()
}
input('side').onchange=sync
const stem=(name=who)=>name+'-'+action()+(animated()?'-'+String(frame()).padStart(3,'0'):'')
act('saveLeft',()=>save(stem(value('left')==='cast'?otherActor():who)+'-'+value('left')+'.svg',$('a').innerHTML,'image/svg+xml'))
act('saveRight',()=>save(stem()+'-'+value('right')+'.svg',$('b').innerHTML,'image/svg+xml'))
act('saveRig',()=>{if(rigSource)save(stem()+'-mpfb-source.json',thumb(rigSource))})
act('saveSource',()=>{
  const drawing={format:'force-study/v1',actor:body,request,
    view:{...view,shape:forceRule},frame:animated()?frame():undefined}
  save(stem()+'-source.json',thumb(drawing))
})
act('savePose',()=>{
  const v=studyView(body,request,view)
  save(stem()+'-plan.json',thumb({camera:{projection:'orthographic',span:880*v.s.scale/v.zoom,target:v.cam.view.target,azimuth:v.azimuth,elevation:v.elevation},
    medium:'digital',layers:['ink'],items:[v.s,...v.objects]}))
})
function go(id:string){
 pause()
 for(const t of all('main>section'))t.hidden=t.id!==id
 for(const t of all('[data-page]'))t.setAttribute('aria-selected',String(t.dataset.page===id))
 txt('hint',id==='desk'?'Use the arrow keys to step through the action.':id==='library'?'Search with printed pages such as p25 or PDF pages such as F42.':'Scores use the five held-out pages.')
 window.scrollTo(0,0)
}
for(const t of all('[data-page]'))t.onclick=()=>go(t.dataset.page!)
let found:number[]=[]
function card(i:number,scroll=true){
 if(i<0||i>=atlas.length)return
 active=i
 const lesson=atlas[i]!,book=lesson.pages.map(n=>n-17)
 txt('lessonTitle',lesson.title)
 txt('loc',number(i+1)+'  /  '+lesson.area)
 txt('do',lesson.draw);txt('check',lesson.inspect);txt('revise',lesson.revise)
 txt('origin','Print pp. '+book.join('–')+'   ·   PDF pp. '+lesson.pages.join('–'))
 txt('label',lesson.name+'   ·   '+lesson.support)
 const image=$('example') as HTMLImageElement
 image.src=lesson.image;image.alt=lesson.title+' · '+lesson.example
 for(const b of all('#methods button'))b.classList.toggle('on',Number(b.dataset.i)===i)
 const el=document.querySelector('#methods button.on') as HTMLElement|null
 if(scroll&&el){
   const y=el.getBoundingClientRect(),r=$('methods').getBoundingClientRect()
   if(y.top<r.top||y.bottom>r.bottom)$('methods').scrollTop+=y.top-r.top-64
 }
 input('back').disabled=found.indexOf(i)<=0;input('forward').disabled=found.indexOf(i)===found.length-1
 $('goStudio').hidden=!lesson.force&&!['force-wing','force-seam','force-sequence','force-straight','force-stagger','force-applied','force-rhythm','force-shape','force-overlap'].includes(lesson.id)
}
function index(){
 const search=value('query').trim().toLowerCase()
 const match=search.match(/^(?:(?:force|mattesi)\s*)?(p|f|pdf|page)?\.?\s*(\d+)$/)
 const page=match?Number(match[2])+(['pdf','f'].includes(match[1]!)?0:17):0
 let last='',chapter=0
 found=[]
 $('methods').replaceChildren()
 for(const [i,l] of atlas.entries()){
   if(match?(page<l.pages[0]||page>l.pages[1]):!search.split(/\s+/).every(term=>[l.id,l.area,l.title,l.tags,l.draw,l.inspect,l.revise].join(' ').toLowerCase().includes(term)))continue
   if(last!==l.area){
     chapter++;last=l.area
     const label=document.createElement('div')
     label.className='group';label.textContent=(search?'':number(chapter)+'   ')+l.area
     $('methods').append(label)
   }
   found.push(i)
   const button=document.createElement('button');button.dataset.i=String(i)
   const n=document.createElement('span');n.textContent=number(i+1)
   button.append(n,l.title)
   button.onclick=()=>card(i)
   $('methods').append(button)
 }
 const empty=found.length===0
 document.querySelector<HTMLElement>('.article')!.hidden=empty
 if(empty)txt('methods','No matching exercise. Try “calf” or “p25”.')
 else card(found.includes(active)?active:found[0]!,false)
}
input('query').oninput=index
act('back',()=>card(found[found.indexOf(active)-1]??-1))
act('forward',()=>card(found[found.indexOf(active)+1]??-1))
act('studyPlan',()=>save(atlas[active]!.id+'.json',thumb(atlas[active]!.plan as object)))
act('learnMore',()=>{set('query','');index();go('library');card(atlas.findIndex(l=>l.id===topic))})
act('goStudio',()=>{
 const l=atlas[active]!
 defaults()
 const beat=l.id==='force-sequence'?'listen':l.force?.beat??'lean'
 if(l.example==='ama'){who='ama';set('material','soft')}
 if(['sit','listen','wait'].includes(beat)){set('action',beat);set('angle',beat==='sit'?'48':'36')}
 set('left',/straight|stagger/.test(l.id)?'even':/gravity|prop|fork/.test(l.id)?'support':
   /overlap/.test(l.id)?'other':/shape/.test(l.id)?'silhouette':/seam|blind|surface/.test(l.id)?'volume':'flow')
 set('time',beat==='listen'?'39':beat==='touch'?'0':beat==='push'?'83':l.id==='force-wing'?'72':'44')
 go('desk');sync()
})
const results=ATLAS.score
const {first,selected,wins,count}=results.test
txt('gain',((1-selected.mae/first.mae)*100).toFixed(1)+'% less error')
txt('gainText','The fitted rule came closer in '+wins+' examples and moved farther away in '+(count-wins)+'. All four misses were lower legs. Keep the curve editable and check the silhouette in the actual pose.')
for(const split of ['train','validation','test'] as const){
 const r=results[split]
 $('numbers').insertAdjacentHTML('beforeend','<tr><td>'+cap(split)+'</td><td>'+r.count+'</td><td>'+r.first.mae.toFixed(3)+'</td><td>'+r.selected.mae.toFixed(3)+'</td></tr>')
}
const chart=['<line x1="296" y1="16" x2="296" y2="308" stroke="#878b87"/>']
for(const [i,r] of results.cases.entries()){
 const d=r.first.mae-r.selected.mae,y=32+i*26.4
 const label='p. '+r.id.replace('-leg',' · Calf ').replace('-arm',' · Forearm')
 chart.push(`<text x="19" y="${y+4}">${label}</text><rect x="${296+Math.min(0,d*1270)}" y="${y-5}" width="${Math.abs(d)*1270}" height="10" fill="${d>0?'#176d61':'#c35734'}"/><text x="482" text-anchor="end" y="${y+4}">${d>0?'+':''}${d.toFixed(3)}</text>`)
}
$('chart').innerHTML=chart.join('')
act('compare',()=>{defaults();set('action','wait');set('angle','37');set('left','even');sync();go('desk')})
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||/INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement).tagName))return
  const n=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0
  if(!$('desk').hidden&&animated()){
    if(n){e.preventDefault();seek(frame()+n)}
    if(e.key===' '&&(e.target as HTMLElement).tagName!=='BUTTON'){e.preventDefault();play()}
  }else if(!$('library').hidden&&n)card(found[found.indexOf(active)+n]??-1)
})
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
index()
defaults()
if(location.hash==='#mpfb'){
  set('action','listen')
  set('time','61')
  set('angle','55')
  set('left','mpfb')
  sync()
}
