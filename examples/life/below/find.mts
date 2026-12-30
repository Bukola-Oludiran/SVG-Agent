import {tracking} from '../../../src/construction/travel/course.ts'
import {type P,rect,stroke,shove,mask,round,oval,path,rim,arc,glint,ice,star,group} from '../station/style.mts'
import {at,pulse,ease,blink} from '../station/company.mts'
import {frame,blank} from '../lantern/stage.mts'
import {paperPlan,paperBird,bluePrint} from './paper-bird.mts'
import {pip} from './pip.mts'
import {locate} from './copper.mts'
import {housing} from './porthole.mts'
import {concealed} from './taps.mts'
import {opal,cataract,bank} from './opal.mts'

function inspection(t:number){
  const c=at(t)
  const x=c([309,1842],[337,1511],[349,1548],[364,1482],[379,1643],[397,1514])
  const y=c([310,458],[334,597],[352,616],[364,636],[379,549],[398,598])
  const lean=c([306,-18],[328,-12],[344,6],[357,-4],[374,16],[397,2])
  const look=c([308,10],[337,7],[351,-7],[367,8],[383,14],[401,3])
  const wing=447+(t-313)*.776
  const size=555+152*ease(t,304,404)
  return {x,y,bank:lean,wing,size,look,fold:.644+.212*Math.sin(.13*t),
    shut:blink(t,350),gape:.566*pulse(t,380,8,13)}
}
function reverse(t:number){
  const c=at(t)
  const x=c([306,99],[329,346],[344,403],[363,475],[384,407],[398,447])
  const y=c([309,638],[339,585],[353,560],[371,525],[395,574])
  const nod=c([308,22],[342,-7],[357,2],[364,-18],[376,-5],[394,8])
  const q={...concealed(t),size:347,shut:blink(t,365),nod,fan:.38,phase:.253*t}
  const b=locate(q,[-x,y],'eye')
  const bill:P=[-b.bill[0],b.bill[1]]
  const mirror=()=>shove(0,0,b.paint(true),0,-1,1,1)
  return {bill,eye:[x,y] as P,mirror}
}
function camera(t:number){
  const u=ease(t,296,414)
  const cam=tracking([533-u*73,556,0],0,0,63,1920/(1.17+.205*u),-5+u*4)
  return cam
}
const route=(t:number)=>bluePrint(camera(t),inspection(t))
export function meeting(t:number){
  const cam=camera(t)
  const place=(art:string)=>shove(cam.aim[0],556,art,-cam.roll,1920/cam.width)
  const shut=[blink(t,350),blink(t,365)]
  const blue=paperPlan(t,route)[0]?.mode==='solid'?paperBird(route(t)):pip(inspection(t))
  return {cam,place,shut,small:reverse(t),blue}
}
const disk='M-378 0A378 378 0 1 0 378 0A378 378 0 1 0 -378 0'
function reflection(t:number){
  const flare=path('M-573 -15L288 -409L429 -226L-372 169Z M-405 213L429 -189V-139L-318 259Z','@glisten12')
  const trace=rim(351,ice,5.91,.345)+stroke(arc(362,5,93),glint,4.76,.871)
  const light=oval(66,-209,427,352,'@blaze',.757-.312*ease(t,307,343))
  return trace+mask('bevel12',disk,flare+light)
}
export function preview(t:number){
  const {cam,place,small,blue}=meeting(t)
  const l=blank()
  l.Sky=bank(t)+rect(0,0,1920,1080,'#1d1539',undefined,0,0,.491)
  l.Distance=cataract(t,-46)
  l.Deck=place(housing(t))
  const face=small.mirror(),edge=shove(0,-6,face.replaceAll('#141336','#ff896c'))
  const r=cam.focal*378/63
  const shape=`M${cam.aim[0]-r} 556a${r} ${r} 0 1 0 ${r*2} 0a${r} ${r} 0 1 0 ${-r*2} 0`
  l.Shadows=mask('conceal12',shape,edge+group('found',face,'',.961))
  l.Crystal=place(reflection(t))
  l.Flight=blue.paint()
  const intensity=pulse(t,372,5,13)
  l.Wind=round(...small.eye,195,'@blaze',undefined,0,.563*intensity)+star(...small.eye,77,glint,intensity)
  l.Light=rect(0,0,1920,1080,'@corner')+oval(133,119,825,716,'@flare',.46)
  return frame(l,cam,[],opal())
}

export const inspectionDepth=(t:number)=>paperPlan(t,route)
