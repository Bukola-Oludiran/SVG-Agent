import {listen,separation,type Blocking} from '../../../src/motion/acting/staging.ts'
import {type Lesson,values,trace,interval,delta,mag,total,engine} from './exercises.mts'
export const lesson:Lesson={
 name:'Staging',kind:'staging',files:engine('staging','score'),
 teaching:'Stage one idea at a time. Offset the turn that answers a call. Let each character look into open space. Protect the principal features from tangencies and the edge.',
 metric:'Measure simultaneous primary motion before the cue, the peak velocity of the answer, clear space between silhouettes, signed edge clearance and support for a centred exchange.',
 seed:{response:'together',field:'keep'},
 language:{response:{together:'Move both characters through the beat.',handoff:'Let the leader finish. Start the answer just after the accent.',late:'Hold long enough to cover most of the answer.'},field:{keep:'Keep the first layout.',thirds:'Stage the two centers of interest near opposite thirds.',margins:'Move the two centers of interest out to the margins.'}},
 exercises:[['debate','duet','rescue'],['exchange','relay'],['whisper','signal']],
 grade(c,p){
   const r=p as Blocking,d=c.fps/24,idx=['debate','duet','rescue','exchange','relay','whisper','signal'].indexOf(c.family)
   const start=1,accent=Math.round((8+idx*.9)*d),end=accent+Math.round((11-idx*.48)*d/c.speed)
   const traceX=trace(end+1,i=>listen(i,start,accent,end,r)/end)
   const v=delta(traceX).slice(1),overlap=total(v.slice(0,accent-1)),peak=mag(v)*d
   const width=c.scale*8,mid=.5+c.angle*.003
   const a=.055+.03*(c.load-.8),left=(mid-a)*width,right=(mid+a)*width
   const pair:[number,number]=idx%2?[left,right]:[right,left]
   const shifts=separation(width,pair,r)
   const [x,y]=pair.map((x,i)=>(x+shifts[i])/width).sort((a,b)=>a-b)
   const outer=.115+.04*c.load,inner=.086+.024*c.speed
   const gutter=y-x-2*inner,edge=Math.min(x,1-y)-outer,center=Math.abs(.5-(x+y)/2)
   const e=interval(gutter,.064,.271)+interval(edge,.055,.30)+interval(center,0,.06)
   const h=overlap+2*interval(peak,.046,.197)
   return values(Math.exp(-3.1*h-4*e),e<.005&&h<.02,{overlap,peak,gutter,edge,center})
 }
}
