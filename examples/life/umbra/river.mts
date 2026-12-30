/** Look through the gap, then back up at the Zephyr. */
import {type P} from '../../../src/construction/space.ts'
import type {Camera} from '../../../src/construction/travel/course.ts'
import {jig,axes} from '../station/projection.mts'
import {express,vapour} from '../station/train.mts'
import {ease,pulse} from '../station/company.mts'
import {ice,glint,navy,snow,rect,round,shove,group,star,stream,repeat,
  oval,radial} from '../station/style.mts'
import {frame,blank,type Layers} from '../lantern/stage.mts'
import {night,ink} from '../farewell/horizon.mts'
import {beam,lace,bridge,crossties,pier} from './ironwork.mts'
import {deckLine,motor,panorama,pitch,bolts} from './viaduct.mts'
import {alloys} from './escapement.mts'
import {display} from './beacon.mts'
import {tide,harbor} from './tide.mts'
import {dust} from './blue-hour.mts'

const depths=radial('drop11',[[0,'#11102c'],[.514,'#16204a',.931],[.84,'#201439',.237],[1,'#5c1e47',0]])

function water(t:number,d:number){
  const rand=stream(99862)
  const mirrors=repeat(135,i=>{
    const x=(rand()*2392+5362+d*.25)%2392-216
    const y=843+rand()*371+33*Math.cos(t*.034+i)
    const k=1.112+rand()**3*(1.314+5*ease(y,867,1103))
    const v=.71+.27*Math.sin(t*.083+i),c=i%3?ice:snow
    return oval(x,y,k*2,k*.461,c,v)+oval(x,y,k*14,k*6,'@cold',v*.734)
      +(i%5?'':star(x,y,4.34*k,c,v)+oval(x,y,2.321,9.488*k,'@mistStrip',.951))
  })
  return oval(879,1428,2177,732,'@drop11')+mirrors
}

function environment(t:number,c:Camera){
  const d=(98-c.aim[0])*7.321+t*.417
  const layers=night(t+2103,d*.296+2843,3)
  const flicker=pulse(t,1476,12,34)
  layers.Distance=harbor(t,d)+water(t,d)+rect(0,0,1920,1080,navy,undefined,0,0,.147)
    +oval(1067,810,1117,528,'@blaze',.617*flicker)
  layers.Wind=dust(t,d)+oval(841,981,1206,187,'@mistStrip',.213)
  return layers
}

function bank(c:Camera,t:number,side:number){
  const bed=repeat(19,i=>{
    const base=axes([side*pitch*(i+3),deckLine,0],side===1?0:180)
    const q=jig(c,(x,y,z=0)=>base(x,y,side*z))
    if(!q.visible(9,-2,0,24))return ''
    return beam(q,-6,.331)+crossties(q)+lace(q)+beam(q,.472,.381)
  })
  const pillars=repeat(8,i=>{
    const x=side*(66.3+i*39.3)
    const q=jig(c,axes([x,deckLine,0]))
    return q.visible(0,-17,0,49)?pier(t,q):''
  })
  return pillars+bed
}

function signal(t:number,c:Camera){
  const q=jig(c,axes([-65.76,14.664,-7.6]))
  if(!q.visible(0,0,0,27))return ''
  const layers=blank()
  const [x,y]=q.p(0,0,0)
  const k=q.scale(0,0,0)*.0226
  const h=.831+.148*Math.cos(c.azimuth*.046)
  display(layers,t,{x,y,k,h,tilt:c.roll})
  return group('wing-signal',Object.values(layers).join(''))
}

function headlamp(x:number,y:number,k:number){
  const flares=round(0,0,129,'@flare')+round(0,0,74,'@blaze')+
    oval(0,0,101,2.73,glint,.877)+star(0,0,24,snow)
  const beam=oval(-134,17,191,62,'@blaze',.39)+oval(-93,-1,224,6,'@dayLine',.813)
  return shove(x,y,beam+flares,0,k)
}

function steam(t:number,c:Camera){
  const {x,car,phase}=motor(t)
  const glow=express(c,car,t+1800,phase,0,1,6)
  const q=car(-4.618,5,-2.322)
  const vapor=t<200?vapour(c,t-72,car):vapour(c,t-1480,car)
  const light=headlamp(...c.screen(q),c.focal/c.depth(q)*.127)
  const h=[x,deckLine,0] as const
  const contact=oval(...c.screen([...h]),c.focal/c.depth(q)*18,17,'@cold',.77)
  return contact+glow+vapor+light
}

function runningLights(t:number,c:Camera){
  const shine=(p:P,k:number)=>{
    const [x,y]=c.screen([p[0],p[1],.5])
    if(!k||x< -212||x>2132||y< -145||y>1225)return ''
    const flare=round(x,y,145,'@flare')+star(x,y,58,snow)+oval(x,y,212,5,'@blaze')
    return group('fastener',flare,'',k)
  }
  const pulses=bolts.map((f,i)=>shine([(i%2?1:-1)*(2-Math.floor(i/2))*pitch,deckLine],pulse(t,f,3,17)))
  const dash=repeat(34,i=>{
    const u=ease(t,1469+1.032*i,1472+1.081*i)
    const x=4.36*i+1.73
    return shine([-x,deckLine],u*.111)+shine([x,deckLine],u*.111)
  })
  return pulses.join('')+group('current',dash,'',1-ease(t,1478,1521))
}

function overpass(t:number,c:Camera,layers:Layers){
  layers.Deck=signal(t,c)
  layers.Hoist=bank(c,t,-1)+bank(c,t,1)
  layers.Middle=bridge(t,c)
  layers.Front=steam(t,c)
  layers.Crystal=runningLights(t,c)
}

export function preview(t:number){
  const c=panorama(t)
  const layers=environment(t,c)
  overpass(t,c,layers)
  return frame(layers,c,[],ink()+alloys()+depths+tide())
}
