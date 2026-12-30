/** Original observation drills. These diagrams compare support, rhythm
 * and phase. Proportions are illustrative, not veterinary measurements. */
import type {StudyExample} from '../studies'
import type {ConstructionItem} from '../index'
import {type V,add,mix,rotate,frame,range,tau,sub,norm,cross} from '../space'
type Line=Extract<ConstructionItem,{type:'stroke'}>
type Pen=NonNullable<Line['pen']>
type Dot=[number,number,number?]
const plain=([x,y,z]:Dot):V=>[x,y,z??0]

function study(title:string,span=8,azimuth=0,elevation=0){
  const items:ConstructionItem[]=[]
  const plan:StudyExample={title,family:'Animal gesture',plan:{camera:{projection:'orthographic',span,azimuth,elevation},
    medium:'digital',layers:['ink'],weight:1.35,items}}
  let to=(p:V)=>p
  const place=(origin:V,yaw=0,size=1)=>{to=frame(origin,[yaw,0,0],size).point}
  const line=(id:string,points:Dot[],width=1.3,pen:Pen='line',load=[.22,1,.83,.16],closed=false)=>{
    items.push({id:id+'-'+items.length,type:'stroke',pen,points:points.map(p=>to(plain(p))),
      width,closed,...(closed?{}:{load})})
  }
  const ring=(c:Dot,rx:number,ry=rx,pen:Pen='under',angle=0,tip=0,width=.83)=>{
    line('mass',range(16,i=>add(plain(c),rotate([rx*Math.cos(tau*i/16),ry*Math.sin(tau*i/16),0],[tip,0,angle]))),
      width,pen,[],true)
  }
  const chain=(j:V[],near=true)=>{
    for(let i=1;i<j.length;i++)line('axis',[j[i-1]!,j[i]!],near?1.7:1.16,near?'accent':'under',[.51,1,.69])
    for(const a of j.slice(0,-1))ring(a,.073,.073,near?'accent':'under')
  }
  return {plan,place,line,ring,chain}
}

export type Footing='whole'|'toe'|'hoof'
/** Hip, knee, heel/hock, toe base and ground contact from one side. */
export function animalLeg(kind:Footing,step=0,depth=0):V[]{
  const whole=kind==='whole',hoof=kind==='hoof'
  const top=whole?1.36:hoof?1.92:1.61
  const heel=whole?-1.51:hoof?-.06:-.62
  const toe=whole?.48:hoof?.08:.18
  return [[-.32,top,depth],[.39,top*.28,depth],[-.45+step*.66,heel,depth],
    [toe+step,hoof?-1.28:whole?-1.58:-1.46,depth],[step+toe+(hoof?.161:.34),-1.74,depth]]
}
function feet(){
  const {plan,place,line,chain,ring}=study('One floor · sole, toes and hoof',7.98)
  line('ground',[[-3.66,-1.75],[3.84,-1.75]],1.06,'under')
  for(const [i,kind] of (['whole','toe','hoof'] as const).entries()){
    place([(i-1)*2.43,0,0])
    const j=animalLeg(kind),[h,k,r,t,p]=j as [V,V,V,V,V]
    const hoof=kind==='hoof',w=hoof?.29:.38
    ring(h,.58,.69,'under',32)
    line('quarter',[[.12,h[1]+.43],[-.56,h[1]+.53],[-.93,h[1]],[-.8,h[1]-.63],
      [-.54,k[1]-.4],[r[0]-.133,r[1]+.18],[r[0]-.12,r[1]-.08]],1.81)
    line('stifle',[[h[0]+.18,h[1]+.09],[k[0]+.16,k[1]+.28],[k[0]+.12,k[1]-.12],
      [r[0]+.202,r[1]+.14],[r[0]+.176,r[1]-.01]],1.54)
    line('tendon',[[r[0]-.14,r[1]+.093],[r[0]-.086,r[1]-.145],[t[0]-.143,t[1]],[t[0]-.16,-1.719],
      [p[0],-1.74],[p[0]+.104,-1.658],[p[0]-.035,-1.52],[t[0]+.097,t[1]+.041],
      [r[0]+.175,r[1]+.03]],1.44,'line',[.29,1.18,.95,.82,.45])
    if(kind==='whole')line('heel',[[-.57,-1.47],[-.52,-1.689],[-.253,-1.738],[p[0],-1.738]],2)
    if(hoof)line('coronet',[[-.105,-1.44],[.169,-1.48],[.273,-1.425]],1.23)
    else for(const d of [.058,.153])line('toe',[[p[0]-d,-1.55],[p[0]-d+.089,-1.62],[p[0]-d+.077,-1.735]],1.21)
    line('wrap',[[k[0]-w,k[1]+.8],[k[0]-.31,k[1]+.55],[k[0]-.84,k[1]+.28]],.8,'under')
    chain(j)
    line('base',[[kind==='whole'?-.55:t[0]-.15,-1.75],[p[0]+.11,-1.75]],3,'accent',[.66,1,.55])
  }
  return plan
}
function stride(){
  const {plan,line,chain,ring}=study('Scissor step · open near, close far',8.05,16,9)
  const shoulder:V=[1.01,.731,0],hip:V=[-1.23,.64,0]
  for(const z of [-.4,.4]){
    const d=z>0?1:-1
    const hind:V[]=[add(hip,[0,0,z]),[-.85-d*.23,-.16,z],[-1.28-d*.68,-.79,z],
      [-1.06-d*.86,-1.429,z],[-.84-d*.86,-1.54,z]]
    const fore:V[]=[add(shoulder,[0,0,z]),[.852+d*.367,-.26,z],[1.15+d*.752,-1.29,z],[1.386+d*.829,-1.54,z]]
    for(const path of [hind,fore]){
      chain(path,z>0)
      for(const sign of [-1,1]){
        line('side',path.map((a,i)=>add(a,[sign*[.37,.22,.113,.09,.063][i]!,i===path.length-1?.031:0,0])),
          z>0?1.49:.84,z>0?'line':'under')
      }
      const end=path.at(-1)!
      line('paw',[add(end,[-.28,.17,0]),add(end,[-.19,0,0]),add(end,[.19,0,0]),
        add(end,[.163,.106,0]),add(end,[-.08,.16,0])],1.71,z>0?'line':'under')
    }
  }
  ring(shoulder,.721,.849,'under',25)
  ring(hip,.76,.82,'under',-26)
  line('back',[[-3.41,1.41],[-2.93,1.16],[-1.68,1.21],[-1.11,1.386],[.46,1.282],[1.23,1.445],[1.934,1.691]],1.97)
  line('tail',[[-3.41,1.41],[-2.85,1.034],[-2.34,.969],[-1.683,.854]],1.43)
  line('ribs',[[-1.05,.117],[-.6,.08],[.45,-.138],[1.07,-.079],[1.52,.333],[2.1,1.009]],1.63)
  line('route',[[-1.29,.63],[-.45,.516],[.634,.44],[1.41,.779],[2.155,1.416]],1.94,'accent')
  for(const x of [-.52,.24,.88])ring([x,.596,0],.695,.694,'under',0,88)
  line('ears',[[1.812,1.436],[1.88,2.295],[2.198,1.908],[2.479,1.883],[2.707,1.772],[2.882,1.511],[3.276,1.409],[3.158,1.152],[2.612,1.029],[2.272,1.09],[1.851,.692]],1.89)
  line('jaw',[[3.226,1.207],[2.78,1.188],[2.559,1.27]],1.27)
  line('eye',[[2.43,1.597,.29],[2.602,1.54,.3],[2.729,1.61,.21]],2.27)
  ring([3.176,1.369],.088,.065,'line')
  line('floor',[[-2.64,-1.54,.4],[2.68,-1.54,.4]],.88,'under')
  return plan
}
function tide(){
  const {plan,line,ring}=study('The turn · body before flippers',8.92)
  line('crest',[[-3.4,.88],[-2.47,.44],[-1.66,.49],[-.35,.29],[.781,.47],[1.68,1.03],[2.01,1.49],[2.5,1.773],[3.088,1.526],[3.265,1.303],[3.657,1.18],[3.412,.86],[2.95,.731],[2.442,.214]],1.994)
  line('trunk',[[2.73,.63],[1.92,-.783],[.605,-1.431],[-.828,-1.296],[-1.857,-.619],[-2.622,.037],[-3.755,-.46],[-3.481,.298],[-3.687,1.187],[-2.622,.43]],2.118)
  line('stroke',[[1.29,-.207,.572],[.03,-.746,.734],[-.632,-1.902,.624],[.42,-1.63,.527],[1.325,-.733,.418]],1.9)
  for(const x of [-1.574,-.55,.605,1.68])ring([x,x>1?.138:-.35],.76,x>1?.71:x<-1?.61:.952,'under',x*24,68)
  ring([2.609,1.216],.562,.49)
  line('route',[[-3.36,.21],[-1.681,-.164],[.121,-.546],[1.471,-.031],[2.452,1.066],[3.299,1.169]],2.366,'accent')
  ring([2.981,1.303,.478],.079,.047,'line',17,0,2.48)
  line('nose',[[3.368,1.21],[3.635,1.184],[3.5,1.069]],2.99)
  for(const i of [-1,0,1])line('whisker',[[3.268,1.01],[3.59,.94+.037*i],[3.976,.73+.17*i]],.95)
  return plan
}
function branch(){
  const {plan,line,chain,ring}=study('The hanging arc · counterbalance',7.92,-13,7)
  line('branch',[[-3.697,2.03],[-2.68,1.881],[-1.606,1.916],[-.616,2.149],[1.63,2.368]],3.62)
  line('bark',[[-3.617,1.857],[-2.806,1.701],[-1.74,1.56],[-.616,1.851],[1.68,2.267]],2.21)
  const hand:V=[-1.438,1.905,0],elbow:V=[-1.29,.969,.15],rib:V=[-.873,.088,.23],hip:V=[-.019,-1.205,0]
  ring(rib,.611,.805,'under',23)
  ring(hip,.635,.474)
  chain([hand,elbow,rib])
  chain([rib,[.103,.174,-.212],[1.126,.93,-.31]])
  chain([hip,[.676,-.512,-.267],[1.096,-1.515,-.347],[1.417,-1.401,-.37]],false)
  chain([hip,[.856,-1.61,.416],[.403,-2.325,.502],[.642,-2.642,.49]])
  for(const x of [-1.54,-1.436,-1.326])line('grip',[[x-.162,1.48,.023],[x-.119,1.964,.21],[x,2.05,.16],[x+.069,1.82,.057]],2.117)
  line('back',[[-1.592,1.749],[-1.558,.82],[-1.46,.016],[-1.096,-.865],[-.461,-1.481],[.08,-1.697]],2.2)
  line('front',[[-1.28,1.798],[-1.05,.843],[-.439,.461],[.196,.334],[1.21,1.035],[1.603,1.281],[1.278,.768],[.175,-.038],[-.384,-.14],[-.033,-.721]],1.722)
  line('ribbon',[[-.294,-1.44],[-1.625,-2.017],[-2.684,-1.753],[-3.22,-.703],[-2.946,-.109],[-2.544,-.333],[-2.673,-.698]],3.24)
  line('path',[[...hand],[-1.26,.87],[-.817,-.28],[-.112,-1.327],[-1.774,-2.115],[-2.982,-1.456]],1.676,'accent')
  ring([-.681,.73,-.341],.518,.494,'line',0,0,1.72)
  ring([-.342,.614],.242,.163,'line')
  ring([-.599,.821],.063,.041,'line',0,0,2.093)
  ring([-.953,.829],.158,.154,'line')
  return plan
}
/** One revolution. Both upper and lower bones have fixed length.
 * The wrist initiates the reversal. The outer feathers trail by lag cycles. */
export function wingStroke(phase:number,side=1,lag=.112){
  if(![phase,lag].every(Number.isFinite)||Math.abs(side)!==1)throw Error('Choose a finite phase, lag and side +1 or -1.')
  const a=phase*tau,wave=(shift:number)=>Math.sin(a-tau*shift)
  const climb=(Math.cos(a)+1)*.5
  const hinge=(r:number,theta:number,sweep:number):V=>rotate([side*r,0,0],[side*sweep,0,side*theta])
  const shoulder:V=[.245*side,.135-.058*wave(.09),0]
  const elbow=add(shoulder,hinge(.592,25+55*wave(0),32+climb*22))
  const wrist=add(elbow,hinge(.653,-12+58*wave(0),-34-24*climb))
  const fingers=range(6,i=>{
    const f=i/5,r=(1.168-.313*f)*(1-.116*climb)
    const end=add(wrist,hinge(r,51*wave(lag+.034*f)+10-34*f,7+54*f))
    return {base:mix(wrist,elbow,.47*f),end}
  })
  return {shoulder,elbow,wrist,fingers,climb}
}
function wing(){
  const {plan,place,line,chain,ring}=study('Pip · the wing turns at the wrist',7.74,-14,12)
  for(const [index,phase] of [.276,.514,.792].entries()){
    place([0,2.105-index*2.083,0],0,.758)
    ring([0,0],.46,.553,'line',0,0,1.52)
    ring([0,.591,.32],.386,.337,'line',0,0,1.74)
    for(const d of [-1,1]){
      const {shoulder,elbow,wrist,fingers}=wingStroke(phase,d)
      chain([shoulder,elbow,wrist])
      for(const {base,end} of fingers){
        const across=norm(cross(sub(end,base),[0,0,1]))
        const mid=mix(base,end,.652)
        line('plume',[base,add(mid,across,.071*d),end,add(mid,across,-.075*d)],1.18)
      }
      line('leading',[shoulder,elbow,wrist,fingers[0]!.end],2.44,'accent')
      ring([d*.142,.66,.67],.035,.066,'line',0,0,1.6)
    }
    line('bill',[[-.117,.543,.67],[0,.406,.917],[.117,.543,.67],[-.117,.543,.67]],1.8)
    line('tail',[[-.223,-.33,-.32],[-.433,-.791,-.58],[0,-.63,-.56],[.43,-.789,-.58],[.256,-.328,-.32]],1.65)
  }
  return plan
}
export const animalExamples={footings:feet(),'cross-step':stride(),tide:tide(),branch:branch(),wingbeat:wing()}
