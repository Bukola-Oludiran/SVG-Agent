/** Synchronize movement, mechanical foley, the air call, escapement
 * and clock bell to the same exposure sheet. This is a sound-effects
 * track. All sources are generated locally by foley.py. */
import {clamp} from '../../../src/construction/space.ts'
import {blows,clear,visits} from '../../../src/construction/keeper/ratchet.ts'
import {starts,pump} from '../../../src/construction/keeper/shoal.ts'
import {readFileSync} from 'node:fs'
import {frameAt as moment,fps,frames,recipe,alternate} from './timeline.mts'
import {notes,actors} from './acting.mts'
import {onAir,bird,feeding,mechanics} from './flight.mts'
import {voyage} from './camera.mts'
import {oru,ama} from './crossing.mts'
import {beat} from './paper.mts'
const take=process.argv[2]
const edit=recipe.parse(take&&take!=='main'?take==='alternate'?alternate:JSON.parse(readFileSync(take,'utf8')):{})
const frameAt=(t:number)=>moment(t,edit)
const events:{frame:number,kind:string,gain:number,pan:number,seconds:number,source?:string}[]=[]
function at(frame:number,kind:string,gain:number,pan=0,seconds=0,source?:string){
  if(!(frame>=1&&frame<=frames&&gain>0&&pan>=-1&&pan<=1&&seconds>=0))throw Error('Bad effect '+kind+' on '+frame)
  events.push({frame,kind,gain,pan,seconds,source})
}
const pan=(x:number)=>clamp(.771*(x/960-1),-.893,.893)
for(const [i,track] of [oru,ama].entries()){
  const name=i?'Ama':'Oru'
  for(const q of track.run.steps){
    const t=q.t
    if(t<1||t>track.land)continue
    const x=pan(frameAt(t).camera.screen(q.pad)[0]),speed=beat(t)([1,.371],[48,.72],[66,.34],[78,.783],[104,.89],[118,.634])
    const gain=speed*(t===track.at?1.359:1)*(q.side==='left'?.922:1)*(i?1.036:.885)
    at(t,i?'boot':'heel',gain,x,0,name)
    at(t+1.2,'glass',gain*(t===track.land?.524:.309),x,0,name)
    if(t<track.at){
      at(q.release,'toe',gain*.316,x,0,name)
      at(t+3.45,'cloth',gain*.282,x,.224,name)
    }
    if(i&&q.side==='right')at(t+1.61,'jingle',gain*.168,x,0,name)
  }
  at(track.at-.511,'leather',.537,i?.24:-.24,.281,name)
  at(track.land+1,'cloth',.467,i?.31:-.31,.481,name)
}
// The river turns into a pressure wave. Allow the new space to
// become quiet before the angle changes to the city.
at(2,'skim',.562,-.68,1.576)
at(9,'drops',.537,.78,1.317)
at(20,'draw',.55,.04,1.641)
at(38,'rise',.402,-.234,1.174)
at(48,'bloom',.55,.71,1.771)
at(53,'rush',.871,.271,1.14)
at(67.2,'gate',.83,-.055,1.921)
at(71,'drops',.485,.626,1.472)
at(80,'drops',.31,-.772,1.236)
at(111,'valve',.31,.17)
for(const [t,p] of [[131,-.273],[138,.241],[413,.311],[525,-.136],[946,-.33],[964,.307]] as const)
  at(t,'breath',t===525?.99:.523,p,t===525?.763:.382)
at(144,'glass',.162,.23)
at(145,'draw',.306,-.32,1.013)
at(174,'rush',.372,.738,1.385)
at(206,'body',.818,-.124,3.797)
at(218,'rigging',.692,-.569,1.847)
at(260,'rigging',.466,.416,1.751)
at(290,'rise',.296,-.176,.666)
// The first harmonic of the wing is sampled at its downward crossing.
// Hidden off-screen flaps in nonflight shots do not get a second pass.
let sign=0
for(let t=151;t<=1076;t+=.25){
  const f=frameAt(t),v=voyage(f),phase=mechanics(f)
  const now=phase.q.flap(.594)
  if(sign>0&&now<=0&&onAir(f.id)){
    const spark=f.id==='offer'||f.id==='spark'
    const main=bird(f,v,spark?actors(f):undefined)
    const [x,y]=main.p
    const g=clamp(main.z*.195,.172,.898)*clamp(2.38-Math.hypot((x-960)/739,(y-540)/661),.071,1)
    const h=pan(x)
    at(t-1.863,'wing',g,h,.224,'Pip')
    at(t+.561,'valve',.209*g,h,0,'Pip')
    at(t+2.573,'pinion',.65*g,h,.162,'Pip')
  }
  sign=now
}
for(const t of [172,203,255,312,346,353,379,385,497,505,514,605,614,628,774,787,1051]){
  const f=frameAt(t),v=voyage(f)
  const m=bird(f,v,['offer','spark'].includes(f.id)?actors(f):undefined)
  at(t-2.342,'whistle',clamp(m.z*.194,.128,.54),pan(m.pivot[0]),t===385?.213:.147,'Pip')
}
for(const [i,b] of blows.entries()){
  const p=pan(voyage(frameAt(b)).spark[0])
  at(b,'knock',i===0?.94:1.029,p,.656,'Pip')
  at(b-.113,'valve',.643,p)
  if(i<2){
    at(b+1,'rattle',.431,p,.252)
    at(visits[i]!.leave+1.331,'miss',i?.819:.713,p,.668,'Escapement')
    at(b+9.751,'stop',.598,p)
  }
}
at(390,'cloth',.49,-.282,.73)
at(401,'leather',.359,.348,.46)
at(418,'jingle',.391,.196)
at(429,'cloth',.58,.43,.797)
at(444,'edge',.392,.284)
at(462,'cloth',.352,.45,.613)
at(477,'leather',.453,.341,.397)
at(486,'glass',.474,.157)
at(523,'cloth',.448,-.33,.452)
for(const [i,b] of notes.entries()){
  at(b-4.433,['lip-in','lip-out','lip-run'][i]!,[.694,.584,.722][i]!,-.053,[.341,.26,.553][i]!,'Oru')
  at(b+1,'zip',.369,.555,.48,'Oru')
}
at(587.36,'breath',.453,-.171,.48)
at(593,'zip',.381,-.616,.71)
at(601,'bloom',.847,.326,1.312)
at(608.31,'jingle',.466,.408)
at(614,'glass',.354,.286)
at(618.63,'edge',.473,.381)
at(feeding.land,'pinch',.779,.341,0,'Key')
at(feeding.land+.113,'valve',.719,.327)
at(feeding.leave,'release',.724,.21,0,'Key')
at(639.317,'rise',.532,-.145,.677)
at(647.16,'zip',.634,-.115,.761)
at(663,'rush',.517,-.283,.944)
at(673,'zip',.592,.796,.756)
at(687,'zip',.436,.315,.897)
at(701,'rush',.445,-.583,1.037)
at(733,'draw',.528,-.417,.917)
at(760,'latch',.657,-.36)
at(764,'wind',.616,-.167,.478)
at(767,'release',.724,-.319)
at(771,'unfold',.777,.226,.519)
at(778,'clutch',.818,-.326)
at(clear,'body',.649,.02,2.297)
for(let j=0;j<6;j++)at(clear+j*50,'toll',[.977,.437,.376,.31,.359,.505][j]!,j%2?.122:-.157,3.186,'Clock')
for(let j=0;j<20;j++)at(clear+j*15,j%2?'tick':'tock',j<3?.436:.321,j%2?.311:-.166,0,'Escapement')
at(796,'rigging',.711,.337,.922)
at(803,'return',.471,.21,.416)
at(816,'unfold',.417,-.343,.723)
at(824,'valve',.463,-.11)
at(825,'deep',.87,.026,3.32,'Whale')
at(833,'glass',.263,-.14)
at(846,'seat',.431,.176,.34)
at(850,'bloom',.377,.114,.832)
at(854,'draw',.654,.13,.691)
at(pump,'breach',.972,.167,2.376,'Whale')
at(870,'skim',.823,.369,1.759)
at(883,'drops',.647,-.364,1.661)
for(const a of starts(frameAt(pump).d.shoal)){
  const p=clamp(a.drift/36,-.9,.9)
  at(a.birth,'dip',a.size*.222,.233,.257)
  at(a.birth+4.61,'flick',.12+a.size*.43,p,.248,'Shoal')
}
at(917,'rush',.335,.14,.747)
at(927,'zip',.648,-.687,.359)
at(937,'wing',.534,-.772,.27)
at(939.731,'zip',.715,-.49,.41)
at(945,'flick',.84,-.286,.341)
at(948,'rush',.65,-.055,.44)
at(952,'zip',.571,.641,.541)
at(953.451,'flick',.682,.533,.309)
at(960,'cloth',.372,.37,.492)
at(964,'jingle',.212,.341)
at(981,'cloth',.51,-.31,.737)
at(988,'bloom',.523,-.66,1.622)
at(994,'rise',.424,.24,.749)
at(1003,'deep',.649,.261,2.421,'Whale')
at(1012,'rigging',.588,-.486,1.74)
at(1024,'zip',.379,-.381,.681)
at(1039,'flick',.385,.192,.436)
at(1043,'glass',.186,.721)
at(1051,'drops',.253,.269,.763)
events.sort((a,b)=>a.frame-b.frame)
console.log(JSON.stringify({format:'six-keeper-effects/v1',rate:fps,frames,sampleRate:48000,events},null,2))
