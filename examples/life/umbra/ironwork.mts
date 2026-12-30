/** Brass bearings and a dark box girder behind each fire-enamel quill. */
import {type Camera} from '../../../src/construction/travel/course.ts'
import {jig,type Jig} from '../station/projection.mts'
import {ease,pulse} from '../station/company.mts'
import {pin,jewel,wheel} from '../wind/metal.mts'
import {oval,round,star,shove,navy,glint,snow,ice,rotate,brass,gilt,stroke,
  arc,rim,path,repeat,group,rect} from '../station/style.mts'
import {pitch,spans,bolts,type Rib} from './viaduct.mts'

const frame='@jet11',blue='@glaze11',warm='@plated11'
const dark='#0d0e26'

export function beam(q:Jig,z:number,light:number){
  const skin=q.slab(0,-1.18,pitch,-.05,z,frame,dark,.138)
  const glint=q.line(0,0,z,pitch,0,z,gilt,.312)+q.line(0,-1.067,z,pitch,-1.067,z,warm,.15)
  const seam=q.line(0,-.57,z,pitch,-.57,z,ice,.153,.372+.542*light)
  return skin+glint+seam
}

export function crossties(q:Jig){
  return repeat(6,i=>{
    const x=1.21+i*3
    const b=q.part([[x,-.37,-6.2],[x+.804,-.37,-6.2],[x+.804,-.37,.23],[x,-.37,.23]],blue,dark,.153)
    return b+q.line(x,-.37,-5.963,x,-.37,.19,brass,.132)
  })
}

function lug(){
  const loop='M-305 0L-133 182Q0 350 133 182L305 0'
  const arch=stroke(loop,dark,47)+stroke(loop,brass,29)+stroke(loop,snow,5)
  const fan='M0 194L-192 0H192Z'
  const plate=path(fan,frame,navy,14)+stroke(fan,warm,10)
  return plate+arch+path('M0 163L-142 0H142Z',blue,navy,12)+jewel(0,63,57,.615)
}

const web=lug()
export function lace(q:Jig){
  return repeat(3,i=>q.face(3+i*6,-1.123,.047,web))
}

function axle(turn:number,lift:number){
  const ring=round(0,0,189,frame,navy,16)+rim(171,warm,14)+rim(153,brass,4)
  const gear=wheel(148,24,6,turn,gilt,dark,9)+round(0,0,92,frame,navy,6)
  const crown=rim(81,warm,14)+pin(0,0,65,true,-turn)+jewel(0,0,42,1)
  return ring+gear+crown+group('live',round(0,0,291,'@flare')+star(0,0,75,glint),'',lift)
}

function blade(i:number){
  const leaf='M51 -27Q364 -113 827 -34Q1221 47 1522 -81Q1052 225 406 131Q251 115 35 29Z'
  const spine='M4 0Q651 78 1014 38Q1318 25 1501 -76'
  const slits=repeat(8,j=>shove(182+j*101,10+4*j,stroke('M0 0L-100 -69M0 0L-57 64',navy,7,.622)))
  const pearl=shove(738,40,oval(0,0,173,43,frame,.97,brass,9)+jewel(0,0,40,1))
  return path(leaf,i%2?blue:'@lacquer',dark,17)+stroke(leaf,gilt,9)+slits
    +stroke(spine,navy,23)+stroke(spine,brass,14)+pearl
}

const fan=Array.from({length:5},(_,i)=>blade(i))
function feathers(u:number,rank:number){
  const slope=[16,9,2][rank]!
  return fan.map((v,i)=>{
    const deploy=ease(u,.08*i,.824+.044*i)
    const tilt=1.76+slope*deploy+i*(.647+deploy*13.6)
    return rotate(tilt,shove(0,0,v,0,.977-.068*i))
  }).join('')
}

function vane(t:number,c:Camera,rib:Rib){
  const q=jig(c,rib.base)
  const {i,angle}=rib
  const n=t-bolts[i]!,wake=ease(n,-45,4)
  const quill=q.face(.092,-2.817,.36,feathers(wake,Math.floor(i/2)))
  const bar=beam(q,.47,wake)+q.line(.16,-.65,.5,.16,-3.191,.5,warm,.965)
  const spindle=q.face(.05,-2.33,.515,axle(angle*2.77,wake))
  const light=oval(...q.p(.1,-2.2,.61),163,106,'@blaze',pulse(n,2,8,30))
  return group('rib-'+i,quill+lace(q)+bar+spindle+light)
}

function cap(t:number,q:Jig){
  const u=ease(t,1469,1482)
  const form=path('M-225 0L0 454L225 0Z',frame,navy,13)+stroke('M-208 0L0 429L208 0',warm,23)
  const seal=q.face(0,-1,.673,form+shove(0,155,axle(-u*70,u),0,.735))
  const [x,y]=q.p(0,-2.47,.731)
  const spark=star(x,y,157,snow)+round(x,y,331,'@blaze')+oval(x,y,1109,6,'@mistLine')
  return group('keystone',seal,'',u)+group('seated',spark,'',pulse(t,1477,9,18))
}

export function bridge(t:number,c:Camera){
  const ribs=spans(t)
  const visible=ribs.filter(r=>jig(c,r.base).visible(9,-3,-2.9,26))
  const back=visible.map(r=>{
    const q=jig(c,r.base)
    return beam(q,-6,Number(r.fastened))+crossties(q)
  }).join('')
  const front=visible.slice().reverse().map(r=>vane(t,c,r)).join('')
  const tip=jig(c,(x,y,z)=>ribs[4]!.base(pitch+x,y,z))
  return back+front+(t>=1469&&tip.visible(0,-3,0,42)?cap(t,tip):'')
}

function archway(){
  const angle='M-987 796L-476 -67H477L987 796L0 2183Z'
  const body=path(angle,frame,navy,21)+stroke(angle,brass,14)
  const fin=path('M-711 648L0 2104L710 648L0 1359Z',blue,dark,14)
  const struts=repeat(8,i=>shove(0,1213+i*197,
    path('M-353 -192L0 141L353 -192V-106L0 244L-353 -106Z',frame,brass,12)))
  const casework=round(0,621,621,frame,dark,55)+shove(0,621,rim(587,brass,24)+rim(550,warm,11))
  const stem=rect(-368,1397,736,9902,frame,navy,26)+rect(-232,1700,464,8708,blue)
  return stem+struts+body+fin+casework
}

const tower=archway()
export function pier(t:number,q:Jig){
  const dial=wheel(504,36,6,t*.214,warm,navy,19)+wheel(402,24,5,-t*.231,brass,navy,12)
  const window=round(0,0,303,'@china',navy,18)+rim(285,warm,19)+stroke(arc(258,-78,45),ice,18)
  const lantern=jewel(0,0,164,1)+round(0,0,532,'@cold')+star(6,-17,194,ice)
  const shoe=q.slab(-5.138,-6.5,5.138,-.97,-.197,frame,navy,.23)+q.line(-5,-1.54,.01,5,-1.54,.01,brass,.676)
  return shoe+q.face(0,-3.8,.399,tower)+q.face(0,-10.01,.457,dial+window+lantern)
}
