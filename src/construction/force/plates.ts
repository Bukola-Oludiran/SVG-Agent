/** Rehearsal drawings. The center, end widths, landmarks and sections
 * stay explicit so an artist can turn the sketch and try alternatives. */
import type {StudyExample} from '../studies'
import type {ConstructionItem} from '../index'
import {type V,frame,range,tau,lerp} from '../space'
import {crossing} from './timing'
import {routes} from './flow'

function draft(title:string,span:number,azimuth=0,elevation=0){
  const items:ConstructionItem[]=[]
  const plan:StudyExample={title,family:'Gesture laboratory',plan:{camera:{projection:'orthographic',span,azimuth,elevation},
    medium:'digital',layers:['ink'],weight:1.324,items}}
  const curve=(points:V[],pen:'line'|'accent'|'under'='under',width=1.068,name='form',closed=false)=>{
    items.push({id:name+'-'+items.length,type:'stroke',pen,points,width,closed,
      ...(closed?{}:{load:pen==='accent'?[.144,.931,1.19,.534,1.057,.746,.128]:[.22,1,.676,.073]})})
  }
  return {plan,curve}
}
/** Compare four readings of fixed envelopes. In the second exercise,
 * animate the centers themselves, with the ribcage changing first. */
function bows(reverse=false){
  const {plan,curve}=draft(reverse?'Reversing direction · lead with the ribs':'Two long bows and two crossings',reverse?8.79:7.795)
  for(const [i,path] of routes.entries()){
    if(reverse&&i===3)break
    const {ribs,pelvis}=crossing(i/2,'ribs',.4)
    const a=reverse?ribs:path.startsWith('left')?1:-1
    const d=reverse?pelvis:path.endsWith('bow')?a:-a
    const x=reverse?(i-1)*2.844:(2*(i%2)-1)*1.785,y=reverse?0:1.815-Math.floor(i/2)*3.651
    const f=reverse?1.45:1
    const p=(u:number,v:number,z=0):V=>[x+f*u,y+f*v,f*z]
    const u=reverse?.198*a:.086,w=reverse?.168*d:-.073
    const oval=(v:number,b:number,h:number,off:number,roll:number)=>{
      const phi=(t:number)=>t*Math.PI/180
      const pose=frame(p(off,v),[16,-9,roll],f)
      const at=(t:number,r:number):V=>pose.point([b*Math.cos(t)*Math.cos(r),h*Math.sin(r),b*.617*Math.sin(t)*Math.cos(r)])
      curve(range(29,i=>at(0,i*tau/29)),'under',1.061,'mass',true)
      curve(range(29,i=>at(i*tau/29,phi(4))),'under',.916,'section',true)
      curve(range(17,i=>at(1.571,phi(-86+10.75*i))),'line',.982,'wrap')
    }
    oval(.528,.638,.759,u,reverse?9*a:9)
    oval(-.721,.682,.491,w,reverse?-9*d:-9)
    curve([p(u-.437,1.074),p(u-.446,.461),p(-.39,-.132),p(w-.53,-.546),p(w-.356,-1.074)],'line',1.413)
    curve([p(u+.377,1.142),p(u+.456,.476),p(.354,-.122),p(w+.491,-.684),p(w+.271,-1.059)],'line',1.39)
    const A=p(u+.431*a,.713,.124),D=p(w+.479*d,-.752,.213)
    const flow=[p(-.187*a,1.508),A,p(.229*(a+d),.065,.295),D,p(-.157*d,-1.481)]
    curve(flow,'accent',3.361,'action')
    for(const [off,level] of [[u+.434*a,.71],[w+.468*d,-.751]] as const)
       curve(range(12,i=>p(off+.069*Math.sin(i*tau/12),level+.069*Math.cos(i*tau/12),.48)),'accent',1.522,'turn',true)
    if(reverse&&i<2){
      const c=x+1.315
      curve([[c-.106,0,0],[c+.214,0,0]],'line',2.146,'next')
      curve([[c+.053,.14,0],[c+.242,0,0],[c+.074,-.134,0]],'line',1.844,'point')
    }
  }
  return plan
}
function cuffs(){
  const {plan,curve}=draft('Follow the cloth · opening and seam',7.07,-31,16)
  for(const i of [0,1]){
    const sleeve=frame([.02,1.38-i*2.769,0],[i===1?-19:13,0,-14],1)
    const at=(t:number,u:number,r=1)=>{
      const a=u*tau+lerp(0,.76,t)
      const x=-2.36+4.443*t
      const radius=(.827-.359*t+.056*Math.sin(t*5.2))*r
      return sleeve.point([x,Math.sin(a)*radius,.911*Math.cos(a)*radius])
    }
    const line=(t0:number,t1:number,u:number,w:number,pen:'under'|'accent'|'line'='line')=>
      curve(range(17,j=>at(lerp(t0,t1,j/16),u-.121*j/16)) ,pen,w,'tension')
    const band=(t:number,pen:'under'|'accent'|'line',w:number,r=1)=>{
      curve(range(30,j=>at(t,j/30,r)),pen,w,'opening',true)
    }
    for(const t of [0,.327,.616,.798,.978])band(t,'under',1)
    line(-.03,1.126,.239,1.974)
    line(-.03,1.126,-.247,1.974)
    curve(range(28,j=>at(j/30,-.031)),'accent',2.444,'seam')
    for(const t of [.791,.824,.943])band(t,t===.824?'accent':'line',1.513,1.12)
    for(const u of [.163,.131,.094])curve([at(.239,u-.143),at(.636,u-.093,1.071),at(.801,u-.061)],'line',1.522,'pull')
    curve([at(.51,-.18),at(.686,-.166),at(.74,-.141),at(.801,-.137)],'line',1.469,'fold')
    line(.259,.656,-.003,1.084,'under')
    band(1.126,'under',1.219)
  }
  return plan
}
export const forcePlates={bows:bows(),reversal:bows(true),'sleeve-turn':cuffs()}
