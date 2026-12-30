import {loadResponse,type LoadRule} from '../../../src/motion/acting/load.ts'
import {type Lesson,engine,trace,mean,rms,mag,delta,interval,values,pos} from './exercises.mts'
export const lesson:Lesson={
 name:'Squash and stretch',kind:'load',files:engine('load','score'),
 teaching:'Use a short change of shape to describe speed and weight. Preserve volume. Choose the soft material at the contact and let hard parts rotate at their joints.',
 metric:'Measure the area of a drawn cross-section, the distance and duration of the load impulse, recovery and strain outside the contact. The arrival energy is proportional to mass times speed squared. Softness varies with each material. The tolerances are author choices.',
 seed:{pulse:'rigid',section:'single'},
 language:{pulse:{rigid:'Take the whole landing with translation. Keep the contact pad rigid.',sustain:'Start the stretch early and let the pad take a prolonged load.',impact:'Stretch just before landing. Compress beside the contact and show one small recovery.',snap:'Use one large impact drawing with a very fast return.'},section:{single:'Change the axis along the load alone.',paired:'Use the reciprocal width under compression. Leave the contact point fixed.'}},
 exercises:[['wool','rubber','cork'],['felt','leather'],['down','springboard']],
 grade(c,policy){
    const k=({wool:.12,rubber:.16,cork:.049,felt:.095,leather:.07,down:.145,springboard:.042} as Record<string,number>)[c.family]
    const fps=c.fps,contact=Math.round(fps*.64),f=Array.from({length:fps*2},(_,frame)=>loadResponse({frame,contact,fps,load:c.load,speed:c.speed,compliance:k},policy as LoadRule))
    const strain=f.map(p=>1-p.height),peak=Math.max(...strain)
    const area=mag(f.map(p=>p.height*p.width-1))
    const duration=24/fps*strain.filter(x=>x>peak*.35).length
    const ahead=Math.max(0,...strain.slice(0,contact).map(x=>-x))
    const early=mag(strain.slice(0,contact-Math.ceil(.18*fps)))
    const residual=mag(strain.slice(contact+Math.ceil(.54*fps)))
    const work=Math.pow(peak/k,2)/(c.load*c.speed*c.speed)
    const offset=24*(strain.indexOf(peak)-contact)/fps
    const miss=interval(work,.62,1.23)+interval(duration,2,4)*.48+interval(offset,.2,3.5)*.12
    const balance=interval(ahead/Math.max(peak,.001),.12,.55)
    const error=Math.min(2,miss)+3*balance+22*area+15*(early+residual)
    return values(Math.exp(-.81*error),area<.005&&miss<.12&&balance<.04&&residual<.006,{area,peak,recovery:residual,work,duration,preStretch:ahead})
 }
}
