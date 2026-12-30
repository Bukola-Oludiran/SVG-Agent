import {type V,mix,lerp,add,clamp} from '../../../src/construction/space.ts'
import {type FaceKey,type Beat,reaction} from '../../../src/construction/response/acting.ts'
import {type Aim} from '../../../src/construction/life/model.ts'
import {type Motion} from '../../../src/construction/travel/stride.ts'
import {running,type FollowThrough,type Drive,type Arc} from '../../../src/construction/travel/runner.ts'
import {shot} from '../poses.mts'
import {chase} from '../passage/score.mts'
import {previous} from './timeline.mts'
import {beat,pulse,blink,ease,soft} from './paper.mts'
import {oru,ama,walk,world} from './crossing.mts'
import type {Take,Frame} from './timeline.mts'

export type Options={edit?:Take,pass?:Aim['pass'],quality?:Aim['quality'],density?:number,plain?:boolean}
const calls:FaceKey[]=[
  [1,'smile',.914,.262],[60,'hush',.47,.223],[74,'smile',.93,.324],[89,'question',.54,.18],
  [101,'smile',.831,.43],[107,'hush',.52,.13],[117,'worry',.648,.247],[124,'hush',.622,.233],
  [135,'alarm',.77,.479],[149,'hush',.884,.322],[191,'question',.822,.185],[311,'question',.81,.127],
  [391,'worry',.824,.204],[405,'protest',.685,.435],[414,'wry',.74,.04],[431,'question',.837,.097],
  [444,'hush',.781,.338],[459,'smile',.837,.312],[508,'smile',.891,.288],[523,'wry',.767,.052],
  [536,'hush',.907,.493],[542,'hush',.996,.362],[547,'hush',1,.143],
  [553,'hush',1,.236],[559,'hush',.789,.103],[567,'hush',.966,.276],[572,'hush',.895,.117],
  [580,'hush',1,.217],[586,'hush',.93,.196],[590,'question',.64,.158],[596,'smile',.973,.368],
  [688,'question',.721,.098],[802,'alarm',.9,.381],[938,'hush',.86,.36],[946,'alarm',.927,.472],
  [954,'smile',.738,.218],[963,'wry',.771,.148],[972,'smile',1,.587],[979,'smile',.955,.413],
  [986,'smile',1,.583],[993,'smile',.934,.347],[1005,'smile',1,.421],[1080,'smile',.91,.352]]
const answers:FaceKey[]=[
  [1,'smile',.953,.432],[51,'question',.673,.108],[76,'smile',.93,.311],[88,'smile',.856,.401],
  [99,'worry',.55,.232],[106,'hush',.65,.318],[119,'question',.466,.124],[127,'hush',.52,.226],
  [142,'alarm',.926,.506],[150,'hush',.863,.451],[219,'hush',.693,.277],[348,'question',.512,.137],
  [391,'question',.61,.222],[403,'worry',.64,.11],[410,'question',.727,.087],[420,'hush',.617,.202],
  [428,'hush',1,.399],[437,'wry',.886,.034],[448,'smile',1,.493],[465,'smile',.877,.257],
  [476,'smile',.916,.313],[488,'protest',.589,.204],[499,'question',.524,.141],[515,'smile',.68,.168],
  [543,'question',.793,.192],[580,'smile',.77,.096],[598,'question',.81,.183],[612,'hush',.819,.219],
  [625,'hush',.904,.349],[637,'hush',.932,.292],[649,'question',.61,.07],[657,'smile',1,.452],
  [672,'smile',.842,.243],[811,'hush',.95,.425],[933,'smile',.898,.421],[941,'hush',.846,.393],
  [949,'hush',.62,.117],[957,'wry',.563,.083],[966,'smile',1,.483],[971,'smile',.854,.193],
  [979,'smile',1,.533],[989,'smile',1,.369],[1002,'smile',.968,.533],[1080,'smile',.973,.283]]
export const notes=[551,565,580]
export const breath=(t:number)=>Math.max(...notes.map((v,i)=>pulse(t,v,5.89,i===2?9:6.3)))
function posture(t:number,a:boolean,m:Motion){
  const k=beat(t),arrival=a?ama:oru,sg=a?-1:1,land=arrival.land
  const check=soft(t,arrival.at-4,arrival.at+6,land-1,land+12),settle=pulse(t,land+4,6,15)
  const glance=a?soft(t,387,397,401,415):soft(t,390,410,424,447)
  const huddle=soft(t,393,419,a?656:590,a?704:625)
  const notice=soft(t,401,414,425,456)
  const laugh=soft(t,a?941:950,a?958:969,a?976:983,a?992:1001)
  const wait=soft(t,94,131,285,345),gasp=pulse(t,land+16,9,28)
  const display=soft(t,427,483,669,736),spark=pulse(t,637,6.78,11)
  const whistle=soft(t,523,546,584,596),call=breath(t)
  const rib=Math.sin(.093*t+(a?1.6:0)),match=Math.sin(.167*t+1.6)
  const lift=soft(t,809,852,938,953),spring=pulse(t,a?946:944,7,13)
  const open=k([72,0],[100,.247],[113,.682],[119,.312],[134,.775],[161,.482],[260,.175],[358,.393],
    [410,.573],[426,.286],[449,.724],[482,.401],[520,.517],[543,.873],[581,.794],[600,.17],
    [875,.86],[939,.432],[949,.903],[971,.717],[981,.421],[1003,.613],[1043,.437])
  const pelvis:V=[sg*(8.291+1.934*rib+10.12*huddle+4.514*glance+12.618*laugh),2.27+4.618*settle+1.46*notice,sg*(1.383-.762*huddle+1.124*spring)]
  const ribs:V=[sg*(3.41+5.07*huddle+7.63*glance+8.49*laugh-(a?11.2:2.219)*display+rib*1.96-4.55*gasp),
    1.984+1.94*rib-4.212*check+11.95*settle-6.257*gasp-3.654*wait+6.897*notice-3.13*display
      +(!a?-5*pulse(t,537,9,9)+3.841*whistle+1.43*call:1.51*spark)-6.29*lift+7.483*spring+2.986*laugh,
    sg*(1.569*match+4.4*check-2.893*settle-1.783*wait-2.97*huddle+4.079*notice+1.418*display+2.564*laugh-4.812*spring)]
  // Wrist direction follows the forearm. Pinch and anklet shapes stay
  // separate from the rib swing and clavicle compensation.
  function arc(left:boolean):Arc{
    const inside=left!==a,lag=left?.748:1
    const reach=inside&&!a?soft(t,400,425,469,499):0
    const exhale=!a&&!inside?soft(t,517,542,575,602):0
    const chin=a?soft(t,395,421,461,494)+soft(t,591,628,654,685):0
    const stay=inside&&!a?soft(t,101,125,1001,1047):0
    // Take the hand out past the belt before bringing it across. Keep
    // the other palm to the outside of the rising teeth until they pass.
    const gather=stay*(1-reach),fold=reach*soft(t,434,466,472,495)
    // As Ama presents the key, Oru gives her elbow room. The hand
    // settles to the waist in front of the belt, under the other arm.
    const tuck=inside&&!a?soft(t,465,483,671,701):0
    const circle=a?soft(t,396,410,448,473):0
    const answer=a?soft(t,407,425,438,461):0
    const fan=lag*(.764*check+.5*spring+.546*soft(t,855,891,907,948))
    const soften=soft(t,119,134,143,178)+soft(t,934,953,973,1005)
    return {swing:-8+4*match+5*lag-24*fan+24*reach-.4*gather+18*tuck+10*exhale+17*chin+15.8*soften+8.161*open,
      bend:31.67+28*open-8.5*fan+30.42*reach+5*stay-4*gather-15*tuck+49.9*exhale+59.1*chin+22*soften+3.7*rib,
      out:(a?.352:.228)+.071*lag+.564*fan+.235*open-.087*stay-.369*reach-.151*fold-.304*tuck+.165*circle+.096*answer-.178*stay*soften+.059*soften,
      inward:(a?.061:.018)-.118*open+.947*fan-.419*gather-1.952*reach+.278*fold+.24*tuck+.18*circle+.16*answer-.967*exhale-.714*chin+.137*soften,
      twist:19.5*fan-19*reach-38*exhale-13*chin+7*answer+8*match,
      curl:clamp(.567-.231*open-.347*fan-.126*chin-.191*reach+.095*match+.088*circle,.085,.73)}
  }
  const blend=ease(t,arrival.at-6,land+5)
  const finish:FollowThrough={blend,pelvis,ribs,left:arc(true),right:arc(false),bow:a?{
    offset:[k([110,-.082],[149,-.126],[299,-.089],[392,-.062],[417,-.18],[437,-.073],[466,-.191],[489,-.285],
      [524,-.259],[596,-.265],[635,-.244],[649,-.214],[664,-.28],[735,-.144],[940,-.172],[994,-.01],[1080,-.197]),
      k([111,.574],[129,.404],[141,.879],[169,.528],[298,.476],[386,.597],[409,.577],[422,.754],[434,.98],[453,1.081],
        [466,1.165],[484,1.714],[495,1.617],[518,1.531],[580,1.536],[601,1.526],[626,1.603],[645,1.556],
        [657,1.623],[671,1.501],[723,.756],[904,.429],[945,.785],[968,.656],[1000,.72],[1080,.291])-.066*spark,
      1.293+.044*rib-.09*settle+.25*display+.132*notice+.036*spark],
    angles:[-38.235+4.563*match+16.18*display+8.652*notice,
      -21-2.59*rib+12.872*display-4.47*notice,
      -8.53+2.53*match+25.859*display+7.52*notice-2.35*spark-6.2*pulse(t,413.6,10.5,13.1)]}:undefined}
  const so=1-blend
  const yaw=a?k([1,-3],[57,-8],[78,1],[96,-9],[109,-13],[117,-6],[131,-8],[146,-22],[210,-19],[298,-4],[336,-7],
    [388,-25],[396,-45],[403,-42],[416,-18],[424,-15],[430,-23],[441,-52],[453,-48],[468,-36],[488,-28],[505,-34],
    [528,-44],[564,-41],[591,-35],[613,-30],[629,-27],[638,-21],[649,-26],[664,-38],[680,-41],[812,-16],
    [923,-25],[938,-35],[947,-14],[954,-24],[963,-53],[972,-49],[984,-43],[997,-21],[1030,8],[1080,21]):
    k([1,3],[28,7],[59,2],[74,-6],[89,7],[100,14],[110,5],[124,13],[139,29],[149,24],[198,12],[248,-1],[303,14],
      [366,19],[392,21],[407,54],[413,49],[428,46],[440,32],[448,44],[463,51],[499,42],[521,31],[534,26],
      [544,31],[553,28],[565,34],[582,36],[596,31],[665,14],[783,23],[939,-14],[950,28],[963,55],[974,49],[986,44],[995,25],[1018,32],[1080,36])
  const pitch=a?k([1,0],[45,4],[71,0],[81,8],[106,-3],[118,4],[127,11],[135,-13],[144,-24],[156,-20],[303,-17],
    [386,-14],[398,-1],[406,5],[416,19],[423,20.6],[432,17],[441,1],[449,-3],[459,11],[474,9],[492,2],[516,-3],
    [593,2],[612,-6],[631,9],[638,14],[649,7],[660,-16],[674,-22],[815,-19],[932,-14],[945,6],[953,2],[966,-6],[973,2],[981,-3],[989,-16],[1000,-24],[1080,-22]):
    k([1,1],[21,-1],[51,5],[74,1],[83,5],[97,-13],[108,-5],[118,9],[125,-6],[134,-24],[146,-19],[185,-23],[312,-18],
      [391,-13],[403,1],[411,7],[421,10],[435,17],[449,6],[459,5],[504,2],[523,4],[536,-7],[542,-4],[549,5],
      [558,3],[565,7],[573,1],[580,-4],[588,-1],[595,-9],[654,-14],[801,-17],[933,-14],[945,-4],[953,8],[965,4],[976,-2],[985,1],[996,-16],[1005,-21],[1080,-18])
  const tilt=sg*(-2.79+2.62*rib+3.428*gasp+6.68*glance-5.315*notice-4.53*display
    +6.31*laugh+7.42*spring+4.74*whistle+2.33*call)
  const head:V=[yaw+2.585*m.wave(-.067),pitch+1.851*Math.sin(2*Math.PI*(m.phase+.067))*so,tilt+3.687*m.wave(.046)]
  const drive:Drive={key:a,head,lean:(a?14.15:19.65)-5.66*check,bank:-1.327+1.88*m.wave(.014),finish}
  return {drive}
}
function cast(f:Frame,a:boolean,opt:Options){
  const {t,camera,id}=f,who=a?'ama':'oru'
  const m=walk(t,a),{drive}=posture(t,a,m)
  const h=id==='door'||id==='morning'||id==='reveal'?3.92:id==='arrival'?3.92+ease(t,104,131)*2.014:6.028
  const plate=camera.plate(m.place,[0,h,0])
  const job=shot(who,22,0,{azimuth:plate.azimuth,elevation:plate.elevation,pass:opt.pass??'color',quality:opt.quality??'detailed',
    stroke:a?.87:.886,scarf:'none',seat:'none',prop:'none'})
  const actor=running(job,m,drive)
  const head=actor.job.pose.points.head!
  const local=m.place.local
  const eye=m.place.world(add(head,[0,.071,.374]))
  return {a,who,key:a,actor,m,plate,eye,drive,local}
}
type Cast=ReturnType<typeof cast>
export function characterBeat(f:Frame,p:Cast,mate:Cast,bow:V){
  const {a,m,local,actor}=p,{t}=f,k=beat(t)
  const near=world(k([75,-1.15],[114,2],[125,1.47],[198,-9],[238,-21],[318,-4],[351,-3],[571,8],[793,14],[877,6],[930,-23],[1034,17],[1080,26]),
    k([1,12],[79,5.23],[104,9.446],[117,5.88],[134,22],[228,29],[354,22],[617,18],[871,27],[1023,22],[1080,26]),41)
  const glare=a?soft(t,388,393,400,410)+soft(t,424,434,450,460)+soft(t,502,515,581,598)+soft(t,948,956,973,984)
    :soft(t,390,398,412,425)+soft(t,442,450,510,529)+soft(t,948,957,980,992)
  const lowered=a?soft(t,400,409,424,433)+soft(t,450,459,486,500)+soft(t,609,622,639,652)
    :soft(t,409,420,444,451)+soft(t,511,529,586,596)
  const flick=world(k([578,-4],[595,-3],[628,-1],[635,.18],[645,-.41],[668,-7],[929,-5],[940,-3.18],[946,-.77],[950,.307],[957,3.32],[965,7]),
    k([591,6.84],[636,6.021],[664,11],[929,8.4],[944,6.323],[949,6.436],[957,7.01],[962,7.125]),2.897)
  const fish=soft(t,925,938,950,957)
  const at=mix(near,flick,fish+soft(t,588,601,651,665))
  const target=mix(mix(at,mate.eye,glare),bow,lowered)
  const keys=a?answers:calls
  const blinkAt=a?blink(t,62,84,112,130,181,227,267,354,405,432,461,485,512,536,578,599,642,694,739,786,809,871,895,955,973,998,1043):
    Math.max(blink(t,31,67,88,119,165,225,377,400,434,454,505,634,661,773,813,860,909,943,984,1042),soft(t,532,540,585,593))
  const focus=local(target)
  const faceBeat:Beat={time:t,keys,blink:blinkAt,focus,lead:a?'left':'right',drop:6+12.6*m.wave(-.281)+6.4*Math.sin(.211*t)
    -8*pulse(t,127,6,10)+15*pulse(t,413,8,12)+9*pulse(t,589,5,9)+12*pulse(t,957,7,10)}
  const portrait=reaction(actor.v,faceBeat)
  if(!a&&t>=536&&t<=591){
    const part=portrait.plan.items[0]!,strength=soft(t,536,545,586,591)
    if(part.type==='head'){
      part.purse=lerp(part.purse??0,.902-.127*breath(t),strength)
      part.smile=lerp(part.smile??0,-.04,strength)
      if(part.acting)part.acting.stretch=lerp(part.acting.stretch??0,-.76,strength)
      portrait.key+='-whistle-'+t
    }
  }
  return {...p,faceBeat,portrait,focus}
}
export function actors(f:Frame,opt:Options={}){
  const o=cast(f,false,opt),a=cast(f,true,opt)
  // The opening exposure is a match frame. Use the previous actors
  // as well as their actual drawings for the measurements on this row.
  const match=f.t===1?chase(previous,{pass:opt.pass,quality:opt.quality}):undefined
  const key=(p:V)=>(match?.a??a).actor.grip.at(p)
  const stud=key([-.285,0,.075]),gem=(match?.a??a).plate.project(stud),bow=(match?.a??a).m.place.world(stud)
  const cap=key([.652,.018,0]),bit=(match?.a??a).plate.project(cap)
  if(match)return {o:{...o,...match.o},a:{...a,...match.a},gem,bow,bit,stud}
  return {o:characterBeat(f,o,a,bow),a:characterBeat(f,a,o,bow),gem,bow,bit,stud}
}
export type Pair=ReturnType<typeof actors>
export type Player=Pair['o']
