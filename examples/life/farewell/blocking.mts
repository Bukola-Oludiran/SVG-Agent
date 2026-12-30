import {shoulderPivot} from '../../../src/construction/life/shoulder.ts'
import {type V,turn,Y,add,sub} from '../../../src/construction/space.ts'
import {type Walk,plant} from '../../../src/construction/performance/feet.ts'
import {gesture,within} from '../../../src/construction/performance/actions.ts'
import {flexHand} from '../../../src/construction/performance/intent.ts'
import {type Body,block,placement,loose,at,motion} from '../station/company.mts'
import {bear} from '../../../src/construction/lantern/grip.ts'
import {cradle} from '../../../src/construction/lantern/grip.ts'
import {spin,change,apply} from '../../../src/construction/handoff/geometry.ts'
import {workingElbow} from '../../../src/construction/winding/reach.ts'
import {answeringHead,standTall,reachSky,otherSleeve} from './answer.mts'
import {liftHead,freeSleeve,weight} from './lift.mts'
import {follow} from './pause.mts'
import type {Direction} from './score.mts'
import {oruHead,amaHead,liftHand,balance,offHand} from './wave.mts'
import {type Lamp} from '../lantern/motion.mts'

export type TimedBody=Body & {t:number}
const stance=(a:V,b:V):Walk=>({
  left:{start:plant(...a),steps:[]},right:{start:plant(...b),steps:[]}
})
const oruMarks=stance([1.572,.712,29],[.051,-.128,7])
const amaMarks=stance([-1.61,-.396,48],[-2.825,-.656,16])

export function inventor(t:number,breath:number,direction:Direction='concern'){
  const yaw=10
  const head=t<421?oruHead(t):t<=570?follow(t,direction):liftHead(t,direction)
  return {t,...block({who:'oru',t,walk:oruMarks,place:placement([.709,0,.342],yaw),
    pelvis:[0,1,1],...weight(t,breath),head,
    phase:t*.104,air:.232+.09*Math.sin(t*.06),flutter:breath*.18})}
}

export function watchmaker(t:number){
  const c=at(t),breath=Math.sin(.089*t),yaw=27
  const nod=c([421,-7],[442,4],[481,17],[520,15],[554,11],[570,9])
  const head:V=t<421?amaHead(t):t<=570?[11,nod,4+1.52*breath]:answeringHead(t)
  return {t,...block({who:'ama',t,walk:amaMarks,place:placement([-2.253,0,-.586],yaw),
    height:3.634+.021*breath+standTall(t),pelvis:[0,2,1],ribs:[8,head[1]*.38,-3],
    head,phase:t*.109,air:.264,flutter:breath*.21})}
}

export function openHand(t:number,curl:number){
  const arc=t>570?freeSleeve(t):t<421?balance(t):motion(t,[
    [421,8,67,.275,-.176,23,.17],[459,26,94,.422,.134,9,.17],
    [479,34,108,.518,.065,1,.17],[537,31,111,.532,.063,12,.17],
    [570,19,109,.338,-.059,35,.17]])
  const hand=gesture(inventor(t,0).stance.job,'right',arc)
  return {...hand,spec:flexHand('oru',hand.spec,curl)}
}

/** Roll the upper arm outward as the lantern comes past the shoulder. */
function brace(t:number){
  return at(t)([794,0],[838,27],[852,32],[877,22],[910,15],[927,19],[958,0],
    [997,39],[1028,58],[1053,62],[1069,55],[1090,66],[1121,57],[1156,67],
    [1243,59],[1287,48],[1338,29],[1372,0],[1450,7],[1502,19],[1590,1],[1670,7],[1734,0])
}

function hold(p:TimedBody,lamp:Lamp){
  const {bar}=lamp
  const basis=change(spin([0,-21,0]),v=>apply(bar.basis,v))
  const spec=cradle('oru',within({center:bar.center,basis},p.place),1)
  const pole=workingElbow(p.stance.job,{wrist:spec.wrist,frame:spec.basis,hand:{spec}})
  const angle=brace(p.t)
  if(!angle)return {spec,pole}
  const {joint}=shoulderPivot(p.stance.job.pose,'left').at(spec.wrist,'follow')
  const guide=turn(sub(pole,joint),sub(spec.wrist,joint),angle)
  return {spec,pole:add(joint,guide)}
}

export function carry(p:TimedBody,lamp:Lamp,curl:number){
  const {force,bar,center,closing,effort}=lamp
  const pose=loose(p,hold(p,lamp),openHand(p.t,curl))
  bear(pose.left.seat,within(bar,p.place),closing,turn(force,Y,-p.place.yaw),effort)
  pose.grip.center=p.place.local(bar.center)
  pose.grip.mass=p.place.local(center)
  return pose
}

export function listen(p:TimedBody){
  if(p.t>570)return loose(p,reachSky(p.t),otherSleeve(p.t))
  const wave=p.t<421?liftHand(p.t):motion(p.t,[
    [421,29,92,.21,-.621,31,.064],[447,21,89,.146,-1.439,24,.16],
    [474,17,82,.146,-1.332,24,.261],[492,2,64,.203,-.679,19,.337],[509,-7,51,.344,.152,14,.384],
    [544,-3,45,.321,.107,7,.327],[570,1,49,.319,.087,12,.313]])
  const rest=p.t<421?offHand(p.t):motion(p.t,[[421,-4,57,.357,.136,13,.29],[570,6,61,.278,.178,17,.379]])
  return loose(p,wave,rest)
}
