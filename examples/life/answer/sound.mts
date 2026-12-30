/** Mechanical foley. Each onset is measured on the Xsheet.
 * The brass wing has two strokes. Pan it in the room so an edit
 * in the camera track never shifts the sound of the performer. */
import {bells,land,lift,free,frames,fps} from './timeline.mts'
import {flight} from './flight.mts'
import {clamp} from '../../../src/construction/space.ts'
import {oru} from './oru.mts'
const events:{frame:number,kind:string,gain:number,pan:number,seconds:number}[]=[]
const place=(frame:number,kind:string,gain:number,pan:number,seconds=0)=>{
  if(!(gain>0&&seconds>=0&&frame>=1&&frame+seconds*fps<=frames+1&&Math.abs(pan)<=1))
    throw Error('Invalid sound cue for '+kind+' at '+frame)
  events.push({frame,kind,gain,pan,seconds})
}
const birdAt=(t:number)=>flight(t,oru(t,{azimuth:0,elevation:0,quality:'detailed',pass:'color'}).pads)
const pan=(t:number)=>clamp((birdAt(t).here[0]+1.01)*.214,-.67,.53)
place(1.05,'wind',.43,.19,.61)
place(6,'free',.28,.17)
place(16,'jingle',.16,.07)
for(let t=9,i=0;t<frames;t+=fps/2,i++){
  const v=t<55?.59:t<175?.42:t<350?.268:t<455?.283:.371
  place(t,i%2?'tick':'tock',v,.306)
}
for(const [j,t] of bells.entries()){
  // Same casting on every strike. The last stroke rings out.
  place(t-3.4,'clutch',.238,.26)
  place(t,'strike',[.746,.657,.539,.487,.515,.69][j]!,.15+.035*j)
  place(t+.91,'bloom',j===5?.543:.299,.217,1.88)
}
for(const [c,d,gain] of [[31,.206,.472],[40,.193,.41],[98,.251,.431],[112,.269,.282],[196,.427,.38],
  [269,.315,.481],[282,.249,.441],[354,.203,.314],[466,.333,.485],[557,.242,.521],[566,.363,.472]] as const){
  if(birdAt(c).gape<.4)throw Error('Beak is shut')
  place(c-d*fps*.38,'whistle',gain,pan(c),d)
  place(c+d*fps*.44,'valve',.22,pan(c))
}
place(56,'cloth',.31,.041,.568)
place(86,'rattle',.236,.28,.377)
place(97,'cloth',.475,.06,.383)
place(124,'cloth',.356,-.341,.596)
place(150,'wind',.369,.353,.865)
place(free,'hand',.39,.369)
place(free+1.7,'edge',.328,.269)
place(181,'leather',.471,.292,.356)
place(lift-3,'latch',.434,.374)
place(lift,'release',.674,.35)
place(lift+.58,'tooth',.52,.348)
place(202,'return',.527,.386,44/fps)
place(246,'stop',.365,.379)
for(let t=lift+4.62;t<367;t+=10.9){
  const q=birdAt(t)
  const thrust=(.838+.103*Math.cos(t*.216))*q.flying*(1-clamp((t-330)/60))
  place(t-2.24,'wing',thrust,pan(t),.182)
  place(t+1.878,'pinion',.48*thrust,pan(t+2),.145)
  place(t+2.35,'valve',.231*thrust,pan(t+2))
}
for(const [f,landAt,settle,g,x] of [[201,219,225,.61,.226],[230,249,254,.457,.322],[268,289,295,.448,-.45]] as const){
  place(f-4,'leather',.364,x,.24)
  place(f,'cloth',.45,x,(landAt-f+1)/fps)
  place(landAt,'heel',g,x)
  place(settle,'toe',g*.53,x)
}
place(221,'cloth',.51,-.45,.511)
place(236,'jingle',.134,-.402)
place(266,'cloth',.371,-.463,.681)
place(281,'leather',.376,-.372,.533)
place(308,'cloth',.38,-.412,.727)
place(323,'unfold',.227,-.091,.634)
place(349,'rattle',.369,-.145,.143)
place(land,'hand',1.038,-.143)
place(land+.08,'dock',.484,-.155)
place(land+.57,'tooth',.372,-.126)
place(land+1.02,'leather',.597,-.162,.341)
place(land+6,'clutch',.533,-.131)
place(368,'cloth',.39,.275,.598)
place(375,'jingle',.18,-.136)
place(380,'valve',.225,-.14)
place(397,'cloth',.351,.347,.617)
place(424,'cloth',.251,.211,.647)
place(434,'jingle',.197,.217)
place(450,'leather',.221,-.331,.727)
place(476,'cloth',.246,.271,.687)
place(500,'wind',.236,-.182,.443)
place(518,'clutch',.31,-.146)
place(522,'return',.215,-.186,.394)
place(532,'free',.257,-.134)
place(532,'cloth',.467,-.412,.689)
place(541,'jingle',.217,-.33)
place(550,'bloom',.372,-.033,1.555)
place(558,'cloth',.283,.261,.477)
place(576,'valve',.247,-.172)
events.sort((a,b)=>a.frame-b.frame)
console.log(JSON.stringify({rate:fps,frames,sampleRate:48000,events},null,2))
