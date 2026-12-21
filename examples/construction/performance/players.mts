/** An original supporting cast for a design exercise in Oru's city.
 * Every model starts at rest. A role suggests a shape and a tool.
 * It never supplies a mandatory emotion, gender or moral alignment. */
import type {ConstructionPlan} from '../../../src/construction'
import {figureItem,type Figure} from '../../../src/construction/pose'
import {studyHead,studyBuild} from '../../../src/construction/cast'
import {faceStyle} from '../../../src/construction/head'
import {faceBeat} from '../../../src/construction/acting'
import {type V} from '../../../src/construction/space'
export const players=['sena','miro','ama'] as const
export type Player=typeof players[number]
export const jobs={
  sena:'Sena holds the gates until every passenger is clear.',
  miro:'Miro tunes the bells by ear, one overtone at a time.',
  ama:'Ama repairs the watchworks and keeps the spares in her apron.',
}
export function player(id:Player,decorated=true):Figure{
 const a=id==='sena',m=id==='miro'
 const face=studyHead({planes:{muzzle:.01,chinSeat:.021,earAdvance:.088,earLift:.013,lipLine:'diagonal'},
     expressive:.821,roundness:.7,eyeModel:'sphere'},a?'taper':m?'long':'pear',a?.795:m?.88:.844)
 const {color,...h}=faceStyle.parse({...face,...faceBeat({emotion:'smile',strength:0}),
   hair:decorated?(a?'crop':m?'swept':'crop'):'none',expressive:a?.769:m?.536:.79,
   eye:a?.959:m?.874:.951,roundness:a?.233:m?.131:.836,
   jaw:a?1.031:m?.911:1.043,nose:a?1.19:m?1.44:.862,freckles:false,
   planes:{...face.planes,
    widths:a?{vault:.664,temple:.749,orbit:.72,cheek:.696,ramus:.611,angle:.579,chin:.312}:
      m?{vault:.592,temple:.636,orbit:.62,cheek:.576,ramus:.533,angle:.498,chin:.332}:
      {vault:.604,temple:.674,orbit:.711,cheek:.752,ramus:.746,angle:.657,chin:.425},
    eyeLevel:a?.006:m?.026:-.007,eyeSpacing:a?.962:m?.911:1.047,
    eyeOpening:a?.941:m?.765:1.024,eyeSweep:a?1.144:m?.83:1,eyeRise:a?.022:m?-.005:.004,
    irisSize:a?.942:m?.875:.989,pupilSize:a?.943:m?.95:.924,
    chinRound:a?.44:m?.485:1.084,cheekLead:a?.024:m?.008:.031,
    forehead:a?.009:m?-.013:.018,chinLead:a?.046:m?.014:.009,
    jawAngleHeight:a?.017:m?-.012:.008,jawSweep:a?-.25:m?.38:.742,
    earHeight:a?.871:m?1.127:.89,earWidth:a?.793:m?1.265:.934,earFlare:a?.883:m?1.273:1.04,
    lipVolume:a?1.08:m?.728:1.168,lowerFullness:a?1.044:m?.868:1.186,mouthWidth:a?.949:m?1.026:.91,
    mouthLevel:a?-.008:m?-.014:.004,tipLift:a?.001:m?-.013:.017,noseWidth:a?.829:m?1.022:1.173,
    character:a?{browArch:.938,browWeight:.85,browRest:.347,hairline:-.028}:
      m?{browArch:-.244,browRest:.887,browWeight:1.628,lowerLid:.537,hairline:.032}:
      {browArch:.11,browRest:.985,browWeight:1.153,lowerLid:.936,underChin:.799,hairline:.018},
   }})
 let f=studyBuild({type:'figure',id,face:h,faceDetail:'portrait',neck:{length:a?1.07:m?1.107:.911},
   physique:{template:m?'male':'female'},story:jobs[id],color:a?'#9e5937':m?'#734130':'#b87651',
   garment:'unitard',fabric:'#4b6680',shoes:{height:a?.67:m?.42:.329,laces:a?0:m?3:1,ease:.763},
   handSize:a?.767:m?.813:.854,footSize:a?.962:m?1.026:.877,
   leftArm:{spread:19,bend:7,handDetail:'full'},rightArm:{spread:19,bend:7,handDetail:'full'},
   leftLeg:{stance:7,bend:6},rightLeg:{stance:7,bend:6}},
   a?'athletic':m?'lean':'broad',a?.686:m?1:.542)
 if(id==='ama'){
   // A narrow upper cage flows into the apron. The wide section is
   // low, at the hips. Carry that weight through knee, calf and sole.
   f=figureItem.parse({...f,shoulders:1.464,hips:1.892,fabric:'#31415c',
     physique:{...f.physique,cage:.962,breast:.096,thigh:1.256,calf:1.258,socketSpan:.924,
       torso:{shape:'pear',projection:.207}},
     leftArm:{...f.leftArm,spread:35.5,swing:-3.8,bend:10,shrug:-.071},rightArm:{...f.rightArm,spread:35.5,swing:-3.8,bend:10,shrug:-.071},
     leftLeg:{stance:1.97,foot:[9,0,0],swivel:6},rightLeg:{stance:1.97,foot:[-9,0,0],swivel:6},
     footSize:.971,shoes:{height:.343,laces:2,ease:.93}})
 }
 if(!decorated)return f
 return figureItem.parse({...f,garment:a?'tunic':'unitard',
   tunic:!a?undefined:{trail:0,flare:a?.26:.077},
   belt:{color:'#472b41',trim:'#eaa130',width:a?.097:m?.062:.083},
   facings:!a?undefined:{point:a?.39:.615,lapel:'#1d3843',inset:'#e3dab8',trim:'#ce782e'},
   sockets:[{id:'medal',level:.794,turn:0},{id:'pin',level:.78,turn:-.102}],
   trim:'#f7cd93'})
}
export type Item=ConstructionPlan['items'][number]
export function headDress(f:Figure,bust:boolean){
 const list:Item[]=[],a=f.id==='sena',m=f.id==='miro'
 const link=(pin='base')=>({item:f.id,pin:(bust?'':'head-')+pin})
 const mount=link(),gold='#be8230',dark='#35213b',trim='#e6ce8a'
 for(const d of [-1,1]){
   const side=d===1?'left':'right',lobe=link(side+'-lobe')
   const point:V=[d*.018,-.013,.008]
   if(!m)list.push({type:'solid',id:side+'-stud',shape:'ellipsoid',at:point,size:[.053,.053,.054],facets:18,mount:lobe,color:gold})
   if(a){
     list.push({type:'lathe',id:side+'-drop',mount:lobe,at:[d*.024,-.115,.015],
       rotate:[d*44,0,0],profile:[[.042,0],[.051,0],[.051,.012],[.042,.012]],aspect:1.683,segments:8,loop:true,weight:1.045,color:gold})
     list.push({type:'solid',id:side+'-crystal',mount:lobe,at:[d*.024,-.115,.021],
       size:[.029,.032,.024],shape:'box',rotate:[d*44,0,45],color:dark})
   }
   if(!a&&!m){
     const x=d*.161
     list.push({type:'lathe',id:side+'-lens',mount,at:[x,-.031,.383],rotate:[d*15,-2,0],
       profile:[[.131,-.004],[.142,-.003],[.142,.005],[.131,.008]],loop:true,
       segments:40,weight:1.063,color:gold})
     list.push({type:'stroke',id:side+'-arm',mount,points:[[d*.256,.068,.359],[d*.29,.069,.341],[d*.346,.069,.231],[d*.388,.065,.043],[d*.395,.059,-.089],[d*.392,.04,-.151],[d*.383,-.007,-.196]],steps:4,thickness:.007,color:gold})
   }
   if(m){
     list.push({type:'lathe',id:side+'-phone',mount:link(side+'-ear'),at:[d*.075,.004,-.012],
       rotate:[87*d,0,0],profile:[[.111,-.057],[.142,-.033],[.151,.016],[.136,.051],[.117,.062],[.11,.087],[.079,.099],[.073,.09],[.038,.094],[.033,.112],[.001,.116]],
       seams:[2,4,6,8],segments:36,color:gold,weight:.89})
   }
 }
 if(!a&&!m)list.push({type:'stroke',id:'bridge',mount,points:[[-.034,-.004,.419],[-.021,.006,.426],[0,.011,.431],[.021,.006,.426],[.034,-.004,.419]],thickness:.007,color:gold})
 if(m){
   for(const [i,z] of [-.056,-.158].entries()){
     list.push({type:'stroke',id:'band-'+i,mount,points:[[-.4,.073,z],[-.392,.289,z],[-.292,.476,z],[-.136,.56,z],[.09,.569,z],[.294,.478,z],[.388,.31,z],[.41,.062,z]],thickness:.015,color:dark})
   }
   // A hair lock is a pointed, curved volume with a folded surface.
   const tufts:V[][]=[
     [[-.19,.272,.254],[-.21,.425,.281],[-.121,.536,.278],[.073,.595,.234],[.212,.629,.139],[.269,.678,.075]],
     [[-.096,.354,.267],[.086,.458,.344],[.202,.483,.333],[.298,.445,.28],[.372,.48,.217],[.402,.516,.146]],
     [[-.23,.273,.183],[-.291,.379,.207],[-.298,.465,.191],[-.244,.557,.146],[-.09,.637,.137],[-.001,.672,.097]],
     [[-.192,.307,.288],[-.18,.403,.335],[-.111,.432,.39],[-.082,.365,.413],[-.115,.277,.406],[-.092,.188,.419]],
   ]
   for(const [i,rail] of tufts.entries()){
     const delt:V[]=rail.map((_q,k)=>{
       const a=rail[Math.max(0,k-1)]!,b=rail[Math.min(rail.length-1,k+1)]!
       const l=Math.hypot(a[0]-b[0],a[1]-b[1]),r=[.039,.075,.074,.045,.021,.0004][k]!*(i===3?.48:1)
       return [(a[1]-b[1])*r/l,(b[0]-a[0])*r/l,k===rail.length-1?.0003:r]
     })
     list.push({type:'patch',id:'tuft-'+i,mount,rails:[-1,-.5,0,.5,1].map(j=>rail.map(([x,y,z],k):V=>
       [x+j*delt[k]![0],y+j*delt[k]![1],z+(.66-j*j)*delt[k]![2]])),contours:[.231,.327],steps:9,weight:.9,color:dark})
   }

 }
 if(!a&&!m){
   list.push({type:'solid',id:'knot',mount,at:[0,.226,-.474],shape:'ellipsoid',size:[.546,.493,.496],facets:bust?24:19,color:dark})
   list.push({type:'lathe',id:'band',mount,at:[0,.279,-.034],rotate:[0,-78,0],aspect:1.16,
       profile:[[.321,-.059],[.363,-.053],[.382,-.051],[.39,-.035],[.388,.017],[.374,.037],[.32,.062]],seams:[2,5],segments:56,weight:.991,loop:true,color:gold})
   for(let i=0;i<7;i++){
     const a=i*.364-.92
     list.push({type:'solid',id:'roll-'+i,shape:'ellipsoid',mount,at:[.281*Math.sin(a),.299+.023*Math.cos(i*4),.311*Math.cos(a)],
       size:[.169,.129,.14],facets:bust?16:12,rotate:[0,0,16],color:dark})
   }
 }

 if(a){
   list.push({type:'lathe',id:'cap',mount,at:[0,.361,-.046],rotate:[0,-87,-11],aspect:1.143,
      profile:[[.387,-.083],[.417,-.077],[.418,-.014],[.427,-.009],[.449,.133],[.44,.151],[.312,.188],[.01,.202]],segments:52,seams:[2,4],color:dark,weight:1.03})
   const rails=[
     [[-.399,.32,.028],[-.3,.29,.291],[0,.287,.427],[.247,.262,.319],[.411,.204,.076]],
     [[-.399,.302,.015],[-.295,.258,.329],[0,.217,.465],[.252,.214,.37],[.411,.221,.04]],
     [[-.399,.286,.039],[-.295,.216,.391],[0,.187,.536],[.252,.157,.42],[.411,.215,.04]]
   ] as V[][]
   list.push({type:'patch',id:'visor',mount,rails,steps:8,seams:[.805],weight:1.12,color:dark})
   list.push({type:'solid',id:'emblem',shape:'box',size:[.099,.099,.034],mount,at:[0,.384,.452],rotate:[0,-14,45],color:gold})
   list.push({type:'solid',id:'jewel',shape:'box',size:[.048,.048,.034],mount,at:[0,.384,.472],rotate:[0,-14,45],color:trim})
 }
 return list
}
export function portrait(id:Player,turn:V=[31,1,0],dress=true):ConstructionPlan{
 const f=player(id,dress)
 return {camera:{azimuth:0,elevation:0,projection:'orthographic',span:1.598,target:[0,.085,0]},
    items:[{type:'head',id:f.id,...f.face,color:f.color,rotate:turn,bust:false},...(dress?headDress(f,true):[])],
    paper:'#ffffff',ink:'#191724',weight:1.28,size:1900,layers:['ink'],spot:{pass:'contour',line:'brush',features:'portrait'}}
}
