/** The canvas and both downloads share one immutable pose. Use a light
 * projection on drag. Only the latest matching ink can enable Save. */
import type {Drawing,Diagram,State} from './instrument'
import type {Request,Reply} from './worker'
type Mode='slice'|'shoulder'|'ink'|'folds'|'structure'|'neck'|'rough'
type Dial='elevation'|'plane'|'bend'|'swivel'|'roll'|'shrug'
type Range={id:Dial;label:string;lo:number;hi:number;step:number}
const find=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id)! as T
const check=(id:string)=>find<HTMLInputElement>(id)
const write=(id:string,t:string)=>{find(id).textContent=t}
const art=find('board'),svgButton=find<HTMLButtonElement>('save-svg'),planButton=find<HTMLButtonElement>('save-plan')
const initial=JSON.parse(find('bundle').textContent!) as {worker:string;start:State;diagram:Diagram;drawing:Drawing}
const src=URL.createObjectURL(new Blob([initial.worker],{type:'text/javascript'}))
const fast=new Worker(src),slow=new Worker(src)
const home=initial.start
let c={...home},mode:Mode='shoulder',full=false,ghost=true
const key=()=>JSON.stringify(c),print=()=>key()+(mode==='rough'?'_rough':'_ink')
const prints=new Map<string,Drawing>([[print(),initial.drawing]])
const drafts=new Map<string,Diagram>([[key(),initial.diagram]])
function store<T>(cache:Map<string,T>,k:string,data:T,limit:number){
  cache.set(k,data)
  if(cache.size>limit)cache.delete(cache.keys().next().value!)
}
const labelDeg=(v:number)=>String(v)+'°'
const cameras={front:[0,0],turn:[26,-6],side:[90,0],back:[167,6],low:[67,-36]} as const
type Lens=keyof typeof cameras
const camera=(id:Lens)=>({az:cameras[id][0]*(c.side==='left'?1:-1),el:cameras[id][1]})
const poses={rest:14,level:90,high:142,over:169} as const
type Pose=keyof typeof poses
const ranges:Range[]=[
 {id:'elevation',label:'Elevation',lo:0,hi:180,step:1},
 {id:'plane',label:'Direction',lo:-30,hi:110,step:1},
 {id:'bend',label:'Elbow bend',lo:0,hi:153,step:1},
 {id:'swivel',label:'Elbow turn',lo:-130,hi:130,step:1},
 {id:'roll',label:'Forearm roll',lo:-90,hi:175,step:1},
 {id:'shrug',label:'Shrug',lo:-.15,hi:.25,step:.005},
]
const plus=(n:number)=>n>0?'+':''
const heads=(n:number)=>(n<0?'−':'')+Math.abs(n).toFixed(3)+' H'
for(const {id,label,lo,hi,step} of ranges){
 const item=document.createElement('label')
 item.className='line'
 item.htmlFor=id
 item.innerHTML=`<span>${label}</span><output id="n-${id}" for="${id}"></output><input type="range" id="${id}" min="${lo}" max="${hi}" step="${step}" aria-label="${label}">`
 find(id==='elevation'||id==='plane'?'motion':'joint').append(item)
 check(id).oninput=()=>{c[id]=check(id).valueAsNumber;update(165)}
 check(id).onchange=()=>update()
}
const buttons=Array.from(document.querySelectorAll<HTMLButtonElement>('button[data-mode],button[data-side],button[data-view],button[data-model],button[data-pose],button[data-lens]'))
function values(){
 for(const r of ranges){
   const s=check(r.id),v=c[r.id]
   s.value=String(v)
   s.style.setProperty('--pct',((v-r.lo)/(r.hi-r.lo))*100+'%')
   let vLabel=r.id==='shrug'?plus(v)+heads(v):labelDeg(v)
   if(r.id==='plane')vLabel+=v===0?' · side':v===90?' · front':v<0?' · back':v>90?' · across':' · forward'
   write('n-'+r.id,vLabel)
   s.setAttribute('aria-valuetext',vLabel)
 }
 for(const b of buttons){
   const q=b.dataset,look=q.lens?camera(q.lens as Lens):null
   b.setAttribute('aria-pressed',String(q.mode===mode||q.side===c.side||q.model===c.model||
     (q.view!==undefined&&q.view===(full?'full':'focus'))||
     (look!==null&&look.az===c.az&&look.el===c.el)||
     (q.pose!==undefined&&c.elevation===poses[q.pose as Pose])))
 }
 check('both').checked=c.both
 check('coat').checked=c.coat
 check('ghost').checked=ghost
 write('angle',labelDeg(c.az)+' / '+labelDeg(c.el))
}
const red='#b64225',blue='#096b76',gold='#936b36',ink='#272236'
const info:Record<Mode,{topic:string;tip:string;keys:[string,string][]}>={
 shoulder:{topic:'Shoulder girdle',tip:'Follow the outer end of the collarbone. It rises as the blade turns. Now reach forward and watch the blade slide around the ribs.',
     keys:[[red,'Collarbone'],[blue,'Shoulder blade']]},
 slice:{topic:'Across the ribs',tip:'The red cut passes through the lower tip of the shoulder blade. Track the blue point between the rib cage and the back as you raise the arm.',
     keys:[[blue,'Blade tip'],[gold,'Rib cage'],[ink,'Skin']]},
 ink:{topic:'Silhouette',tip:'Check the curve from the neck over the shoulder. Follow the other edge of the arm down the ribs. Try the same pose with a sleeve.',keys:[]},
 folds:{topic:'Armpit',tip:'The chest and back form two folds. Look up between them from the low view. The shoulder cap wraps over the outside of the arm.',
     keys:[[red,'Chest fold'],[blue,'Back fold'],[gold,'Deltoid']]},
 neck:{topic:'Head and neck',tip:'Follow the red muscle from behind the ear to the chest. Compare it with the blue slope that reaches the outer end of the collarbone.',
     keys:[[red,'Sternocleidomastoid'],[blue,'Trapezius'],[gold,'Collarbone']]},
 structure:{topic:'Arm and forearm',tip:'Bend the elbow, then roll the forearm. Notice how the radius turns toward the thumb. The ulna leads back to the point of the elbow.',
     keys:[[red,'Radius'],[blue,'Ulna'],[gold,'Elbow']]},
 rough:{topic:'Construction',tip:'Place the rib cage above the pelvis. Connect the two with the spine. Follow the collarbone to the arm before you draw the elbow.',
     keys:[[ink,'Construction lines']]},
}
function lesson(){
 const entry=info[mode]
 write('study-no','11  /  '+entry.topic)
 write('lesson',entry.tip)
 const legend=find('legend')
 const parts=entry.keys.map(([color,name])=>`<span><i style="--key:${color}"></i>${name}</span>`)
 if(ghost)parts.push('<span class="dash"><i style="--key:#897970"></i>At rest</span>')
 legend.innerHTML=parts.join('')
 legend.hidden=!parts.length
}
function compose(d:Diagram,artwork?:Drawing){
 const box=d.views[full?'full':mode==='structure'?'arm':mode==='neck'?'neck':'chest']
 const overlay=mode==='ink'||mode==='rough'?'':d[mode]
 const base=artwork?
    `<g id="drawing" transform="scale(${1000/artwork.size})">${artwork.groups}</g>`:
    `<g id="preview" opacity=".54">${d.wire}</g>`
 const title=info[mode].topic+' · '+c.model+' · '+(c.both?'both arms':c.side+' arm')+' at '+c.elevation+'°'
 const plate=`<rect x="-500" y="-500" width="2000" height="2000" fill="#fffdf8"/>${base}<g id="construction" stroke-linecap="round" stroke-linejoin="round">${ghost?d.ghost:''}${overlay}</g>`
 const root=`<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${title}"`
 if(mode==='slice'){
    const status=d.section.covered?'FROM ABOVE':'CHECK THE FIT'
    return `${root} viewBox="0 0 1440 1000" width="2880" height="2000"><title>${title}</title>
     <rect width="1440" height="1000" fill="#fffdf8"/>
     <svg x="0" y="0" width="820" height="1000" viewBox="${box.join(' ')}" overflow="hidden">${plate}</svg>
     <path d="M832 124V878" stroke="#d6d1c5" stroke-width="2"/>
     <g id="rib-section" font-family="Arial, sans-serif" fill="#424752" text-anchor="middle">
       <text x="1135" y="147" fill="#0c6b74" font-size="24" font-weight="bold" letter-spacing="3">${status}</text>
       <text x="1135" y="260" font-size="25">Front</text>
       <g transform="translate(809 160) scale(.652)">${d.section.axial}</g>
       <text x="1135" y="771" font-size="25">Back</text>
     </g></svg>`
 }
 return `${root} viewBox="${box.join(' ')}" width="2200" height="2200"><title>${title}</title>${plate}</svg>`
}
let failure=''
function present(){
 const d=drafts.get(key()),sheet=prints.get(print()),ready=Boolean(d&&sheet&&!failure)
 art.setAttribute('aria-busy',String(!ready&&!failure))
 svgButton.disabled=planButton.disabled=!ready
 find('busy').hidden=!!failure||ready
 find('error').hidden=!failure
 write('error',failure)
 if(!d)return
 write('rise',plus(d.rise)+heads(d.rise))
 write('turn',labelDeg(+d.lift.toFixed(1)))
 write('length',heads(d.span))
 art.innerHTML=compose(d,sheet)
}
let active='',preview='',timer=0,requested=''
const submit=(w:Worker,k:string,light:boolean)=>{
 const req:Request={key:k,state:c,preview:light,rough:mode==='rough'}
 w.postMessage(req)
}
function diagram(){
 if(preview||drafts.has(key())||failure)return
 preview=key()
 submit(fast,preview,true)
}
function render(){
 if(!requested||requested!==print()||active||prints.has(requested)||failure)return
 active=requested
 submit(slow,active,false)
}
function update(delay=0){
 failure=''
 window.clearTimeout(timer)
 requested=''
 values();lesson();present()
 diagram()
 if(!prints.has(print()))timer=window.setTimeout(()=>{requested=print();render()},delay)
}
function receive({data:r}:MessageEvent<Reply>){
 if(r.preview)preview=''
 else active=''
 if(r.error&&r.key===(r.preview?key():print()))failure=r.error
 if(r.diagram)store(drafts,r.key,r.diagram,28)
 if(r.drawing)store(prints,r.key,r.drawing,14)
 if(r.key===(r.preview?key():print()))present()
 diagram();render()
}
fast.onmessage=slow.onmessage=receive
fast.onerror=slow.onerror=()=>{failure='The drawing engine stopped. Reopen the study to try again.';present()}
for(const b of buttons)b.onclick=()=>{
 const d=b.dataset
 if(d.side&&d.side!==c.side){c.side=d.side as State['side'];c.az*=-1}
 if(d.pose)c.elevation=poses[d.pose as Pose]
 if(d.mode)mode=d.mode as Mode
 if(d.model)c.model=d.model as State['model']
 if(d.lens)Object.assign(c,camera(d.lens as Lens))
 if(d.view)full=d.view==='full'
 update()
}
for(const id of ['coat','both'] as const)check(id).onchange=()=>{c[id]=check(id).checked;update()}
check('ghost').onchange=()=>{ghost=check('ghost').checked;update()}
find('reset').onclick=()=>{c={...home};full=false;mode='shoulder';ghost=true;update()}
const view=(az:number,el:number,delay:number)=>{
 c.az=Math.round((((az+180)%360)+360)%360-180)
 c.el=Math.max(-77,Math.min(77,Math.round(el)))
 update(delay)
}
let drag:{id:number;x:number;y:number;az:number;el:number}|undefined
art.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,az:c.az,el:c.el}
 art.setPointerCapture(e.pointerId)
}
art.onpointermove=e=>{
 if(!drag||e.pointerId!==drag.id)return
 const s=210/Math.max(320,Math.min(art.clientWidth,art.clientHeight))
 view(drag.az+(drag.x-e.clientX)*s,drag.el+(e.clientY-drag.y)*s,200)
}
const stop=(e:PointerEvent)=>{
 if(!drag||e.pointerId!==drag.id)return
 drag=undefined;update()
}
art.onpointerup=art.onpointercancel=art.onlostpointercapture=stop
art.onkeydown=e=>{
 const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft')
 const dy=Number(e.key==='ArrowUp')-Number(e.key==='ArrowDown')
 if(dx||dy){e.preventDefault();const n=e.shiftKey?1:5;view(c.az+dx*n,c.el+dy*n,125)}
}
function save(svg:boolean){
 const d=drafts.get(key()),q=prints.get(print())
 if(!d||!q||failure)return
 const a=document.createElement('a')
 a.download='arm-'+c.side+'-'+c.elevation+'-'+c.plane+'-'+mode+(svg?'.svg':'.json')
 a.href=URL.createObjectURL(new Blob([svg?compose(d,q):JSON.stringify(q.plan,null,2)+'\n'],
   {type:svg?'image/svg+xml':'application/json'}))
 document.body.append(a);a.click();a.remove()
 window.setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
svgButton.onclick=()=>save(true)
planButton.onclick=()=>save(false)
update()
