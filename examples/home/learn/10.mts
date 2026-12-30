import {push,type Push} from '../../../src/motion/acting/emphasis.ts'
import {type Lesson,values,trace,mag,mean,interval,engine} from './exercises.mts'
export const lesson:Lesson={
 name:'Exaggeration',kind:'exaggeration',files:engine('emphasis','score'),
 teaching:'Explore a far extreme. Then bring the pose back within the character. Give the briefest accent more range. Keep quiet poses quiet.',
 metric:'Project a moving feature at thumbnail size. Average the peak over a short viewing window. Reward a readable change, penalize movement beyond the joint budget and measure how much of the neutral pose changed. The prominence target is a design choice.',
 seed:{range:'literal',select:'whole'},
 language:{range:{literal:'Leave every movement at its first amplitude.',clear:'Add a moderate emphasis allowance.',extreme:'More than double the extreme.'},select:{whole:'Multiply the entire action.',accent:'Push only the accent.',duration:'Scale the accent with its duration and protect the rests.'}},
 exercises:[['pounce','call','worry'],['gasp','surprise'],['relief','flick']],
 grade(c,r){
    const cases=['pounce','call','worry','gasp','surprise','relief','flick']
    const fps=c.fps,duration=[.27,.18,.63,.2,.31,.54,.13][cases.indexOf(c.family)]/c.speed
    const half=Math.max(2,Math.round(fps*duration*.5)),n=4*half+1
    const neutral=2.4*c.load,amplitude=14+1.7*c.load
    const track=trace(n,i=>{
       const a=Math.cos(Math.PI*.5*Math.min(1,Math.abs(i-2*half)/half))**2
       return push(neutral+a*amplitude,a,2*half/fps,r as Push)
    })
    const reach=mag(track),rest=Math.abs(track[0]-neutral)
    const w=Math.max(1,Math.round(.048*fps)),radius=24*c.scale/150
    const screen=mean(track.slice(2*half-w,2*half+w+1).map(deg=>radius*Math.sin((deg-neutral)*Math.PI/180)))/radius
    const excess=interval(reach,0,28.2)
    const cost=6.2*Math.abs(screen-.353)+.37*excess+rest*.58
    return values(Math.exp(-cost),screen>.241&&screen<.417&&rest<.24&&excess<.75,{screen,reach,rest,excess})
 }
}
