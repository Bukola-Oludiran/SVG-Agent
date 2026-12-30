/** One ring drives six retracting detents. The first one can trip
 * and fall back alone. A two-flash command only jars the mechanism. */
import {jewel,pin,wheel} from '../wind/metal.mts'
import {shove,navy,round,path,rim,stroke,arc,rotate,group,star,oval,
  repeat,ice,linear,radial,glint,snow,brass,gilt} from '../station/style.mts'
import {ease,pulse} from '../station/company.mts'
import {engraving,linkage,projectBird,projection,strikes} from './lock.mts'

export function alloys(){
  return radial('opal11',[[0,'#fff9c1'],[.556,'#ffeab1'],[.934,'#ffc07e'],[.981,'#e78252'],[1,'#833349']],.51,.456,.553)+
    linear('jet11',[[0,'#345584'],[.163,'#173661'],[.482,'#101535'],[.58,'#1a264a'],[1,'#0a0e25']])+
    linear('glaze11',[[0,'#c4faf2'],[.074,'#66e4d6'],[.17,'#41b1b7'],[.44,'#11728d'],[.601,'#17547a'],[1,'#142954']],.36,.93)+
    linear('plated11',[[0,'#571b33'],[.07,'#a13b43'],[.137,'#e58740'],[.35,'#ffde70'],
      [.45,'#fffaac'],[.541,'#ffda78'],[.586,'#d97344'],[.7,'#77283c'],[.849,'#f79445'],[1,'#772e45']],.53,.978)
}

const gold='@plated11',shell='@jet11',teal='@glaze11'
const line='#59213b',white='#fffef1'
export const snap=(t:number)=>ease(t,1327,1345)
export const jolt=(t:number)=>pulse(t,452,12,15)-.3*pulse(t,470,6,13)
const opal='M0 -320A320 320 0 1 0 0 320A320 320 0 1 0 0 -320Z'

function housing(){
  const brace=path('M-235 -393Q0 -515 235 -393L209 -343Q0 -423 -209 -343Z',shell,navy,5)
    +stroke('M-232 -392Q0 -509 232 -392',gold,10)+stroke('M-214 -382Q0 -488 214 -382',brass,3)
  const backing=round(0,0,444,shell,navy,8)+repeat(6,i=>rotate(i*60,brace))
  const crown=rim(446,navy,18)+rim(444,gold,12)+rim(438,glint,1.46)
    +rim(426,gold,3)+rim(420,navy,5)+rim(400,teal,36)
  return group('housing',backing+crown+rim(389,navy,17)+rim(390,gold,10)+rim(366,shell,33))
}

function ratchet(t:number){
  const score=repeat(108,i=>rotate(i*10/3,
    path('M-4 -361L-7 -375Q-6 -379 4 -378L7 -361Z',i%3?brass:gilt,line,1.86)
    +stroke('M-4 -374H3',glint,1.365)))
  const band=repeat(6,i=>rotate(i*60,stroke(arc(401,11,49),ice,1.4,.575)+jewel(0,-401,8,.7)))
  const lift=linkage(t).reduce((a,b)=>a+b,0)
  const spin=4.7*jolt(t)+lift*10/3+snap(t)*40
  const seat=rim(353,navy,21)+rim(355,gold,13)+rim(344,brass,2)+rim(330,gold,16)
  return rotate(spin,score)+rotate(30,band)+seat+rim(323,navy,5)+rim(319,glint,2)
}

function handle(){
  const spine='M-39 -31Q-23 -78 0 -88Q24 -73 39 -31L31 34L0 88L-31 34Z'
  return path(spine,brass,navy,6)+path('M-29 -26Q-12 -65 0 -67L29 -26L22 21L0 70L-22 21Z',shell,line,3)
    +stroke('M-33 -28Q-13 -71 -1 -81',glint,3.135)
    +path('M-17 25L0 57L18 25Z',gold,navy,2)
    +pin(0,-53,6,false,30)
}

function jewelCase(t:number,i:number,u:number){
  const lit=t<900?775:strikes[i]!
  const wake=u*pulse(t,lit+3,6,17)
  const setting=round(0,0,38,navy,navy,4)+round(0,0,35,gold,line,2.62)+rim(29,glint,1.967)
  const dark=round(0,0,27,'@midnight',navy,3)+round(0,0,20,teal)
    +stroke(arc(19,-73,-14),'#8ddade',2.7)+star(1,0,10,ice,.68)
  const light=round(0,0,146,'@flare')+round(0,0,29,'@lightEye',navy,3)
    +round(0,0,64,'@blaze')+star(0,0,31,white)+oval(0,0,140,2,glint,.6)
  const after=round(0,0,236,'@cold')+star(0,0,106,white)+oval(0,0,230,23,'@blaze')
  return setting+dark+group('answer',light,'',u)+rotate(i*17,group('chime',after,'',wake))
}

function catches(t:number){
  return linkage(t).map((u,i)=>{
    const y=-375-40*u+11*jolt(t)
    const pin=shove(0,y,handle()+jewelCase(t,i,u))
    const rail=path('M-46 -445L-39 -364L0 -299L39 -364L46 -445L0 -479Z',shell,navy,5)
      +stroke('M-42 -445L-34 -370M42 -445L34 -370',gold,6)+jewel(0,-458,8)
    return rotate(-60+i*60,rail+pin)
  }).join('')
}

export function border(t:number){
  const rings=ratchet(t)+catches(t)
  const tick=repeat(120,i=>rotate(i*3,stroke('M0 -311V'+(i%5?-305:-292),line,i%5?1.486:2.94,.653)))
  return group('escapement',tick+rim(310,navy,1.829,.56)+rim(318,brass,7)+rings)
}

function latitude(){
  const arcs=repeat(6,i=>rotate(60*i,
    stroke(arc(286,4,56),line,1.48,.667)+star(0,-286,10,line,.742)+star(0,-286,5,glint)
    +path('M-4 -278L0 -260L4 -278Z',line,undefined,0,.431)))
  const engraving=repeat(12,i=>rotate(i*30,stroke('M0 -274Q-128 -224 -235 -134',line,1.37,.128)))
  return arcs+engraving
}

export function porcelain(t:number){
  const exposed=ease(t,737,762)-ease(t,796,826)+ease(t,948,1023)
  const glow=round(0,0,315,'#fffde0',undefined,0,exposed*.556)
  return housing()+path(opal,'@opal11',navy,5)+glow+latitude()
}

function tint(svg:string,fill:string){
  return svg.replaceAll('#1c1632',fill)
}

function etch(){
  const {paint}=projectBird(engraving)
  const pose=paint(true)
  const expanded=(size:number)=>pose.replace(/stroke-width="([\d.]+)"/g,(_,w)=>'stroke-width="'+(+w+size)+'"')
  const foot=shove(0,3,tint(expanded(5.9),'#9d4331'))
  const edge=tint(expanded(5.4),'#b76232')+tint(expanded(3.73),'#ffcc58')
  return foot+edge+tint(expanded(2.1),'#973832')+tint(pose,'#ffeba9')
}

const plaque=etch()
export function intaglio(t:number){
  const active=t>=739&&t<829||t>=1033
  const echo=active?shade(t):''
  return group('engraving',plaque)+echo+iris(t)
}

function shade(t:number){
  const {paint}=projectBird(projection(t).shade)
  const shape=paint(true)
  const rim=shove(-3,3,tint(shape,'#d2652e'),0,1,.624)
  const dark=group('cast',tint(shape,'#111431'),'',.967)
  const clip='<defs><clipPath id="opal-stop"><path d="'+opal+'"/></clipPath></defs>'
  return clip+'<g clip-path="url(#opal-stop)">'+rim+dark+'</g>'
}

function iris(t:number){
  const [x,y]=projectBird(engraving).marks[0]!
  const u=ease(t,1236,1253),spin=86*u+snap(t)*101
  const plate=round(0,0,22,navy,line,2.64)+wheel(20,18,6,spin,gilt,navy,.71)
    +round(0,0,13,brass,navy,1.77)+jewel(0,0,11,1)
  const fire=round(0,0,108,'@flare')+round(0,0,14,'@lightEye')+star(0,0,25,snow)
    +oval(0,0,104,1.44,white,.91)+round(1,-1,53,'@blaze')
  const gleam=rotate(spin,star(0,0,73,snow,pulse(t,1251,10,13)))
  return shove(x,y,plate+group('key',fire,'',u)+gleam,0,.834+.37*u)
}
