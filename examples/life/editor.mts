/** The editor changes cue coordinates. SVG paths are always regenerated
 * from those cues. Export uses the same solver as the command line. */
import {camera,stage,type LifeInput} from '../../src/construction/life/model.ts'
import {directLifePose,type LifeDirection} from '../../src/construction/life/direct.ts'
import {drawStage,onPaper} from '../../src/construction/life/drawing.ts'
import {dot,add,type V,clamp} from '../../src/construction/space.ts'
type Part=keyof LifeDirection
type Action='by'|'turn'
const controls={rightHand:'rightWrist',leftHand:'leftWrist',leftFoot:'leftAnkle',rightFoot:'rightAnkle',body:'base',neck:'neck',head:'head',chest:'chest'} as const
const zero:V=[0,0,0]
const parts=Object.keys(controls) as Part[]
const compass=(n:number)=>String(n).replace('-','−')+'°'
type Setup={source:LifeInput,draft:LifeDirection,label:string,angles:number[][],apply:(v:LifeDirection,a:number,e:number)=>void}

export function editor(q:HTMLDialogElement){
  const get=<T extends HTMLElement=HTMLElement>(id:string)=>q.querySelector<T>('#'+id)!
  const btn=(id:string)=>get<HTMLButtonElement>(id)
  const part=get<HTMLSelectElement>('part'),guide=get<HTMLInputElement>('bones')
  const paper=get('editArt')
  let draft:LifeDirection={},current:Part='rightHand',action:Action='by'
  let scene:Setup,az=0,el=0,zoom=1
  let history:LifeDirection[]=[]
  const axes=[0,1,2].map(i=>{
    const f=document.createElement('label'),name=document.createElement('span'),out=document.createElement('output')
    const input=document.createElement('input')
    input.type='range'
    input.id='axis'+i
    f.className='slider'
    f.htmlFor=input.id
    f.append(name,out)
    get('axes').append(f,input)
    return {name,out,input}
  })
  const value=(d=draft,c=current,k=action):V=>(d[c] as {by?:V,turn?:V}|undefined)?.[k]??zero
  const max=(i:number)=>action==='turn'?(current==='chest'?[36,24,25]:current==='neck'?[68,36,27]:[78,52,55])[i]!:current==='body'?10:42
  const units=()=>action==='turn'?1:.074
  const direction=(i:number)=>{
    const frame=camera(az,el)
    return [frame.x,frame.y,frame.eye][i]!
  }
  function remember(){
    const latest=history[history.length-1]
    if(JSON.stringify(latest)!==JSON.stringify(draft))history.push(draft)
    if(history.length>60)history.shift()
  }
  function set(next:V){
    draft={...draft,[current]:{...draft[current],[action]:next}}
  }
  const coordinate=(i:number)=>action==='turn'?value()[i]!:dot(direction(i),value())/units()
  function fields(){
    part.value=current
    const moving=action==='by'
    btn('shift').disabled=['head','chest','neck'].includes(current)
    btn('rotate').disabled=current==='body'
    btn('shift').setAttribute('aria-pressed',String(moving))
    btn('rotate').setAttribute('aria-pressed',String(!moving))
    btn('clearPart').disabled=!(current in draft)
    btn('stepBack').disabled=history.length===0
    btn('clearPose').disabled=!Object.keys(draft).length
    axes.forEach(({input,name,out},i)=>{
      const display=(moving?['Across','Up','Toward camera']:['Turn','Pitch','Tilt'])[i]!
      name.textContent=display
      input.setAttribute('aria-label',display)
      const amount=coordinate(i),limit=Math.max(max(i),Math.ceil(Math.abs(amount)))
      input.min=String(-limit)
      input.max=String(limit)
      input.step=moving?'0.1':'1'
      input.value=String(amount)
      out.textContent=moving?amount.toFixed(1).replace('-','−')+'%':compass(Math.round(amount))
      input.setAttribute('aria-valuetext',out.textContent)
    })
    const how=current==='body'?'Shift the pelvis over fixed feet. The legs limit the shift.':
      moving?'Drag a point to move a hand or foot. Distances use standing height.':
      current==='neck'?'Turn from the chest. The neck carries the skull through the turn.':
      current==='head'?'Adjust the head at its current pivot. Use Neck for a full turn.':
      'Angles are changes from the starting pose. Use the guide to check the turn.'
    get('how').textContent=how+' Drag the paper to orbit.'
    get('viewHome').textContent=compass(az)+' / '+compass(el)
  }
  function paint(){
    const {pose,limited}=directLifePose(scene.source.pose,draft)
    const v=stage({...scene.source,pose,azimuth:az,elevation:el,pass:guide.checked?'structure':scene.source.pass==='structure'?'color':scene.source.pass})
    const feedback=get('boundary')
    feedback.dataset.limit=String(!!limited.length)
    const affected=limited.map(k=>Array.from(part.options).find(t=>t.value===k)!.text).join(', ')
    feedback.textContent=limited.length?'Reach limit applied to '+affected.toLowerCase()+'.':'Export a recipe to keep your changes.'
    fields()
    zoom=v.zoom
    const cap=clamp(9300/Math.max(1,paper.clientHeight),13,28)
    let marks=''
    for(const k of parts.slice().sort((a,b)=>Number(a===current)-Number(b===current))){
      const [u,w]=v.symbol(controls[k])
      const x=360+zoom*(u-v.center[0])/100,y=452+zoom*(w-v.center[1])/100
      const active=k===current
      const r=cap*(active?1.14:.82)
      const fill=active?'#aa3a21':'#126563'
      marks+=`<g data-handle="${k}" transform="translate(${x} ${y})" aria-hidden="true"><circle r="${cap*1.74}" fill="transparent"/><circle r="${r}" fill="${fill}" opacity="${active?1:.79}" stroke="#fffdf6" stroke-width="4"/><circle r="${r*.34}" fill="#fffdf6"/></g>`
    }
    const art=onPaper(v,drawStage(v))
    paper.innerHTML=`<svg viewBox="0 0 720 904" stroke-linecap="round" stroke-linejoin="round"><g pointer-events="none">${art}</g>${marks}</svg>`

  }
  function select(k:Part,mode:Action=['head','chest','neck'].includes(k)?'turn':'by'){
    current=k;action=mode;paint()
  }
  part.onchange=()=>select(part.value as Part)
  btn('shift').onclick=()=>select(current,'by')
  btn('rotate').onclick=()=>select(current,'turn')
  guide.onchange=paint
  for(const [i,{input}] of axes.entries()){
    let adjusting=false
    input.oninput=()=>{
      if(!adjusting)remember()
      adjusting=true
      const n=Number(input.value),step=(n-coordinate(i))*units()
      if(action==='turn'){
        const a:V=[...value()]
        a[i]=n
        set(a)
      }else set(add(value(),direction(i),step))
      paint()
    }
    input.onchange=input.onblur=()=>{adjusting=false}
  }
  btn('clearPart').onclick=()=>{remember();draft={...draft};delete draft[current];paint()}
  btn('clearPose').onclick=()=>{remember();draft={};paint()}
  btn('stepBack').onclick=()=>{draft=history.pop()??draft;paint()}
  function cycle(n:number){
    const {angles}=scene
    const scores=angles.map(([a,e])=>Math.hypot((540+a!-az)%360-180,e!-el))
    const i=(scores.indexOf(Math.min(...scores))+n+angles.length)%angles.length
    az=angles[i]![0]!;el=angles[i]![1]!;paint()
  }
  btn('viewBack').onclick=()=>cycle(-1)
  btn('viewAhead').onclick=()=>cycle(1)
  btn('viewHome').onclick=()=>{az=scene.source.azimuth!;el=scene.source.elevation!;paint()}
  btn('apply').onclick=()=>{q.close();scene.apply(draft,az,el)}
  type Drag={id:number,startX:number,startY:number,az:number,el:number,handle?:Part,offset:V,scale:number,changed:boolean}
  let drag:Drag|undefined
  paper.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return
    paper.setPointerCapture(e.pointerId)
    const handle=(e.target as Element).closest<SVGGElement>('[data-handle]')?.dataset.handle as Part|undefined
    if(handle)select(handle)
    const size=Math.min(paper.clientWidth/720,paper.clientHeight/904)
    drag={id:e.pointerId,handle,startX:e.clientX,startY:e.clientY,offset:value(),scale:1/(size*zoom),az,el,changed:false}
  }
  paper.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return
    const dx=e.clientX-drag.startX,dy=e.clientY-drag.startY
    if(!drag.changed&&Math.hypot(dx,dy)<2)return
    if(!drag.handle){
      az=(Math.round(drag.az-dx*192/paper.clientWidth)+540)%360-180
      el=clamp(Math.round(drag.el+dy*114/paper.clientHeight),-60,60)
    }else{
      if(!drag.changed)remember()
      if(action==='turn'){
        const t=drag.offset
        set([clamp(Math.round(t[0]-dx*.44),-max(0),max(0)),clamp(Math.round(t[1]+dy*.39),-max(1),max(1)),t[2]])
      }else{
        const raw=add(add(drag.offset,direction(0),dx*drag.scale),direction(1),-dy*drag.scale)
        const limit=(current==='body'?10:42)*.074
        const factor=Math.min(1,limit/Math.max(.001,Math.hypot(...raw)))
        set([raw[0]*factor,raw[1]*factor,raw[2]*factor])
      }
    }
    drag.changed=true
    paint()
  }
  paper.onpointercancel=paper.onlostpointercapture=paper.onpointerup=()=>{drag=undefined}
  return (setup:Setup)=>{
    scene=setup
    draft=setup.draft;history=[]
    az=setup.source.azimuth!
    el=setup.source.elevation!
    guide.checked=setup.source.pass==='structure'
    get('editCaption').textContent=setup.label
    q.showModal()
    select('rightHand')
  }
}
