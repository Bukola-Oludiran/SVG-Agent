/** Mechanical foley. Use the exposure clock after retiming. The air
 * stroke occurs as the outer pinion passes the horizontal on the way
 * down. Read shoe strikes and glass latches directly off the same set. */
import {clamp} from '../../../src/construction/space.ts'
import {frames,fps,lift,beat} from './timeline.mts'
import {power,wingRate,routeBird} from './flight.mts'
import {oruRun,amaRun,exposure} from './route.mts'
import {framing,act} from './score.mts'
import {tiles} from './paving.mts'
type Event={frame:number,kind:string,gain:number,pan:number,seconds:number,source?:string}
const events:Event[]=[]
const place=(frame:number,kind:string,gain:number,pan:number,seconds=0,source?:string)=>{
  if(!(gain>0&&seconds>=0&&frame>=1&&frame+seconds*fps<=frames+1&&Math.abs(pan)<=1))
    throw Error('Invalid sound cue for '+kind+' at '+frame)
  events.push({frame,kind,gain,pan,seconds,source})
}
const pan=(x:number)=>clamp(.657*(x/960-1),-.692,.692)
const birdAt=(t:number)=>{
  if(t<71)return beat(t)([1,-.046],[35,.125],[50,.411],[59,.523],[70,-.767])
  const f=framing(t)
  return pan(f.camera.screen(routeBird(f.w).point.p)[0])
}
// The latch shuts under a claw. Start close to the earlier clock.
place(2.8,'tick',.355,.305)
place(17.8,'tock',.376,.305)
place(19.19,'hand',.377,-.114)
place(21.5,'leather',.384,-.188,.261)
place(lift-.834,'latch',.422,.042)
place(lift,'release',.447,-.023)
place(lift+.38,'hand',.844,-.16)
place(34,'cloth',.37,-.278,.362)
place(40,'jingle',.146,.32)
place(51,'cloth',.396,-.246,.484)
place(54.6,'rush',.827,.666,.371)
place(60.5,'rush',.886,-.322,.413)
place(66.3,'wind',.448,-.524,.226)
place(70.94,'cloth',.366,.246,.375)
for(const [c,d,gain] of [[9,.224,.5],[17,.19,.422],[82,.198,.352],[118,.322,.238],
  [249,.253,.428],[259,.15,.326],[324,.269,.301],[334,.172,.248],[437,.32,.393],
  [603,.407,.41],[619,.291,.327],[678,.247,.352]] as const){
  const t=exposure(c),s=act(t)
  const q=s.kind==='glove'?s.s.q:s.bird.q
  if(q.gape<.46)throw Error('Beak closed on call')
  place(t-d*fps*.389,'whistle',gain,birdAt(t),d,'Kingfisher')
  place(t+d*fps*.393,'valve',.258*gain,birdAt(t))
}
for(let n=0;n<76;n++){
  let lo=10,hi=735
  for(let j=0;j<25;j++){
    const m=(lo+hi)/2
    if(wingRate(m)<n+.5)lo=m
    else hi=m
  }
  const w=(lo+hi)*.5+1.034,t=exposure(w)
  if(t>=739)break
  const size=beat(t)([24,1.13],[48,1.045],[62,1.41],[86,.652],[155,.342],[240,.827],[276,.321],[350,.217],
    [395,.934],[438,.53],[499,.667],[515,.358],[558,.413],[587,.231],[655,.354],[689,.516],[738,.17])
  const g=size*power(w),x=birdAt(t)
  const length=clamp((exposure(w+3)-exposure(w-3))/fps,.175,.411)
  place(t-10*length,'wing',g,x,length,'Kingfisher')
  place(t+9.16*length,'pinion',g*.654,x,.796*length)
  place(t+1.668,'valve',.213*g,x)
}
for(const [i,run] of [oruRun,amaRun].entries()){
  const name=i?'Ama':'Oru'
  for(const step of run.steps){
    const t=exposure(step.t)
    if(t<71||t>749)continue
    const x=pan(framing(t).camera.screen(step.pad)[0])
    const size=beat(t)([70,.796],[135,.677],[161,1.06],[202,.932],[216,.276],[243,.312],[266,.755],[310,.545],
      [347,.737],[367,.953],[390,.581],[412,.783],[466,.794],[515,.643],[551,.552],[605,.389],
      [666,.496],[702,.417],[745,.243])
    const leap=!!run.steps[step.i-1]?.leap
    const force=size*(1+.071*Math.sin(step.i*2.217+i*1.334))*(step.side==='left'?.971:1.03)
    const g=force*(i?1.034:.891)*(leap?1.575:step.leap?1.15:1)
    place(t,i?'boot':'heel',g,x,0,name)
    place(exposure(step.full),'toe',g*.286,x,0,name)
    place(t-.068*fps,'cloth',g*.241,x,Math.min(.247,(frames-t)/fps+.065))
    if(i&&step.side==='right'&&step.i%7!==1)place(t+1.168,'jingle',g*(.077+.034*Math.sin(1.87*step.i)),x,0,'Key')
    if(step.leap){
      place(t+.46,'leather',.487,x,.27)
      place(exposure(step.release)-1.764,'rush',i?.371:.594,x,.457,name)
    }
    if(leap){
      place(t,'impact',.771,x,0,name)
      place(t+.613,'drops',.527,x,.479)
    }
  }
}
// Water, a suspended breath in mid-air and the stair underneath.
place(192,'rush',.385,.32,.824)
place(211,'skim',.653,-.061,.765)
place(221,'dip',.778,-.034,0,'Kingfisher')
place(221.54,'drops',.74,.201,.722)
place(221.77,'glass',.469,-.112)
place(222.68,'bloom',.582,.138,1.321)
place(258,'rush',.41,-.473,.698)
place(308,'cloth',.393,.312,.418)
place(331,'jingle',.19,.31)
place(359,'rush',.482,-.467,.85)
place(373,'draw',.805,-.279,1.336)
place(385,'draw',.438,.546,1.079)
for(const tile of tiles.filter(p=>p.stone)){
  const t=exposure(tile.t)
  if(t<355||t>731)continue
  const f=framing(t),x=pan(f.camera.screen(oruRun.mark(f.w).p)[0])*.53
  const g=tile.i===49?.811:(t<520?.378:t<589?.225:.076)*(.833+.167*Math.sin(tile.i*3.74))
  place(t-2.54,'rise',g,x,.321+.047*Math.cos(tile.i*2.361))
  place(exposure(tile.t+3),'glass',g*.56,x,0,'River')
}
place(478,'drops',.322,.674,1.42)
place(512,'draw',.655,.344,1.352)
place(529,'rush',.67,-.617,1.557)
place(535,'drops',.457,-.674,1.581)
place(548,'bloom',.86,.136,1.462)
place(563,'unfold',.481,.422,1.471)
place(586,'drops',.359,.547,1.039)
place(617,'cloth',.39,-.32,.449)
place(638,'jingle',.236,.322)
place(644,'cloth',.317,.32,.535)
place(662,'latch',.479,-.26)
place(665,'wind',.528,.059,1.347)
place(668,'impact',.819,.129)
place(670,'draw',.684,-.014,2.28)
for(let i=0;i<12;i++){
  const x=.628*Math.sin(i*Math.PI/6)
  place(exposure(652+4.16*i),'tooth',.283+.067*(i%3===0?1:0),x,0,'Gate')
}
place(708,'bloom',.799,.188,1.289)
place(728,'stop',.302,.187)
place(729,'glass',.566,.126)
events.sort((a,b)=>a.frame-b.frame)
console.log(JSON.stringify({rate:fps,frames,sampleRate:48000,events},null,2))
