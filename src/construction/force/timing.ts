/** One shared exposure clock. A bird rides the actual hand until takeoff,
 * then continues in stage space. A pose is solved anew for each exposure. */
import {type V,clamp,frame,add} from '../space'
import {rise} from './attention'
import {forcePose,type ForceRequest} from './pose'
import {handFrame} from '../volume-read'
import {figureItem,signOf} from '../pose'
import {type StudyActor,type StudyView} from './view'

export const timing={fps:24,frames:108,touch:0,lean:44,lift:63,push:84} as const
export {rise} from './attention'
export function benchMotion(actor:StudyActor,options:Pick<ForceRequest,'side'|'path'|'anchor'>={}){
  const s=figureItem.parse(actor),side=options.side??'right',far=side==='right'?'left':'right'
  const mirror=-signOf(side)
  const local=frame(s.at,s.rotate,s.scale)
  const reach=(f:number):ForceRequest=>{
    const lift=rise(f,60,81),a=rise(f,11,44)
    const beat=f<=11?'touch':f<61?'lean':'push'
    const look:V=[mirror*(2.72*rise(f,4,18)-4.12*rise(f,24,45)+4*rise(f,73,87)),
        -4*rise(f,3,16)+5*rise(f,24,41)+3.21*rise(f,49,54)
          -16*rise(f,55,71)+5.23*rise(f,78,92),
        mirror*(-5.05*rise(f,6,26)+3.31*rise(f,32,48)+5.23*rise(f,55,72)-2.47*rise(f,80,96))]
    return {...options,side,beat,look,...(beat==='lean'?{travel:a}:beat==='push'?{travel:lift}:{})}
  }
  const release=forcePose(s,reach(timing.lift))
  const launch=release.space.point(handFrame(release.figure,release.pose,far).point([0,.434,.082]))
  return (f:number)=>{
    if(!Number.isFinite(f))throw Error('Choose a finite exposure.')
    f=clamp(f,0,timing.frames-1)
    const lift=rise(f,timing.lift,83),stretch=rise(f,50,64)
    const pulse=rise(f,timing.lift,75)
    const wing=(f-61)/8.8+.184
    // Carry the rising palm velocity across separation. A zero-slope
    // easing here lets the hand overtake the bird on the first two frames.
    const u=clamp((f-timing.lift)/20)
    const height=1.422*u*(1-u)**3+1.484*lift+.108*rise(f,71,79)-.093*rise(f,81,96)+
      pulse*(.062*Math.sin(wing*Math.PI*2+.31)+.047*Math.sin(.41*(f-64)))
    const move:V=[.024*mirror*lift,height,.337*Math.sin(lift*Math.PI)-.145*lift-.105*rise(f,88,104)]
    const at=f>=timing.lift?add(launch,local.vector(move),s.heads/7.24):undefined
    const blink=(f0:number)=>rise(f,f0,f0+2)-rise(f,f0+2,f0+5)
    const view:StudyView={
      pip:{open:stretch,phase:wing,lift,nod:.69*rise(f,10,23)-.521*rise(f,24,32)+.6*rise(f,42,49)-.71*rise(f,56,62),...(at?{at}:{})},
      blink:blink(7)+blink(54),smile:.5*rise(f,32,43)+.77*rise(f,90,106)-.47*rise(f,50,61),
      surprise:rise(f,55,67)-.713*rise(f,86,104),
    }
    return {request:reach(f),view,airborne:!!at,frame:f}
  }
}
/** A reversing bow travels through a crossover when the two masses
 * change direction at different times. Return signed, editable offsets. */
export function crossing(t:number,lead:'ribs'|'pelvis'='ribs',lag=.29){
  if(!Number.isFinite(t+lag)||lag<0||lag>=1)throw Error('Use a finite phase and a lag from zero up to one.')
  const first=1-2*rise(t,0,1-lag)
  const last=1-2*rise(t,lag,1)
  return lead==='ribs'?{ribs:first,pelvis:last}:{ribs:last,pelvis:first}
}

/** Quiet acting exercise. The eyes find the sound, the ear tips, and
 * the hand follows on a longer arc. Keep the heels where they started. */
export const listening={fps:24,frames:108,wait:0,notice:15,reach:39,hear:61,answer:99} as const
export function listenMotion(actor:StudyActor,options:Pick<ForceRequest,'side'|'path'>={}){
  const s=figureItem.parse(actor),side=options.side??'right'
  const k=signOf(side)
  // Validate the free figure and the destination before the first drawing.
  forcePose(s,{beat:'listen',side})
  return (f:number)=>{
    if(!Number.isFinite(f))throw Error('Choose a finite exposure.')
    f=clamp(f,0,listening.frames-1)
    const head=rise(f,11,21),find=rise(f,9,13),reply=rise(f,78,100)
    const tilt=rise(f,48,69)-.74*rise(f,74,97)
    const nod=rise(f,79,86)-rise(f,86,95)
    const blink=(at:number)=>rise(f,at,at+2)-rise(f,at+2,at+5)
    const travel=clamp((f-13)/46)
    const look:V=[k*(-4.56*head+4.88*rise(f,20,48)+3.21*tilt),
      -4.2*head+4.13*rise(f,21,34)+4.28*nod+1.73*tilt,
      k*(-2.27*head+3.75*rise(f,24,40)-4.196*tilt)]
    const request:ForceRequest={...options,beat:'listen',travel,side,look}
    const view:StudyView={pip:false,blink:blink(17)+blink(80),
      smile:.343-.301*rise(f,9,21)+.774*reply,
      surprise:rise(f,12,22)-.498*rise(f,39,60)-.448*reply,
      glance:[.098+.436*find-.221*rise(f,26,45)+.071*tilt-.136*reply,
        1.37-2.88*find+.837*rise(f,25,43)+.858*reply]}
    return {request,view,frame:f,airborne:false}
  }
}
