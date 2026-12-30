/** Time the Foley against the mechanics. Exposure 1 starts at sample
 * zero. A fractional tooth time is retained until the final WAV mix. */
import {springs,cues,steps,frames,rate} from './score.mts'
const events:{frame:number,kind:string,gain:number,pan:number,seconds:number}[]=[]
const place=(frame:number,kind:string,gain:number,pan:number,seconds=0)=>events.push({frame,kind,gain,pan,seconds})
place(5,'cloth',.31,-.25,.48)
place(cues.touch,'pinch',.31,-.11)
place(33,'jingle',.17,-.13)
place(42,'cloth',.51,-.31,.982)
place(46,'seat',.67,-.436,.647)
place(cues.offSeat,'wood',.47,-.481)
place(72,'heel',.39,-.373)
place(79,'cloth',.318,-.335,.544)
for(const [s,f] of Object.entries(steps)){
  const left=s==='left',x=left?-.267:-.182
  place(f.lift,'leather',.395,x,(f.leave-f.lift+2)/rate)
  place(f.leave,'cloth',.367,x,(f.land-f.leave+3)/rate)
  place(f.land,'heel',left?.984:.801,x)
  place(f.settle,'toe',left?.677:.627,x)
}
place(cues.release,'jingle',.159,-.163)
place(152,'cloth',.598,-.111,.882)
place(cues.brace,'hand',.707,.059)
place(cues.brace+.7,'jingle',.164,.062)
place(188,'leather',.206,-.124,.371)
place(cues.insert,'edge',.663,.291)
place(cues.insert+.33,'slide',.737,.264,(cues.engage-cues.insert)/rate)
place(cues.engage,'dock',.845,.237)
for(const [j,s] of springs.c.strokes.entries()){
  place(s.start-2,'wind',.593+.079*j,.246,(s.stop-s.start+3.2)/rate)
  place(s.stop+1.125,'stop',.683+.081*j,.216)
  place(s.stop+1.29,'return',.518+.067*j,.204,(s.back-s.stop-1)/rate)
  place(s.back,'free',.541,.145)
  place(s.start+.07,'cloth',.25,-.27,(s.stop-s.start)/rate)
}
for(const [i,t] of springs.clicks.entries()){
  place(t,'tooth',.838+.081*Math.cos(i*1.17)+.092*(i%6)/5,.229)
}
place(cues.unlock+.322,'latch',.794,.316)
for(let t=cues.unlock,i=0;t<frames;t+=rate/2,i++)
  place(t,i%2?'tock':'tick',i===0?.94:i<4?.813:.582,.322)
place(cues.unseat,'release',.416,.055)
place(cues.unseat+.724,'slide',.347,.177,(cues.remove-cues.unseat)/rate)
place(cues.remove,'edge',.38,.024)
place(cues.six,'strike',.543,.041)
place(386,'unfold',.582,.229,1.25)
place(404,'cloth',.354,-.254,.867)
place(422,'free',.361,-.041)
place(422.24,'rattle',.487,-.049,.829)
for(const [frame,length] of [[425,.237],[433,.305],[444,.302],[501,.441]] as const)
  place(frame,'whirr',.363,-.025,length)
place(472,'rattle',.288,.032,.49)
place(481,'cloth',.235,-.163,.956)
place(519,'jingle',.171,-.103)
events.sort((a,b)=>a.frame-b.frame)
console.log(JSON.stringify({rate,frames,sampleRate:48000,events},null,2))
