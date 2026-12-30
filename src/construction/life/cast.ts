/** One construction plan per actor and performance. Placement is in head
 * units. Colour, pen, pattern and guides all share the same mounts. */
import {type Emotion,performFace} from '../acting'
import type {ConstructionPlan,ConstructionItem} from '../index'
import {headSurface,faceStyle} from '../head'
import {localMount} from '../cervical'
import {touchPolicy} from '../touch-policy'
import {weightPolicy} from '../line-weight-policy'
import {strongCast} from '../shadow-policy'
import {type V,O,add,rotate} from '../space'
import {portraitSeat} from './neck-portrait'
import type {Stage,Aim} from './model'
import {captain} from './company'
import models from './portrait-models.json' with {type:'json'}

const mood:Record<Stage['job']['expression'],[Emotion,number]>={
  listen:['question',.36],wry:['wry',.73],happy:['smile',.74],laugh:['smile',.98],
  focus:['hush',.21],alert:['question',.65],pensive:['worry',.37],tired:['worry',.28]
}
export type PortraitOptions={emotion?:Emotion,strength?:number,weight?:number,blink?:number,mouth?:number}
const gold='#edaa43',glass='#2678b7',ink='#231d35',hide='#6f3543'
/** The rims, bridge and leather are pieces of the costume in their own
 * right. A lens has a crowned surface, so a glint moves as the face turns. */
function flightKit(){
  const pieces:ConstructionItem[]=[]
  const mount={item:'oru',pin:'base'}
  const tube=(id:string,points:V[],thickness:number,color:string,closed=false)=>{
    pieces.push({type:'stroke',id,mount,points,thickness,color,steps:3,closed})
  }
  const strap:V[]=[]
  for(let i=0;i<=42;i++){
    const a=.73+i/42*(2*Math.PI-1.46)
    strap.push([.413*Math.sin(a),.184+.051*Math.cos(a),-.129+.525*Math.cos(a)])
  }
  tube('strap',strap,.032,hide)
  for(const d of [-1,1])tube('piping-'+(d===1?'top':'low'),strap.map(([x,y,z])=>[x*1.042,y+d*.027,(z+.129)*1.034-.129]),.0035,gold)
  for(const d of [-1,1]){
    const side=d>0?'left':'right',pin={item:'oru',pin:side+'-lobe'}
    const at:V=[d*.169,.223,.372],angle:V=[d*26,-16,0]
    const point=(x:number,y:number,z:number)=>add(at,rotate([d*x,y,z],angle))
    const name=(kind:string)=>side+'-'+kind
    pieces.push(
      {type:'lathe',id:name('bezel'),mount,at,rotate:angle,color:gold,
        profile:[[.119,-.058],[.141,-.061],[.148,-.042],[.148,.008],[.146,.016],[.137,.025],[.129,.025],[.121,.017],[.119,.014]],
        bands:[ink,hide,ink,gold,gold,ink,gold,ink],loop:true,segments:64,weight:1.09},
      {type:'lathe',id:name('optic'),mount,at,rotate:angle,color:glass,
        profile:[[.121,-.038],[.121,.011],[.107,.023],[.081,.036],[.052,.044],[.019,.048],[.001,.049]],segments:56},
      {type:'solid',id:name('hinge'),mount,at:point(.166,0,-.041),rotate:angle,shape:'box',
       size:[.057,.077,.055],facets:8,color:gold},
      {type:'solid',id:name('bolt'),mount,at:point(.168,0,-.012),rotate:angle,shape:'ellipsoid',
       size:[.031,.031,.023],facets:12,color:ink},
      {type:'solid',id:name('stud'),mount:pin,at:[d*.015,0,.007],shape:'ellipsoid',
       size:[.048,.048,.045],color:gold,facets:16},
      {type:'solid',id:name('turquoise'),mount:pin,at:[d*.028,0,.015],shape:'ellipsoid',
       size:[.031,.031,.032],color:glass,facets:12})
    // Open buckles follow the elliptical section of the leather.
    // An eyelet stays visible around the side and foreshortens at the front.
    const along=(t:number,y:number,r:number):V=>[d*(.413+r)*Math.sin(t),.184+.051*Math.cos(t)+y,-.129+(.525+r)*Math.cos(t)]
    for(let i=0;i<5;i++){
      const t=1.016+i*.086
      pieces.push({type:'lathe',id:name('eyelet-'+i),at:along(t,0,.031),mount,
        rotate:[d*Math.atan2(.525*Math.sin(t),.413*Math.cos(t))*180/Math.PI,0,0],
        profile:[[.001,-.001],[.005,.001],[.006,.003],[.009,.003],[.01,-.002]],bands:[ink,ink,gold,gold],color:gold,segments:14})
    }
    for(const i of [0,1]){
      const t=1.473+i*.062
      tube(name('clasp-'+i),[along(t,.036,.002),along(t,.033,.026),along(t,.027,.036),
        along(t,-.026,.036),along(t,-.033,.026),along(t,-.036,.002),along(t,-.024,-.017),along(t,.023,-.017)],.006,gold,true)
    }
    tube(name('bar'),[along(1.469,-.006,.037),along(1.55,.006,.037)],.005,gold)
    // The eye of the pendant touches the lower pole of the ear stud.
    const a=(x:number,y:number):V=>[d*(.023+x*.80),y,.01-x*.60]
    pieces.push(
      {type:'stroke',id:name('pendant'),mount:pin,points:[a(0,-.017),a(-.034,-.076),a(0,-.134),a(.034,-.076)],
        closed:true,path:'polyline',thickness:.0052,color:gold,steps:2},
      {type:'solid',id:name('drop'),mount:pin,at:a(0,-.076),rotate:[d*37,0,0],shape:'ellipsoid',
        size:[.043,.081,.025],facets:8,color:glass})
  }
  tube('saddle',[[-.055,.232,.431],[-.034,.244,.453],[0,.251,.465],[.034,.244,.453],[.055,.232,.431]],.014,gold)
  return pieces
}
/** On the back of Ama's bun, fine brass bows sit on the spherical
 * surface. Their apparent spacing follows the angle of the hairpin. */
function hairPin():ConstructionItem[]{
  const mount={item:'ama',pin:'base'}
  const shell=(x:number,y:number,h=.003):V=>[x,y+.226,-.474-h-.248*Math.sqrt(Math.max(0,1-(x/.273)**2-(y/.2465)**2))]
  const pieces:ConstructionItem[]=[]
  for(const sign of [-1,1]){
    const side=sign<0?'west':'east'
    for(let j=0;j<2;j++){
      const points=Array.from({length:17},(_,k)=>{
        const u=k/16
        const x=sign*(.028+(.216-.047*j)*u)
        return shell(x,-.046-.05*j+(.188-.011*j)*u*u-.013*u)
      })
      pieces.push({type:'stroke',id:side+'-bow-'+j,points,mount,thickness:j?.0035:.006,color:gold,steps:2})
      pieces.push({type:'solid',id:side+'-tie-'+j,at:points.at(-1)!,mount,shape:'sphere',
        facets:10,size:[.024,.024,.024],color:gold})
    }
  }
  const star=Array.from({length:8},(_,k)=>{
    const a=k*Math.PI/4,r=k%2?.042:k%4?.075:.108
    return shell(Math.sin(a)*r,-.04+Math.cos(a)*r,.012)
  })
  pieces.push({type:'stroke',id:'star',mount,points:star,closed:true,path:'polyline',color:gold,steps:2,thickness:.006},
    {type:'lathe',id:'jewel',mount,at:shell(0,-.04,.013),rotate:[180,9,0],
      profile:[[.001,.024],[.018,.022],[.03,.009],[.034,.008],[.04,.004],[.038,-.009]],
      color:glass,bands:[glass,glass,gold,gold,ink],segments:28})
  return pieces
}
type Name=Stage['job']['actor']
function cast(name:Name){
  const source=(name==='sena'?captain.portrait:models[name]) as unknown as ConstructionItem[]
  const style=faceStyle.strip().parse(source[0])
  const mount=localMount(headSurface(style).planes)
  const items=name==='oru'?[...source,...flightKit()]:source.map(p=>{
    if(p.type==='lathe'&&p.id==='band')return {...p,segments:96,bands:[null,gold,null,null,gold]}
    if(p.type==='lathe'&&p.id.endsWith('-lens'))return {...p,segments:74}
    if(p.type==='solid'&&p.id==='knot')return {...p,facets:42}
    return p
  })
  if(name==='ama')items.push(...hairPin())
  return {items,mount,underChin:style.planes?.character?.underChin,color:style.color}
}
const characters={sena:cast('sena'),ama:cast('ama'),oru:cast('oru')}
export type FaceRequest=Pick<Aim,'actor'|'expression'|'strength'|'gaze'|'mouth'|'blink'>
export function headPlan(job:FaceRequest,options:PortraitOptions={},rotation?:V){
  const local=!rotation
  const {actor,expression,gaze}=job
  const {items:parts,mount,color,underChin}=characters[actor]
  const [emotion,strength]=mood[expression]
  const blink=options.blink??job.blink
  const mouth=options.mouth??job.mouth??(expression==='laugh'?.58:undefined)
  const items=parts.map(s=>s.type==='head'?{...s,hairNape:actor==='oru'?.261:.274,rotate:rotation??O,...gaze?{gaze}:{}}:s)
  const seed:ConstructionPlan={
    camera:{azimuth:local?11.721:0,elevation:local?6.03:0,projection:'orthographic',span:2.36,target:[0,-.066,0]},
    items,layers:['ink'],paper:'#ffffff',ink:'#211b29',size:1900,weight:options.weight??1.69,
    spot:{features:'portrait',pass:'finish',line:'brush',key:[-.61,.945,.826],feather:'none',
      weights:weightPolicy,touch:touchPolicy,shadows:{mode:'both',recipe:strongCast,tint:'#342846'}}}
  const cue={emotion:options.emotion??emotion,strength:options.strength??job.strength??strength,lead:'left' as const}
  const plan=performFace(seed,cue)
  const item=plan.items[0]
  if(mouth!==undefined&&item?.type==='head')item.mouth=mouth
  if(blink!==undefined&&item?.type==='head'){
    item.blink=blink
    item.lids={left:blink,right:blink}
  }
  // A returned recipe can be edited freely. Nested facial planes, gear,
  // rig pins and style tables must never mutate the next actor or frame.
  return {mount:[...mount] as V,plan:structuredClone(plan),underChin,color,local,
    key:JSON.stringify([actor,cue,blink,mouth,gaze,seed.weight])}
}
export function character(v:Stage,options:PortraitOptions={},local=false){
  const seat=portraitSeat(v,[...characters[v.job.actor].mount])
  return {...headPlan(v.job,options,local?undefined:seat.rotation),seat}
}
