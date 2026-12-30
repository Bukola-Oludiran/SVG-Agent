/** Over the hand. The opal is oblique in this view. The two images
 * of Pip use the same articulation. Only the projection changes. */
import type {P} from '../../../src/construction/space.ts'
import {frame,blank} from '../lantern/stage.mts'
import {ease} from '../station/company.mts'
import {oval,rect,round,pt,star,group,linear,path,stroke,rotate,stream,repeat,shove,glint} from '../station/style.mts'
import {passengers,type Passengers} from './deck.mts'
import {projection,projectBird} from './lock.mts'
import {alloys} from './escapement.mts'
import {display,type Mount} from './beacon.mts'
import {lamp,draw} from './promenade.mts'
import {dust,fillSky,pigments} from './blue-hour.mts'
import type {Finish} from './score.mts'

const beam=linear('rays11',[[0,'#ffca56',0],[.14,'#ffe470',.193],[.72,'#fff8b3',.446],
  [.854,'#fffbd6',.503],[1,'#fffdef',.95]],1,0)
export const preview=(t:number)=>beamShot(passengers(t))

function stage(t:number){
  const u=ease(t,1022,1151)
  const x=354+131*u,y=472+17*u,k=.781+.165*u
  const m={x,y,k,h:.718+.137*u,tilt:-6.46+3.46*u}
  const layers=blank()
  fillSky(layers,t,u*274)
  layers.Distance+=rect(0,0,1920,1080,'#100f3d',undefined,0,0,.243)
  display(layers,t,m)
  layers.Wind=dust(t,u*274)
  layers.Light=rect(0,0,1920,1080,'@corner')
  return {layers,m}
}

export function beamShot(f:Passengers,pass:Finish='color'){
  const {t,camera,oru}=f
  const set=stage(t)
  const layers=pass==='color'?set.layers:blank()
  const {art,credit}=draw(f,oru,pass)
  const {center}=lamp(f,layers,pass)
  if(pass==='color'){
    layers.Middle+=shaft(t,set.m,center)
    layers.Flight+=wing(t,set.m,center)
  }else layers.Sky=rect(0,0,1920,1080,'#fffaf1')
  layers.Front+=art
  return frame(layers,camera,[credit],pigments()+alloys()+beam)
}

function shaft(t:number,m:Mount,[x,y]:P){
  const s=m.k*320
  const aim='M'+pt(x,y)+'L'+pt(m.x,m.y-s)+'A'+pt(m.h*s,s)+' -4 0 1 '+pt(m.x,m.y+s)+'Z'
  const p=stream(8301)
  const streak=repeat(28,i=>{
    const v=p()*2-1
    const amount=.18+.45*Math.sin(i+t*.058)**2
    return stroke('M'+pt(x,y)+'L'+pt(m.x,m.y+s*v),'@rays11',1+p()**3*19,amount)
  })
  return path(aim,'@rays11',undefined,0,.743)+streak
    +oval((m.x+x)*.5,(m.y+y)*.5,x-m.x,142,'@blaze',.513)
}

function wing(t:number,m:Mount,[x,y]:P){
  const {body,u}=projection(t)
  const scale=m.k*u+2.542*(1-u)
  const pos={x:x+u*(m.x-x)+scale*m.h*body.x,y:y+u*(m.y-y)+1.21*body.y}
  const q={...body,...pos,size:body.size*scale}
  const glow=round(pos.x,pos.y,q.size*2.1,'@flare',undefined,0,.762)
  const feather=shove(pos.x,pos.y,rotate(t,star(67,-19,6,glint)))
  return group('in-flight',glow+projectBird(q).paint()+feather)
}
