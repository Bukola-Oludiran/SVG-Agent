import {portraitRig,nasalSilhouette,type FacePose} from '../../src/motion/acting/portrait.ts'
export const model: FacePose = {
  planes:{earAdvance:.101,earWidth:1.23,earHeight:.87,earLift:-.022,chinSeat:.018,chinWidth:.99,chinRound:.44,temple:1.04,
    eyeRise:.009,eyeOpening:1.17,eyeSpacing:1.05,irisSize:1.104,pupilSize:1.15,
    socketInset:.019,eyeWrap:-.007,eyeSweep:1.06,tipLift:.015,noseWidth:1.10,lipLine:'diagonal',
    cheek:1.06,jawTurn:1.03,mouthWidth:1.13,lipVolume:1.06,cornerLift:1.27},
  jaw:.99,eyeModel:'sphere',nose:.91,eye:1.21,expressive:.97,roundness:.74,
}
export const expression={yaw:39,pitch:0,roll:0,smile:0,gazeX:.67,gazeY:0,
    mouth:0,shut:0,nearBrow:0,farBrow:0,tail:0,arch:0,raise:0,squint:0,tilt:0,purse:0,
    fixation:2.7,bridge:.022,lift:0,detail:1,solid:1,shape:1,drift:0}
export type Expression=typeof expression
export function oru(data:Partial<Expression>={}){
 const e={...expression,...data}
 const brow=(inner:number)=>({inner,arch:e.arch+.34*inner,tail:e.tail,upper:e.raise,cheek:e.squint})
 const rig=portraitRig({...model,smile:e.smile,purse:e.purse,gaze:[e.gazeX,e.gazeY],blink:e.shut,
   acting:{right:brow(e.nearBrow),left:brow(e.farBrow)},mouth:e.mouth,mouthTilt:e.tilt},
  {center:[61,-68],yaw:e.yaw,pitch:e.pitch,height:501,distance:6.8})
 const B=rig.ball,C=B.origin(1),d=B.direction,L=e.fixation
 const goal:[number,number,number]=[d[0]*L,C[1]+d[1]*L,C[2]+d[2]*L]
 return {...rig,bridge:nasalSilhouette(rig,e.bridge),goal}
}
