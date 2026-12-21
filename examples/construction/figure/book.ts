/** The comparison runs on local path artwork. Keep the two crops identical. */
type Pair={
  view:string,id:string,title:string,note:string,plan:string,before:string,after:string,bones:string,folds:string,
  angle:number,lens:number,form:string,cx:number,cy:number
}
function get<T extends HTMLElement=HTMLElement>(key:string){return document.getElementById(key)! as T}
const src=(key:string,url:string,alt:string)=>{
  const img=get<HTMLImageElement>(key)
  img.alt=alt;img.src=url
}
const link=(key:string,url:string,name?:string)=>{
  const a=get<HTMLAnchorElement>(key);a.href=url
  if(name)a.download=name
}
const {cases,studies,editable}=JSON.parse(get('data').textContent!) as {cases:Pair[],studies:string[],editable:string[]}
const pad=(n:number)=>String(n).padStart(2,'0')
const platePath=(key:string,ext='png')=>'Studies/'+encodeURIComponent(key)+'.'+ext
const controls=(field:string)=>[...document.querySelectorAll<HTMLButtonElement>('button[data-'+field+']')]
const mark=(field:string,value:string)=>controls(field).forEach(el=>el.setAttribute('aria-pressed',String(el.dataset[field]===value)))
const bind=(field:string,fn:(value:string)=>void)=>controls(field).forEach(el=>{el.onclick=()=>fn(el.dataset[field]!)})
const areas=get('poses')
let i=3,mode='pair',size='tight'
for(const view of new Set(cases.map(o=>o.view))){
  const g=document.createElement('div')
  const lab=document.createElement('span')
  lab.textContent=view;g.append(lab)
  for(const [j,o] of cases.entries()){
    if(o.view!==view)continue
    const b=document.createElement('button')
    b.dataset.pose=String(j)
    b.textContent=o.angle+'°'
    b.title=o.title
    b.setAttribute('aria-label',view+' '+o.angle+' degrees. '+o.title)
    g.append(b)
  }
  areas.append(g)
}
const live=new Map<string,string>()
function local(id:string,s:string,kind='image/svg+xml'){
  if(live.has(id))URL.revokeObjectURL(live.get(id)!)
  const uri=URL.createObjectURL(new Blob([s],{type:kind}))
  live.set(id,uri)
  return uri
}
const box=get('comparison')
const slider=get<HTMLInputElement>('split')
slider.oninput=()=>{
  box.style.setProperty('--cut',slider.value+'%')
  slider.setAttribute('aria-valuetext',slider.value+'% before, '+(100-Number(slider.value))+'% after')
}
function select(n=i){
  i=(n+cases.length)%cases.length
  const c=cases[i]!
  mark('pose',String(i));mark('mode',mode);mark('size',size)
  box.dataset.mode=mode
  get('count').textContent=pad(i+1)+' / '+pad(cases.length)
  get('caption').textContent=c.title
  get('meta').textContent=c.form+'  /  '+c.angle+'° lift  /  '+c.lens+'° view'
  get('note').textContent=c.note
  const side=size==='tight'?1060:1780
  const x=size==='tight'?Math.round(.86*c.cx+.14*975):975,y=size==='tight'?Math.min(c.cy,880):975
  const cropped=(s:string,color:string)=>{
    const prepared=s.replace('viewBox="0 0 1950 1950"','viewBox="'+[x-side/2,y-side/2,side,side].join(' ')+'"')
    return mode==='overlay'?prepared.replaceAll('#191724',color):prepared
  }
  const forms=mode==='forms'
  const study=(kind:'folds'|'bones')=>c.after.replace('</svg>',
    '<g id="study-'+kind+'" transform="scale(1.95)" stroke-linejoin="round" stroke-linecap="round">'+c[kind]+'</g></svg>')
  const old=forms?study('folds'):c.before,now=forms?study('bones'):c.after
  get('label-old').textContent=forms?'Folds':'Before'
  get('label-new').textContent=forms?'Bones':'After'
  get('legend').hidden=!forms
  get('save-bones').hidden=!forms
  src('old',local('old',cropped(old,'#c04622')),c.title+(forms?', chest and back folds':', earlier version'))
  src('new',local('new',cropped(now,'#007887')),c.title+(forms?', shoulder girdle':', new version'))
  get('svg').textContent=forms?'Save folds ↓':'Save SVG ↓'
  link('svg',local('svg',forms?old:now),(forms?'folds-':'arm-')+c.id+'.svg')
  if(forms)link('save-bones',local('save-bones',now),'bones-'+c.id+'.svg')
  link('plan',local('plan',c.plan,'application/json'),'arm-'+c.id+'.json')
}
bind('pose',s=>select(Number(s)))
bind('mode',s=>{mode=s;select()})
bind('size',s=>{size=s;select()})
get('prev').onclick=()=>select(i-1)
get('next').onclick=()=>select(i+1)
select()
const captions:Record<string,string>={
  build:'Check the countertilt of the pelvis and chest. The head turns up toward the key.',
  shoulder:'Find the collarbone on the raised side. Follow it out to the shoulder cap, then down to the fold.',
  figure:'Compare the two armpits. The lifted side stretches from the ribs into the upper arm.',
  ink:'Trace the sleeve past the raised shoulder. The hand and the key stay separate in plain ink.',
  flat:'The sleeve covers the same shoulder. All five drawings keep the camera and the reaching hand in place.',
}
const pass=(s:string)=>{
  const p='The Clock Key/'+s
  src('key',p+'.svg','The Clock Key. '+captions[s])
  mark('pass',s);get('pass-text').textContent=captions[s]!
  link('pass-svg',p+'.svg');link('pass-plan',p+'.json','clock-key-'+s+'.json')
}
bind('pass',pass)
pass('flat')

const viewer=get<HTMLDialogElement>('enlarge')
let active:string[]=[],at=0
function show(p:number){
  at=(p+active.length)%active.length
  const item=active[at]!
  src('plate',platePath(item),item)
  get('sheet-no').textContent=pad(at+1)+' / '+pad(active.length)
  link('sheet-full',platePath(item));link('sheet-svg',platePath(item,'svg'),item+'.svg')
  if(!viewer.open)viewer.showModal()
}
function gallery(q:string){
  mark('tag',q)
  const gallery=get('gallery')
  gallery.replaceChildren()
  active=studies.filter(s=>q==='all'||q===(s.startsWith('11')?'lift':parseInt(s,10)<8?'head':'body'))
  for(const [j,name] of active.entries()){
    const b=document.createElement('button')
    const a=document.createElement('img')
    a.alt='';a.loading='lazy';a.src=platePath(name)
    const t=document.createElement('span'),tag=document.createElement('b')
    const start=name.indexOf(' ')
    tag.textContent=name.slice(0,start)
    t.append(tag,name.slice(start+1))
    b.append(a,t);b.onclick=()=>show(j)
    gallery.append(b)
  }
}
bind('tag',gallery)
gallery('all')
get('close').onclick=()=>viewer.close()
get('back').onclick=()=>show(at-1)
get('forward').onclick=()=>show(at+1)
viewer.onclick=e=>{if(e.target===viewer)viewer.close()}
document.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||e.shiftKey||!['ArrowLeft','ArrowRight'].includes(e.key))return
  const delta=e.key==='ArrowLeft'?-1:1
  if(viewer.open){e.preventDefault();show(at+delta)}
  else if(box.getBoundingClientRect().bottom>0&&!(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)){
    e.preventDefault();select(i+delta)
  }
})
const choose=get<HTMLSelectElement>('choose')
for(const name of editable)choose.add(new Option(name==='36'?'Oru at 36°':name,name))
function file(){
  const p='Editable/'+encodeURIComponent(choose.value)+'/'
  link('file-plan',p+'plan.json',choose.value+'.json')
  link('file-report',p+'report.json')
  link('file-xml',p+'source.xml',choose.value+'.xml')
  link('file-svg',p+'out.svg')
}
choose.onchange=file;choose.value='Raised arm';file()
export {}
