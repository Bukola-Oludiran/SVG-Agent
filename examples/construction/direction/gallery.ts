import type {Pack} from './build.mts'
type Part='mouth'|'ear'
type Detail='head'|Part
type Drawing=Pack['drawings'][string]
const el=(id:string)=>document.getElementById(id)!
const input=(id:string)=>el(id) as HTMLInputElement
const btn=(id:string)=>el(id) as HTMLButtonElement
const title=(id:string,s:string)=>{el(id).textContent=s}
const stock=JSON.parse(el('stock').textContent!) as Pack
const {drawings,views,studies,turns,cuts,report,cues}=stock
el('stock').remove()
const match=matchMedia('(max-width: 900px)')
const tabs=Array.from(document.querySelectorAll<HTMLButtonElement>('nav button'))
const fragment=new URLSearchParams(location.hash.slice(1))
const read=(k:string,options:string[],fallback:string)=>{
 const s=fragment.get(k)
 return s&&options.includes(s)?s:fallback
}
let tab=read('study',tabs.map(t=>t.dataset.tab!),'turn')
let pos=turns.indexOf(Number(read('angle',turns.map(String),'-36')))
let act=read('expression',['grin','arc','speak'],'grin')
let elev=read('height',['level','above'],'above')
let detail=read('detail',['head','mouth','ear'],'head') as Detail
let part=read('part',['ear','mouth'],'mouth') as Part
let sheet=Number(read('page',studies.map((_,i)=>String(i)),'0'))
let cue=read('cue',cues.map(c=>c.id),'focus')
let stage=read('stage',['finish','clean','silhouette'],'finish')
let zoomFit=false
input('guides').checked=fragment.get('guides')==='on'
input('probe').value=read('section',Array.from({length:37},(_,i)=>String(i)),'18')
const use=(id:string)=>drawings[id]!
function group(id:string,options:[string,string][],change:(s:string)=>void){
 const holder=el(id)
 holder.setAttribute('role','group')
 const all=options.map(([v,label])=>{
   const b=document.createElement('button')
   b.textContent=label;b.value=v
   b.onclick=()=>{change(v);refresh()}
   holder.append(b)
   return b
 })
 return (value:string)=>all.forEach(b=>b.setAttribute('aria-pressed',String(value===b.value)))
}
const actions=group('act',[['grin','Grin'],['arc','Closed smile'],['speak','Speaking']],s=>act=s)
const heights=group('elev',[['level','Eye level'],['above','8° above']],s=>elev=s)
const details=group('detail',[['head','Head'],['mouth','Mouth'],['ear','Ear']],s=>detail=s as Detail)
const features=group('part',[['mouth','Mouth'],['ear','Ear']],s=>part=s as Part)
const pages=group('pageChoice',['Mouth','Ear','36° revision','Tooth arcs','Nose to chin','Skull','Jaw motion'].map((q,i)=>[String(i),q]),s=>sheet=Number(s))
const moods=group('cue',cues.map(({id})=>[id,id[0]!.toUpperCase()+id.slice(1)]),s=>cue=s)
const steps=group('stage',[['clean','Line art'],['silhouette','Silhouette'],['finish','Ink']],s=>stage=s)
const xmlns='http://www.w3.org/2000/svg'
function save(file:string,text:string,json=false){
 const link=document.createElement('a')
 link.download=file+(json?'.json':'.svg')
 link.href=URL.createObjectURL(new Blob([text],{type:json?'application/json':'image/svg+xml;charset=utf-8'}))
 document.body.append(link)
 link.click()
 link.remove()
 setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
// All originals are path drawings. Prefix IDs when several drawings
// appear on one page. Leave source names untouched in single exports.
const prefix=(text:string,id:string)=>text.replaceAll(' id="',' id="'+id+'-')
const mount=(id:string,svg:string)=>{el(id).innerHTML=prefix(svg,id)}
function crop(d:Drawing,box:Detail,marks=''){
 const b=d.study!.boxes[box]
 const body=d.svg.slice(d.svg.indexOf('<g '),d.svg.lastIndexOf('</svg>'))
 return `<svg xmlns="${xmlns}" width="1600" height="1600" viewBox="${b.join(' ')}"><rect x="${b[0]}" y="${b[1]}" width="${b[2]}" height="${b[3]}" fill="white"/>${body}<g stroke-linejoin="round" stroke-linecap="round">${marks}</g></svg>`
}
const angle=()=>turns[pos]!
const id=()=>(elev==='level'?'eye-':'')+act+'-'+(angle()<0?'R':'L')+Math.abs(angle())
const activeDetail=()=>detail==='mouth'&&Math.abs(angle())>90?'head':detail
function portrait(){
 const d=use(id()),s=d.study!,box=activeDetail()
 let ink=''
 if(input('guides').checked){
   const large=box==='head'
   const boost=(q:string)=>large?q.replace(/(stroke-width| r)="([.0-9]+)"/g,(_,attr,v)=>attr+'="'+(Number(v)*1.47).toFixed(2)+'"'):q
   if(box!=='ear'&&Math.abs(angle())<=90)ink+=boost(s.lip)
   if(box!=='mouth')ink+=boost(s.ear)
 }
 return box==='head'&&!ink?d.svg:crop(d,box,ink)
}
function showTurn(){
 const a=angle(),n=Math.abs(a),level=elev==='level',side=a<0?'right':'left'
 const ratio=use(id()).study!.ratio
 const label=a===0?'Front':n+'° '+side
 const kind=a===0?'front view':n===90?(level?'true profile':'side view'):n>90?'rear view':n>=64?'near profile':'three-quarter view'
 title('degree',label)
 title('view-title','Oru   /   '+kind)
 actions(act);heights(elev);details(detail)
 input('yaw').value=String(pos)
 input('yaw').setAttribute('aria-valuetext',label)
 btn('prev').disabled=pos===0
 btn('next').disabled=pos===turns.length-1
 mount('pose',portrait())
 el('pose').setAttribute('aria-label',label+' with '+(act==='arc'?'a closed smile':act==='speak'?'parted lips':'a grin')+', '+activeDetail()+' view.')
 let tip=''
 if(detail==='ear')tip=n<24?'The rim flares away from the skull. The face hides most of the ear bowl.':n>90?'The back of the rim hides the bowl. Watch the lobe stay attached as the skull turns.':'The top tilts back. Follow the rim around the hollow and down to the lobe.'
 else if(n>90)tip='The cheek hides the mouth. The full head shows why. Turn back to 90° or less to see the lips.'
 else if(n===90)tip=level?'In profile, look from the nose base to the upper lip, lower lip, chin fold and chin. Each has its own depth.':'At this height you can see over the lip. Choose Eye level to check the true side profile.'
 else if(n>=64)tip='The cheek starts to hide the far corner. Stop the ink at the visible edge. Construction lines can show the hidden part.'
 else if(!n)tip='With both corners visible, compare the two rises on the upper lip with the fuller lower curve.'
 else tip='The far half of the smile is '+ratio+'% as wide as the near half on the page. This is the horizontal distance from the center to each corner.'
 if(input('guides').checked&&n>=90&&detail==='ear')tip='The guides show the whole ear, including the part hidden behind the rim.'
 title('observation',tip)
}
function turn(i:number){pos=Math.min(turns.length-1,Math.max(0,i));refresh()}
btn('prev').onclick=()=>turn(pos-1)
btn('next').onclick=()=>turn(pos+1)
input('yaw').oninput=()=>turn(input('yaw').valueAsNumber)
input('guides').onchange=()=>refresh()
el('presets').querySelectorAll('button').forEach(b=>{
 b.onclick=()=>{
   const n=Number(b.dataset.y)
   if(n===90||n===0)elev='level'
   turn(turns.indexOf(n*(angle()>0?1:-1)))
 }
})
btn('reset').onclick=()=>{
  elev='above';act='grin';detail='head';input('guides').checked=false
  turn(turns.indexOf(-36))
}
let origin=0,start=0,drag=-1
const face=el('pose')
face.onpointerdown=ev=>{
 if(!ev.isPrimary||ev.button!==0)return
 origin=ev.clientX;start=pos;drag=ev.pointerId
 face.setPointerCapture(drag)
}
face.onpointermove=ev=>{
 if(drag!==ev.pointerId)return
 const step=Math.round((origin-ev.clientX)/(face.clientWidth*.083))
 const index=Math.max(0,Math.min(turns.length-1,start+step))
 if(index!==pos)turn(index)
}
face.onlostpointercapture=()=>drag=-1
btn('savePose').onclick=()=>save('Oru-'+id()+'-'+activeDetail(),portrait())
btn('savePlan').onclick=()=>save('Oru-'+id(),use(id()).plan,true)
const index=()=>input('probe').valueAsNumber
const reading=()=>cuts[part][index()]!
function mapSVG(narrow:boolean,exported=false){
 const section=reading(),oral=part==='mouth'
 const cols=narrow?2:4,w=cols*370,h=412*4/cols
 const teaser=(x:number,y:number,text:string,size=19,color='#272035')=>
    `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-family="Arial, sans-serif">${text}</text>`
 const space=exported?80:0
 let group=exported?teaser(22,49,'ORU   /   '+(oral?'Lip column at '+section.percent+'% of the mouth span':'Ear section at '+section.percent+'% of ear height'),24,'#096776')+
     teaser(793,49,oral?'Red · upper lip       Blue · lower lip':'Red · outer rim       Blue · inner surface',20):''
 const caption=['Front','Turned 36°','Profile',oral?'Vertical cut · enlarged':'Horizontal cut · enlarged']
 for(let i=0;i<4;i++){
   const x=i%cols*370,y=Math.floor(i/cols)*412+space
   group+=`<g transform="translate(${x} ${y})">`
   if(i<3){
     const drawing=use(views[i]!),box=drawing.study!.boxes[part]
     const data=prefix(drawing.svg.slice(drawing.svg.indexOf('<g '),drawing.svg.lastIndexOf('</svg>')),'p'+i)
     const interactive=!exported&&(!oral||i===0)?' data-plot="'+i+'"':''
     group+=`<svg x="10" y="16" width="350" height="350" overflow="hidden" viewBox="${box.join(' ')}">${data}${section.marks[i]}</svg>`
     if(interactive)group+=`<rect${interactive} x="10" y="16" width="350" height="350" fill="transparent" pointer-events="all"/>`
   }else{
     group+=`<svg x="1" y="12" width="366" height="360" overflow="hidden" viewBox="0 0 370 360"><rect width="370" height="360" fill="#f6f4ed"/>${section.slice}</svg>`
   }
   group+=`<text x="185" y="394" font-size="20" fill="${i===3?'#096776':'#232130'}" font-family="Arial, sans-serif" text-anchor="middle">${caption[i]}</text></g>`
 }
 if(exported)group+=teaser(22,h+space+48,oral?'The dashed line marks the support under the lips. The section faces right.':'The section looks down on the right ear. The face points right. The rim rises above the bowl.',19)
 const height=h+2*space
 return `<svg xmlns="${xmlns}" viewBox="0 0 ${w} ${height}" width="${w}" height="${height}" stroke-linecap="round" stroke-linejoin="round"><rect width="100%" height="100%" fill="#fff"/>${group}</svg>`
}
function showMap(){
 const o=part==='mouth',s=reading()
 features(part)
 title('mapTitle',o?'The lip rolls':'The ear cup')
 title('direction',o?'Drag across the front view to move the cut. The two dots follow the crests of the lips around the dental arch.':'Drag up or down the ear to move the cut. The rim and the hollow share a height, but project different distances from the skull.')
 title('red',o?'Upper lip':'Outer rim')
 title('blue',o?'Lower lip':'Inner surface')
 title('where',s.percent+(o?'% across the mouth':'% up the ear'))
 title('first',o?'Near corner':'Lobe')
 title('last',o?'Far corner':'Top')
 title('stat',o?'Lip opening':'Rim to bowl')
 title('number',s.span.toFixed(2)+'%')
 title('cutHelp',o?'The enlarged cut faces right. The dashed line marks the surface under the lips. Dots remain visible when the near lip hides the far one.':'The enlarged cut looks down on the right ear. The face points right. The dashed line shows the back of the cup. Rim to bowl measures the difference in outward depth.')
 input('probe').setAttribute('aria-valuetext',el('where').textContent!)
 mount('mapart',mapSVG(match.matches))
}
const map=el('mapart')
let held:{id:number,view:number,rect:DOMRect}|undefined
function locate(ev:PointerEvent){
 if(!held||held.id!==ev.pointerId)return
 const {rect,view}=held
 const u=part==='mouth'?(ev.clientX-rect.left)/rect.width:(ev.clientY-rect.top)/rect.height
 const options=cuts[part]
 let best=0
 for(let i=1;i<options.length;i++){
   if(Math.abs(options[i]!.positions[view]!-u)<Math.abs(options[best]!.positions[view]!-u))best=i
 }
 if(best!==index()){input('probe').value=String(best);refresh()}
}
map.onpointerdown=ev=>{
 if(!ev.isPrimary||ev.button!==0||!(ev.target instanceof Element))return
 const plot=ev.target.closest('rect[data-plot]')
 if(!plot)return
 held={id:ev.pointerId,rect:plot.getBoundingClientRect(),view:Number(plot.getAttribute('data-plot'))}
 map.setPointerCapture(ev.pointerId)
 locate(ev)
}
map.onpointermove=locate
map.onlostpointercapture=()=>{held=undefined}
input('probe').oninput=()=>refresh()
btn('center').onclick=()=>{input('probe').value='18';refresh()}
btn('saveSection').onclick=()=>save('Oru-'+part+'-'+reading().percent+'pct',mapSVG(false,true))
match.onchange=()=>{if(tab==='map')showMap()}
function showPages(){
 pages(String(sheet))
 const entry=studies[sheet]!
 mount('plate',entry.svg)
 el('plate').setAttribute('aria-label',entry.id)
}
btn('saveSheet').onclick=()=>{const t=studies[sheet]!;save(t.id,t.svg)}
const dialog=el('zoom') as HTMLDialogElement
btn('openSheet').onclick=()=>{
 mount('fullPlate',studies[sheet]!.svg)
 dialog.showModal()
 dialog.scrollTop=0;dialog.scrollLeft=0
}
dialog.onclose=()=>el('fullPlate').replaceChildren()
function showFit(){
 moods(cue)
 for(const [element,role] of [['seed','seed'],['fitted','fit']] as const){
    const d=use(cue+'-'+role)
    mount(element,zoomFit?crop(d,'mouth'):d.svg)
 }
 const c=cues.find(q=>q.id===cue)!
 title('case',c.id.charAt(0).toUpperCase()+c.id.slice(1)+' improved on '+c.wins+' of '+c.n+' cases across both checks.'+
   (c.wins<c.n/2&&cue==='calm'?' The starting rule did better on most calm faces.':''))
 title('zoomFit',zoomFit?'Show heads':'Show mouths')
 btn('zoomFit').setAttribute('aria-pressed',String(zoomFit))
 el('results').innerHTML=report.map(({n,mean})=>`<div class="result"><span>${n} drawings</span><span>${mean.seed.toFixed(3)} → ${mean.selected.toFixed(3)}</span><strong>−${(100*(1-mean.selected/mean.seed)).toFixed(1)}%</strong></div>`).join('')
}
btn('zoomFit').onclick=()=>{zoomFit=!zoomFit;showFit()}
btn('saveFit').onclick=()=>save(cue+'-fit',zoomFit?crop(use(cue+'-fit'),'mouth'):use(cue+'-fit').svg)
btn('saveCue').onclick=()=>save(cue+'-fit',use(cue+'-fit').plan,true)
function showScene(){steps(stage);mount('second',use(stage).svg)}
btn('saveScene').onclick=()=>save('Second Hand - '+stage,use(stage).svg)
btn('saveAction').onclick=()=>save('Second Hand - '+stage,use(stage).plan,true)
function refresh(){
 tabs.forEach(b=>{
    const active=b.dataset.tab===tab
    el(b.dataset.tab!).hidden=!active
    if(active)b.setAttribute('aria-current','page')
    else b.removeAttribute('aria-current')
 })
 if(tab==='map')showMap()
 else if(tab==='fit')showFit()
 else if(tab==='pages')showPages()
 else if(tab==='scene')showScene()
 else showTurn()
 const p=new URLSearchParams({study:tab})
 if(tab==='turn')for(const [k,v] of Object.entries({angle:String(angle()),height:elev,expression:act,detail,guides:input('guides').checked?'on':'off'}))p.set(k,v)
 if(tab==='map'){p.set('part',part);p.set('section',String(index()))}
 if(tab==='fit')p.set('cue',cue)
 if(tab==='pages')p.set('page',String(sheet))
 if(tab==='scene')p.set('stage',stage)
 // Some file:// viewers disallow replaceState. Drawing and export still work.
 try{history.replaceState(null,'','#'+p.toString())}catch{}
}
tabs.forEach(b=>b.onclick=()=>{tab=b.dataset.tab!;refresh()})
window.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||dialog.open||(e.target instanceof HTMLInputElement&&e.target.type==='range'))return
 const move=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0
 if(!move)return
 if(tab==='turn')turn(pos+move)
 else if(tab==='map'){input('probe').value=String(index()+move);refresh()}
 else if(tab==='pages'){sheet=(sheet+move+studies.length)%studies.length;refresh()}
 else return
 e.preventDefault()
})
refresh()
