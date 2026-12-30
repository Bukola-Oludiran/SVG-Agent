import {sub,dot,type V} from '../../../src/construction/space.ts'
import {clearPane} from '../../../src/construction/life/head-trace.ts'
import type {PlateView} from '../../../src/construction/life/head-depth.ts'
import {printPlayer,type Pass} from '../station/print.mts'
import {shove,rect,round,group,glint,snow,ice,star,oval,stroke,path} from '../station/style.mts'
import {ease,pulse} from '../station/company.mts'
import {glass,type Reflection} from '../lantern/glaze.mts'
import {crystal} from '../lantern/crystal.mts'
import {stirrup} from '../lantern/brass.mts'
import {frame,blank,type Layers} from '../lantern/stage.mts'
import {dust,pigments,fillSky} from '../umbra/blue-hour.mts'
import {deck,type Deck,canopy} from './oru.mts'
import {opal,bank,cataract} from './opal.mts'

function brass(t:number):Reflection{
  return ({shift,mirror})=>{
    const first=ease(t,1462,1489),last=ease(t,1531,1561)
    const x=shift-13+28*(first-last)
    const k=pulse(t,1478,16,12)+pulse(t,1546,15,15)
    const trail=stroke('M-24 8Q-7 7 1 0','#ffb049',1.07)+star(0,0,5,snow)+round(0,0,13,'@flare')
    return shove(x,-2+Math.sin(.082*t)*4,trail,-13,1,k*(mirror?.963:.485))
  }
}

const screen=(f:Deck)=>f.camera.plate(f.oru.place,f.oru.place.local(f.lamp.bar.center))
function glove(c:PlateView,f:Deck){
  const {height,origin}=f.oru.portrait.seat
  const plate=screen(f),{view}=plate
  const center=sub(f.oru.place.local(f.lamp.center),origin)
  const x=dot(center,view.x)/height,y=dot(center,view.y)/height,z=dot(center,view.eye)/height
  let covered=0
  const match=c.fields.map(p=>p.name.startsWith('work:')||p.name.startsWith('sleeve-'))
  const region=clearPane(c,x,y,1.12/height,(...[u,v,d,j])=>{
    if(!match[j]||d<=z+.09/height)return false
    if((u*u+v*v)*height**2<.56**2)covered++
    return true
  })
  const black=shove(...view.pt(origin),path(region,'#000'),0,height)
  return {covered,cut:region?group('fore-glove',black,plate.transform):''}
}

function pilot(f:Deck,pass:Pass){
  const {t,oru:p,lamp,camera}=f
  let hole={cut:'',covered:0}
  const strength=t>=393&&t<=514?.95-.91*canopy(f):.28
  const sun:V=t>1000?[.744,.653,.774]:[-.736,.847,.679]
  const light={amount:strength*.746,source:p.place.local(lamp.center),distance:3.273,colour:'#ffb247'}
  const inspect=(c:PlateView)=>{hole=glove(c,f)}
  const options={pass,pivot:lamp.bar.center,prop:stirrup(p,lamp),reflect:glass(t+1321,brass(t)),sun,
    density:799,weight:1.167,motion:{light,inspect}}
  const {art,who,density,triangles}=printPlayer(p,camera,options)
  return {art,hole,strength,credit:{who,density,triangles}}
}

function over(art:string,black:string){
  if(!black)return art
  const field=' maskUnits="userSpaceOnUse" x="-2" y="-2" width="1924" height="1084"'
  const mask='<defs><mask id="palm12"'+field+'>'+rect(-2,-2,1924,1084,'#fff')+black+'</mask></defs>'
  return mask+'<g mask="url(#palm12)">'+art+'</g>'
}

function lamp(f:Deck,layers:Layers,p:ReturnType<typeof pilot>){
  const plate=screen(f)
  const project=(v:V)=>plate.project(f.oru.place.local(v))
  const pane=crystal({...f.lamp,t:f.t+1800},project,f.camera.at)
  const [x,y]=pane.center,u=pane.unit
  const ray=star(x,y,u*.58,snow)+oval(x,y,u*2.64,2,glint,.86)+round(x,y,u*.536,'@blaze')
  const light=round(x,y,u*2.63,'@flare')+round(x,y,u*.965,'@blaze')+ray
  layers.Middle+=pane.light
  layers.Crystal=over(pane.art+group('radiance',light,'',p.strength),p.hole.cut)
}

function watch(f:Deck,pass:Pass){
  const {ama:p,t,key,camera}=f
  const sun:V=t>1000?[.681,.666,.789]:[-.714,.867,.715]
  const options={pass,pivot:p.eye,key,holder:'ama' as const,shaft:'oru' as const,sun,
    density:768,weight:1.194,reflect:glass(t+1451,brass(t)),motion:{}}
  const {art,who,density,triangles}=printPlayer(p,camera,options)
  return {art,credit:{who,density,triangles}}
}

function rear(t:number){
  const layers=blank()
  if(t>1400){
    fillSky(layers,t,t*3.711)
    layers.Sky=rect(0,-5,1920,1090,'@sunUp')+round(1286,524,944,'@blaze')
  }else{
    layers.Sky=bank(t)
    layers.Distance=cataract(t,58)
  }
  layers.Wind=dust(t,7.674*t)
  layers.Light=rect(0,0,1920,1080,'@corner')+oval(153,1133,733,643,'@cold',.236)
    +star(1537,152,24,ice,pulse(t,1504,18,20))
  return layers
}

export function renderDeck(f:Deck,pass:Pass){
  const layers=rear(f.t),solo=f.t>=393&&f.t<515
  const p=pilot(f,pass),friend=solo?undefined:watch(f,pass)
  layers.Rear=friend?.art??''
  layers.Front=p.art
  lamp(f,layers,p)
  const cast=friend?[friend.credit,p.credit]:[p.credit]
  return {drawing:frame(layers,f.camera,cast,pigments()+opal()),covered:p.hole.covered,strength:p.strength}
}

export const cover=(t:number,pass:Pass='color')=>renderDeck(deck(t),pass)
export const preview=(t:number,p:Pass)=>cover(t,p).drawing
