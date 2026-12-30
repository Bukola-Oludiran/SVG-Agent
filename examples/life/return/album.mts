import {plates} from './plates.mts'
const el=<T extends HTMLElement=HTMLElement>(k:string)=>document.getElementById(k) as T
const pad=(n:number)=>String(n).padStart(3,'0')
const picture=el<HTMLImageElement>('subject'),second=el<HTMLImageElement>('second')
const slider=el<HTMLInputElement>('split')
const current=()=>plates[index]!
const choice=()=>current().variants[option]!
const status=el('status')
let index=0,option=0,compare=false,zoom=false

function select(label:string,choose:()=>void,num?:number){
 const item=document.createElement('button')
 if(num){
   const n=document.createElement('b');n.textContent=pad(num)
   item.append(n)
 }
 item.append(document.createTextNode(label))
 item.onclick=choose
 return item
}
function active(k:string,n:number){
 Array.from(el(k).children).forEach((v,i)=>v.setAttribute('aria-pressed',String(n===i)))
}
function pressed(k:string,on:boolean,txt:string){
 const item=el(k);item.setAttribute('aria-pressed',String(on));item.textContent=txt
}
function display(){
 const p=current(),v=choice()
 pressed('zoom',zoom,zoom?'Full frame':'See detail')
 pressed('compare',compare,compare?'One drawing':'Compare')
 el('frame').classList.toggle('zoom',zoom)
 el('compare').hidden=p.variants.length===1
 for(const k of ['split','strip','half','caption'])el(k).hidden=!compare
 if(compare){
   const [a,b]=p.variants
   picture.src=a!.name+'/frame.png';picture.alt=a!.alt
   second.src=b!.name+'/frame.png';second.alt=b!.alt
   status.textContent=a!.version+'  ←  |  →  '+b!.version
   el('caption').textContent='Drag the line to compare the drawings. Select a version to open its files.'
 }else{
   picture.src=v.name+'/frame.png';picture.alt=v.alt
   status.textContent=p.actor==='oru'?'Oru receives the key':'Ama receives the key'
 }
 const prefix=v.name+'/'
 el<HTMLAnchorElement>('png').href=prefix+'frame.png'
 el<HTMLAnchorElement>('svg').href=prefix+'frame.svg'
 el<HTMLAnchorElement>('source').href=prefix+'source.json'
 el<HTMLAnchorElement>('check').href=prefix+'contacts.json'
 el<HTMLAnchorElement>('edit').href='../Make a take.html?'+new URLSearchParams({
   frame:String(p.t),carrier:p.actor,camera:p.lens,pass:v.pass??'color',delay:String(v.delay??0)})
 el('save').textContent='Files · '+v.version
 active('variants',option)
}
function split(){
 el('frame').style.setProperty('--x',slider.value+'%')
}
function study(n:number){
 index=(n+plates.length)%plates.length
 const plate=current()
 el('frame').style.setProperty('--focus',plate.focus.map(q=>q+'%').join(' '))
 option=0;zoom=false;compare=false
 slider.value='50';split()
 active('pages',index)
 el('title').textContent=plate.title
 el('numbers').textContent=plate.lens
 el('codes').textContent='Frame '+pad(plate.t)
 el('text').textContent=plate.description
 el('variants').hidden=plate.variants.length===1
 el('variants').replaceChildren(...plate.variants.map((v,i)=>select(v.version,()=>{
   option=i;compare=false;display()
 })))
 el('variants').setAttribute('aria-label',plate.beat==='Recast'?'Frame when Oru lets go':'Drawing mode')
 display()
}
plates.forEach((p,k)=>el('pages').append(select(p.beat,()=>study(k),p.t)))
slider.oninput=split
el('compare').onclick=()=>{compare=!compare;display()}
el('zoom').onclick=()=>{zoom=!zoom;display()}
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||e.target===slider)return
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();study(index+(e.key==='ArrowLeft'?-1:1))}
})
study(Math.max(0,plates.findIndex(p=>p.beat.toLowerCase()===location.hash.slice(1).toLowerCase())))
