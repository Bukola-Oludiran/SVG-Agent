/** Lower costume built on the same volumes as the fitted Life jacket.
 * Positions and sections are in the set, before the camera. */
import {type V,sub,add,mul,norm,cross,dist,perpendicular,dot,mix,tau,range,clamp,lerp,sample,Y} from '../space'
import {signPow} from '../forms'
import {type Stage,move} from '../life/model'
import {captain} from '../life/company'
import type {LifeSide} from '../life/cues'
import {Dye as D} from '../life/head-paint'
import {suit} from '../life/torso'
import {Pigment,pipe,type Surface,type Line} from '../handoff/geometry'
import {sole,type Foot,type Legs} from './step'
import {ease} from './spring'
export type Costume={surfaces:{part:Surface,dye:D[]}[],lines:Line[]}
function cutter(c:Costume){
  function cut(name:string,rows:V[][],dye:D|D[],open=false,cycle=false){
    const part:Surface={name,owner:'ama',rows,material:Pigment.Cloth,open,cycle}
    c.surfaces.push({part,dye:Array.isArray(dye)?dye:[dye]})
    return part
  }
  const mark=(points:V[],width:number,colour:string)=>c.lines.push({points,width,colour})
  const tube=(name:string,points:V[],width:number,dye:D,axis=Y,close=false)=>
    cut(name,pipe(points,width,axis,9,close),dye,false,close)
  return {cut,mark,tube}
}
type Row=[number,number,number,D,number?]
function trousers(v:Stage,side:LifeSide,boot:Foot,c:Costume){
  const {cut,mark}=cutter(c)
  const {a,b,c:end,thick,sign}=v.limb(side,'Leg')
  const upper=norm(sub(b,a)),lower=norm(sub(end,b))
  const bend=clamp((1-dot(upper,lower))*.77)
  const knee=thick+.052
  const thigh=v.measure.thigh+.053,shaft=v.measure.lowerThigh+.047
  // Leg axis points down. The turned boot and the hip supply the twist.
  const outside=norm(mix(v.hip.x,boot.frame.x,.59))
  const stations=[
   // Fraction of upper bone, direction blend, width, front depth, fullness
   [-.27,0,.051,.067,0],[-.23,0,.239,.302,0],[-.133,0,.417,.449,0],
   [.002,0,thigh*.976,thigh*1.062,.007],[.156,0,thigh,thigh*1.025,.009],
   [.337,0,thigh*.958,thigh*.947,.021],[.583,0,shaft,shaft*.991,.019],
   [.74,0,shaft*.936,knee*1.11,.016],[.837,.041,knee*1.044,knee*1.07,.032],
   [.944,.229,knee*1.016,knee*1.019,.008],[1,.50,knee,knee,.003],
   [1.058,.772,knee*.944,knee*.975,.012],[1.119,.955,knee*.939,knee*.967,.035],
   [1.216,1,.332,.343,.014],[1.334,1,.341,.354,.027],[1.463,1,.32,.33,.017],
   [1.574,1,.28,.292,.019],[1.623,1,.267,.276,.037],[1.702,1,.237,.225,.008],
   [1.812,1,.196,.184,.004]
  ] as [number,number,number,number,number][]
  // The flight trousers have less ease at the high hip. The first
  // four ease rings must fit inside the shaped yoke of the trousers.
  if(!v.ama){
    for(const [i,amount] of [1,.72,.702,.854,.96].entries()){
      const q=stations[i]!
      q[2]*=amount;q[3]*=amount
    }
  }
  if(v.job.actor==='sena'){
    // Riding breeches fit under the tall boot. Keep a little space at
    // the kneecap, then taper to the ankle instead of a gathered cuff.
    for(let i=12;i<stations.length;i++){
      const r=stations[i]!
      const w=([.25,.253,.26,.247,.223,.198,.174,.159] as const)[i-12]!
      r[2]=w;r[3]=w*1.045;r[4]*=.22
    }
  }
  const at=(i:number,angle:number,h=.0)=>{
    const [t,u,w,d,loose]=stations[i]!
    const axis=norm(mix(upper,lower,u))
    const x=perpendicular(axis,outside),z=cross(axis,x)
    const middle=t<1?mix(a,b,t):mix(b,end,t-1)
    const sn=Math.sin(angle),cs=Math.cos(angle)
    const offset=t>1?.052*Math.sin((t-1)*4.2):.024
    const gravity=1-.066*bend*Math.max(0,-cs)
    const ripple=loose*(.7*Math.sin(angle*4+t*7.1)+.3*Math.sin(angle*7-11*t))
    const rise=Math.max(0,-cs)**2*bend*.184*Math.sin(Math.PI*clamp((t-.75)/.5))
    const p=add(add(middle,x,sn*(w+h+ripple)),z,cs*(d*gravity+h+ripple-rise)-offset)
    // Compression on the seated side flattens the cloth above the cushion.
    const floor=v.pelvis[1]-.467
    if(t<.79&&p[1]<floor&&upper[1]>-.31)p[1]=lerp(p[1],floor,clamp((upper[1]+.31)*4))
    return p
  }
  cut(side+'-trouser',stations.map((_,i)=>range(56,k=>at(i,k*tau/56))),D.Pants)
  const edge=sign*Math.PI/2
  // Offset the crease on the retreating side of the knee.
  for(const [lo,hi] of [[3,8],[12,18]] as const){
    mark(range(hi-lo+1,i=>at(i+lo,edge,.0012)),.704,'#18253c')
    mark(range(hi-lo+1,i=>at(i+lo,edge-.066*sign,.002)),.36,'#6ea1a1')
  }
  for(const i of [8,12,17]){
    const arc=(t:number)=>edge+sign*(t*1.74-.317)
    mark(sample(30,t=>mix(at(i,arc(t),.003),at(i===8?i+1:i-1,arc(t),.004),.59*Math.sin(t*Math.PI))),.88,'#19243b')
  }
}
function boot(v:Stage,side:LifeSide,f:Foot,c:Costume){
  const {cut,mark,tube}=cutter(c)
  const {sign,b:knee}=v.limb(side,'Leg')
  const {at,frame,ankle}=f
  const dir=norm(sub(knee,ankle))
  const N=56
  const oval=(u:number,y:number,w:number,rear:number,front:number,toeRise=0)=>{
    const cs=signPow(Math.cos(u),.63),sn=signPow(Math.sin(u),.72)
    const z=lerp(rear,front,.5+.5*cs)
    const x=sn*w*(.948+.065*cs+.045*Math.sin((cs+.1)*Math.PI))
    return at(x,y+toeRise*Math.max(0,cs)**3,z)
  }
  const strip=(name:string,stages:[number,number,number,number,D,number?][])=>{
    cut(side+'-'+name,stages.map(([y,w,b,a,,s])=>range(N,i=>oval(tau*i/N,y,w,b,a,s))),stages.map(q=>q[4]))
  }
  const h=sole.heel,l=sole.toe
  strip('heel',[[0,.208,h,.081,D.Heel],[.023,.22,h,.087,D.Heel],[.109,.211,h,.091,D.Heel]])
  strip('outsole',[[0,.215,.152,l,D.Heel],[.039,.222,.146,l+.006,D.Heel],[.116,.216,.123,l+.021,D.Heel]])
  strip('welt',[[.082,.213,h+.001,l+.018,D.Heel],[.105,.229,h-.007,l+.031,D.Edging],
    [.132,.233,h-.009,l+.035,D.Lace],[.148,.224,h-.003,l+.031,D.LeatherBoot]])
  strip('vamp',[[.136,.216,h+.007,l+.026,D.LeatherBoot],[.193,.211,h+.014,l+.022,D.LeatherBoot,.014],
    [.27,.203,-.215,.721,D.LeatherBoot,.025],[.317,.198,-.201,.659,D.LeatherBoot,.019],
    [.346,.195,-.192,.477,D.LeatherBoot,.022],[.381,.183,-.184,.365,D.LeatherBoot],
    [.472,.18,-.177,.26,D.LeatherBoot],[.531,.163,-.145,.186,D.LeatherBoot]])
  // The boot shaft has its own room and a turned-down cuff. Only the
  // welt and vamp rock rigidly with the sole.
  const wrap=(t:number,w:number,d:number,a:number,slouch=0)=>{
    const e=ease(t,.14,.57),y=norm(mix(frame.y,dir,e))
    const x=perpendicular(y,frame.x),z=cross(x,y)
    const q=mix(at(0,t,0),add(ankle,dir,t-sole.ankle),e)
    return add(add(add(q,x,w*Math.sin(a)),z,d*Math.cos(a)),y,slouch*(Math.cos(2*a+.51)+.6*Math.sin(a)))
  }
  const stages:Row[]=[
    [.271,.19,.183,D.LeatherBoot],[.385,.214,.208,D.LeatherBoot],[.467,.217,.224,D.LeatherBoot],
    [.526,.208,.23,D.Heel],[.559,.229,.24,D.LeatherBoot],[.644,.246,.252,D.Lace],[.662,.248,.251,D.Heel],
    [.696,.235,.242,D.LeatherBoot,.009],[.746,.268,.261,D.LeatherBoot,.025],
    [.803,.254,.256,D.LeatherBoot,.017],[.945,.29,.305,D.Heel,.019],[.922,.316,.325,D.LeatherBoot,.024],
    [1.038,.337,.34,D.Lace,.022],[1.058,.335,.34,D.Edging,.023],[1.101,.326,.335,D.Heel,.021],
    [1.09,.214,.231,D.Heel,.021]]
  if(v.job.actor==='sena'){
    const rise=captain.uniform.boot
    stages.splice(7,stages.length-7,
      [.695,.23,.234,D.LeatherBoot,.012],[.746,.246,.251,D.LeatherBoot,.013],
      [.826,.236,.245,D.LeatherBoot,.008],[1.062,.252,.271,D.LeatherBoot,.008],
      [rise-.297,.304,.32,D.LeatherBoot,.009],[rise-.14,.321,.341,D.Heel,.011],
      [rise-.178,.348,.363,D.Metal,.013],[rise-.152,.353,.371,D.LeatherBoot,.013],
      [rise-.064,.35,.375,D.Edging,.013],[rise-.042,.353,.372,D.Metal,.014],
      [rise-.018,.351,.37,D.Crest,.014],[rise,.341,.369,D.Heel,.014],
      [rise-.017,.218,.22,D.Heel,.014])
    for(const a of [.83,-.83]){
      const trace=sample(18,t=>wrap(.709+t*(rise-.897),.239+.088*t,.258+.09*t,a+.12*t))
      mark(trace,.871,'#a97450')
    }
  }
  cut(side+'-boot',stages.map(([t,w,d,,s])=>range(N,i=>wrap(t,w,d,tau*i/N,s))),stages.map(r=>r[3]))
  // A short tongue, four crossed laces and a raised brass clasp.
  for(let i=0;i<4;i++){
    const a=.499-.055*i
    const h=.376+.031*i
    tube(side+'-lace',sample(10,t=>at(lerp(-.106,.119,t),h-.018+.018*Math.sin(Math.PI*t),a-.096*t)),.009,D.Lace)
    tube(side+'-cross',sample(10,t=>at(lerp(-.119,.096,t),h+.003+.018*Math.sin(Math.PI*t),a-.096*(1-t))),.0085,D.Recess)
  }
  const angle=sign*1.256
  const fasten=(k:number,u:number)=>wrap(.607+Math.cos(u)*.062*k,.251,.263,angle+.26*Math.sin(u)*k)
  cut(side+'-buckle',[1,.83,.71,.46,.24].map(k=>range(32,i=>fasten(k,i*tau/32))),[D.Heel,D.Metal,D.Crest,D.Recess,D.Metal])
  mark(sample(29,t=>oval(lerp(-1.08,1.08,t),.336,.196,-.199,.59,.019)),.489,'#421e38')
}
/** A single lined apron wraps the wider hips. The front rides up and
 * out over the thighs when seated. The back hem follows a delayed turn. */
function apron(v:Stage,c:Costume,flutter:number,moving:boolean){
  const {cut,mark}=cutter(c)
  const s=suit(v)
  const thighs=(['left','right'] as const).map(side=>v.limb(side,'Leg'))
  const sitting=ease(.5*(thighs[0]!.b[1]+thighs[1]!.b[1])-v.pelvis[1],-1.42,-.16)
  const flat=perpendicular(Y,v.hip.x),frontAxis=cross(flat,Y)
  const lower={x:flat,y:Y,z:frontAxis}
  const hold=thighs.map(({a,b})=>({a,d:sub(b,a)}))
  const w=v.measure.hips.width+.022
  const seat=[[-.452,.33,.28],[-.39,.82,.457],[-.234,.94,.56],[0,w,.598],[.24,w,.594],[.41,.818,.488]]
  cut('seat',seat.map(([y,r,d])=>range(56,i=>move(v.pelvis,lower,r!*Math.sin(tau*i/56),y!,d!*Math.cos(tau*i/56)))),D.Pants)
  function clear(p:V,t:number){
    for(const {a,d} of hold){
      const u=clamp(dot(sub(p,a),d)/dot(d,d),0,.93)
      const q=add(a,d,u)
      const distNow=dist(p,q)
      // Leave ease at the free hem as the cloth bends over the actual
      // trouser volume. Keep the welt, pocket and sewn waist stationary.
      const need=.556-.159*ease(u,.16,.87)+(moving?.03*ease(t,.56,.96):0)
      const delta=need-distNow
      if(delta>-.083){
        // Round off the transition into a loose fold on the far side.
        const shift=delta>.083?delta:(delta+.083)**2/.332
        p=add(p,sub(p,q),shift/Math.max(.1,distNow))
      }
    }
    return p
  }
  const pose=(t:number,a:number,raise=0)=>{
    const sn=Math.sin(a),cs=Math.cos(a)
    const front=ease(cs,.014,.706)
    const width=s.width+.041+.022*t-.121*sitting*t*(1-front)
    const away=.057*flutter*t*t
    const fold=.009*Math.cos(10*a+.65*t)*t*(1.15-front*.81)
    const top=move(s.waist.center,s.waist.b,(s.waist.w+.013)*sn,.076,(s.waist.d+.016)*cs)
    const skirt=-.582-.103*(1-front)+.11*sn**2+.067*flutter*sn
    const lifted=-.446+.782*front+.142*sn**2*front+.043*(1-cs)
    // The average height of the two legs describes a seated pose. During
    // a stride each thigh lifts its own half of the loose front panel.
    const side=ease(sn,-.28,.28)
    const rise=moving?lerp(ease(hold[1]!.d[1],-1.50,-.50),ease(hold[0]!.d[1],-1.50,-.50),side):0
    const kneeLift=.394*rise*ease(cs,-.22,.43)*(1-sitting)
    const hem=move(v.pelvis,lower,width*sn+away,lerp(skirt,lifted,sitting)+kneeLift,
      cs*(s.hipRow.d+.018+front*sitting*.25+fold)+.095+.143*front*sitting+.09*sitting*(1-front)+.067*flutter*(1-front))
    const belt=move(v.pelvis,lower,(s.width+.009)*sn,
      .189+.311*sitting*front,(s.hipRow.d+.032+fold)*cs+.105+.098*sitting*front)
    const m=mix(mix(top,belt,.91),mix(belt,hem,.027),.59)
    const p=clear(t<.49?mix(top,m,t/.49):mix(m,hem,(t-.49)/.51),t)
    const radial=norm(add(add([0,0,0],flat,sn),frontAxis,cs))
    const out=norm(mix(radial,Y,sitting*front*.83*ease(t,0,.45)))
    return add(p,out,.009+.051*Math.sin(t*Math.PI)+raise)
  }
  const stages=[0,.036,.084,.16,.232,.39,.49,.624,.796,.917,.937,.981,1]
  const rows=(a:number,b:number,n:number,d:number)=>stages.map(t=>range(n+1,i=>pose(t,lerp(a,b,i/n),d)))
  cut('coat-skirt',rows(0,tau,88,.002),[D.Edging,D.Lace,D.Velour,D.Edging,D.Coat,D.Coat,D.Coat,D.Coat,D.Coat,D.Lace,D.Velour,D.Edging,D.Edging],true)
  const front=(t:number,u:number,d=.032)=>pose(t,u*(.677+.043*t),d)
  cut('apron',stages.map(t=>range(37,i=>front(t,i/18-1))),
    [D.Lace,D.Crest,D.Metal,D.Lace,D.Lace,D.Lace,D.Lace,D.Lace,D.Metal,D.Recess,D.Lace,D.Recess,D.Recess],true)
  for(const side of [-1,1]){
    mark(stages.map(t=>front(t,.94*side,.039)),.473,'#fff0ac')
    mark(stages.map(t=>pose(t,side*1.904,.011)),.66,'#16354b')
  }
  const pocket=(u:number,t:number)=>front(.205+.532*t,u*(.649-.055*t),.064)
  cut('pocket',range(11,i=>range(23,j=>pocket(j/11-1,i/10))),D.Cotton,true)
  mark(range(25,i=>pocket(i/12-1,.133)),.46,'#ba734a')
  const emblem=(r:number,a:number)=>front(.485+.134*r*Math.cos(a),.266*r*Math.sin(a),.084)
  // The appliqué follows the curved pocket. Do not span its outer
  // contour with a flat back cap through the cotton.
  cut('mark',[1,.89,.82,.66,.54,.29,.11,0].map(r=>range(45,i=>emblem(r,i*tau/44))),
    [D.Heel,D.Crest,D.Metal,D.Edging,D.Enamel,D.Crest,D.Cotton],true)
}
/** The flier wears a short jacket over a broad belt. Use the waist
 * and hip sections of her own suit, including their different axes. */
function flightBelt(v:Stage,c:Costume,active:boolean){
  const {cut,mark}=cutter(c),s=suit(v)
  const at=(r:typeof s.waist,theta:number,h:number,excess:number)=>
    move(r.center,r.b,(r.w+excess)*Math.sin(theta),h,(r.d+excess)*Math.cos(theta))
  const belt=(u:number,a:number,b=0)=>at(s.waist,a,.084-.226*u-.043*Math.cos(a),.022+b)
  const rows=[0,.054,.147,.247,.795,.863,.947,1]
  const ring=(sample:(theta:number)=>V)=>range(72,i=>sample(i*tau/72))
  if(active){
    // A running yoke ends between the thighs. Follow the actual socket
    // of each leg instead of bridging the two moving knees with a hem.
    const point=(a:number,h:number,w:number,d:number,z:number)=>{
      const side=Math.sin(a),front=Math.cos(a)
      return move(v.pelvis,v.hip,side*w,h,d*front+z)
    }
    const wide=s.hipRow.w
    cut('flight-seat',[ring(a=>at(s.waist,a,.022,.006)),ring(a=>at(s.middle,a,.081,.029)),
      ring(a=>point(a,.258,wide*.981,.538,.055)),ring(a=>point(a,.092,wide*1.032,.549,.032)),
      ring(a=>point(a,-.098,wide*1.03,.528,.018)),ring(a=>point(a,-.215,wide*.936,.461,.003)),
      ring(a=>point(a,-.328,wide*.76,.336,-.023)),ring(a=>point(a,-.387,wide*.473,.23,-.05)),
      ring(a=>point(a,-.426,wide*.204,.105,-.06))],D.Pants)
  }else cut('flight-seat',[ring(a=>at(s.waist,a,.012,.001)),ring(a=>at(s.middle,a,.014,.038)),
    ring(a=>at(s.hipRow,a,.093,.047)),ring(a=>at(s.hipRow,a,-.03,.053)),
    ring(a=>at(s.hem,a,-.028,.061)),ring(a=>at(s.lower,a,-.024,.023))],D.Pants)
  cut('flight-belt',rows.map((u,j)=>ring(a=>belt(u,a,j===0||j===7?-.014:.012))),
    [D.Recess,D.Crest,D.Shadow,D.Trim,D.Shadow,D.Crest,D.Recess])
  for(const side of [-1,1]){
    const strip=(y:number,w:number)=>belt(y,side*(1.139+y*.063)+w,.035)
    cut('loop',rows.map(y=>sample(11,t=>strip(y,(t-.5)*.173))),[D.Recess,D.Metal,D.Leather,D.Leather,D.Metal,D.Crest,D.Recess],true)
    mark(rows.map(y=>strip(y,0)),.571,'#e48b57')
  }
  const pin=(u:number,a:number)=>belt(.47+.546*Math.cos(a)*u,.209*Math.sin(a)*u,.047+.027*(1-u))
  cut('flight-buckle',[1,.91,.73,.65,.48,.23,.012].map(r=>ring(a=>pin(r,a))),
    [D.Recess,D.Metal,D.Shadow,D.Crest,D.Glass,D.Enamel])
  mark(sample(17,x=>pin(.811,x*1.462-2.144)),.809,'#ffe7a2')
}
export type Stream={time:number,phase:number,air:number,drop?:number}
/** Gold piping follows a strip of cloth with delayed vertical and lateral
 * waves. Both tails are attached to the waist, inside the depth pass. */
function ties(v:Stage,c:Costume,{time,phase,air,drop}:Stream){
  const {cut,mark}=cutter(c),{ama}=v
  const {waist}=suit(v)
  const dye=ama?D.Inlay:D.Coat
  const trim=ama?D.Lace:D.Crest
  // Sew the knot to the back of the outer layer. The seat, coat and
  // belt change depth with the pelvis. A pointed fold away from the
  // stitch must not jerk the knot. The two roots lie inside the knot.
  let back=-waist.d-.018
  for(const {part} of c.surfaces)if(['coat-skirt','flight-seat','flight-belt'].includes(part.name)){
    for(const row of part.rows)for(const q of row){
      const local=sub(q,waist.center),x=dot(local,waist.b.x),h=dot(local,waist.b.y)+.093
      back=Math.min(back,dot(local,waist.b.z)+2*(x*x+h*h))
    }
  }
  const at=(x:number,h:number,z:number)=>move(waist.center,waist.b,x,h,z+back)
  const anchor=at(0,-.093,-.155)
  const knot=(x:number,w:number,d:number)=>range(32,i=>at(x,-.093+w*Math.sin(tau*i/32),-.055+d*Math.cos(tau*i/32)))
  cut('knot',[knot(-.146,.099,.122),knot(-.099,.15,.147),knot(.013,.146,.15),knot(.116,.134,.125),knot(.168,.094,.095)],
    [trim,dye,dye,trim])
  for(const s of [-1,1]){
    const span=(ama?1.71:2.51)*(s>0?1:.722)
    const tip=(t:number,w:number,offset=0)=>{
      const u=t-.045*t**5*(1-Math.abs(w))
      const flap=phase*Math.PI-u*6.3+.72*s
      const wave=time*.236-u*9.16-.48*s
      const twist=.916*Math.sin(flap*.627+u+.55*s)+.348*s
      const width=lerp(.046,(ama?.135:.184)*(.691+.491*u)*(1-.15*Math.sin(t*4.3)),ease(u,0,.22))
      // The air can fold an edge, but the tails leave opposite sides
      // of the knot. Preserve the side of the central seam in rib space.
      const gust=s*u*(.21*Math.sin(wave*.61)+.193*Math.cos(flap*.73))
      const center=.064+u*.458+.052*ease(u,0,.21)+gust
      const limit=.012+width*Math.abs(Math.sin(twist))
      const delta=center-limit
      const x=s*(limit+(delta>=.045?delta:delta<=-.045?0:(delta+.045)**2/.18))
      const y=u*((ama?-.47:.07)+.319*s+.47*air+.197*Math.cos(flap)+.173*Math.sin(wave))
      const z=-span*u+.04*Math.sin(wave)*u
      const h=y+width*w*Math.cos(twist),d=z+.042*w*w*ease(u,0,.22)
      // A slack ribbon falls under its own weight. Rotate around the
      // knot so it retains its length as it trails a departing actor.
      const a=-(drop??0)*Math.PI/180
      return move(anchor,waist.b,x-width*w*Math.sin(twist)+offset,h*Math.cos(a)-d*Math.sin(a),h*Math.sin(a)+d*Math.cos(a))
    }
    const rows=[-1,-.925,-.827,-.779,-.164,.36,.78,.83,.93,1]
    cut(s>0?'ribbon-1':'ribbon-2',rows.map(w=>sample(38,t=>tip(t,w))),
      [D.Trim,trim,D.Trim,dye,dye,dye,D.Trim,trim,D.Trim],true)
    for(const k of [.898,.948]){
      mark(sample(18,j=>tip(k-.017*(1-Math.abs(2*j-1)),j*2-1)),.969,ama?'#ffdf99':'#ffc45d')
    }
  }
}
/** Fitted sash and divided swallowtail coat. One open loft from
 * waist to hem. At a stride each thigh lifts its own half of the skirt.
 * The fold terminates at the rear split instead of connecting the tips. */
function stationCoat(v:Stage,c:Costume,flutter:number,stream?:Stream){
  const {cut,mark}=cutter(c),q=suit(v),size=captain.uniform
  const legs=(['left','right'] as const).map(side=>{
    const {a,b}=v.limb(side,'Leg'),d=sub(b,a)
    return {a,d,z:dot(d,v.hip.z),y:dot(d,v.hip.y)}
  })
  const beat=stream?.phase??0,wind=stream?.air??0
  const {waist}=q,thigh=v.measure.thigh+.056
  const w=Math.max(q.hipRow.w+.062,Math.abs(dot(sub(legs[0]!.a,v.pelvis),v.hip.x))+thigh+.04)
  const d=q.hipRow.d+.038
  const base=(angle:number,u:number,margin=0)=>{
    const sn=Math.sin(angle),cs=Math.cos(angle),k=.059*ease(u,.2,1)
    return move(waist.center,waist.b,(waist.w+.057+k+margin)*sn,
      .091-size.waist*u-.036*cs,(waist.d+.084+.48*k+margin)*cs-.019)
  }
  const drape=(a:number,t:number,margin=0)=>{
    const sn=Math.sin(a),cs=Math.cos(a)
    const l=ease(sn,-.25,.25),back=ease(-cs,.22,.92)
    const rear=back*(.33+.67*ease(Math.abs(sn),.035,.43))
    const long=lerp(size.skirt,size.tails,rear)
    const high=lerp(legs[1]!.y,legs[0]!.y,l)
    const step=lerp(legs[1]!.z,legs[0]!.z,l)
    const lift=ease(high,-1.86,-.22)*ease(cs,-.4,.31)
    const angle=a+back*(.14*flutter+.065*Math.sin(beat*2.7-t*3.2))*t*t
    const fold=.041*Math.cos(a*7-.8*flutter)+.017*Math.cos(a*11+.5*flutter)
    const lag=back*t*t*(.13+.29*wind+.065*Math.sin(beat*3.07-t*2.61))
    const rise=.067*Math.cos(5*a)+.094*sn*flutter+.069*Math.cos(beat*2.46+a)*back
    const rim=move(v.pelvis,v.hip,(w+.175+fold+.105*back)*Math.sin(angle),
      .661-long+rise+.73*lift+.041*wind,(d+.051+fold)*Math.cos(angle)+.051-lag+
        step*(.23+.11*back)+.381*lift)
    const lower=move(v.pelvis,v.hip,(w+.031+fold*.24)*sn,.238,(d+.027)*cs+.072)
    const belt=base(a,1),u=t*long
    let p=u<.424?mix(belt,lower,u/.424):mix(lower,rim,clamp((u-.424)/(long-.424)))
    const radial=norm(add(mul(v.hip.x,sn),v.hip.z,cs))
    p=add(p,radial,margin+.03*Math.sin(t*Math.PI))
    // Use the same thigh stations as the lower garment. Yield outwards
    // rather than folding under a lifted knee.
    for(const leg of legs){
      const f=clamp(dot(sub(p,leg.a),leg.d)/dot(leg.d,leg.d))
      const near=add(leg.a,leg.d,f)
      const radius=lerp(thigh*1.062,v.measure.lowerThigh+.061,ease(f,.235,.66))+.023
      const h=dist(near,p),correction=radius-h
      if(correction>-.074){
        const shift=correction>.074?correction:(correction+.074)**2/.296
        p=add(p,norm(add(sub(p,near),radial,.055)),shift)
      }
    }
    return p
  }
  const angles=range(101,i=>-Math.PI+tau*i/100)
  const cloth=[0,.064,.153,.253,.813,.876,.941,1].map(u=>angles.map(a=>base(a,u)))
  const fall=[.052,.112,.168,.232,.293,.362,.439,.508,.612,.709,.792,.87,.929,.953,.976,.993,1]
  cloth.push(...fall.map(t=>angles.map(a=>drape(a,t))))
  const dyes=[D.Crest,D.Metal,D.Trim,D.Shadow,D.Trim,D.Metal,D.Crest,...fall.map(t=>t<.933?D.Coat:t<.955?D.Trim:t<.985?D.Metal:t<.996?D.Inlay:D.Trim)]
  cut('coat-skirt',cloth,dyes,true)
  const buckle=(u:number,a:number)=>{
    // A faceted clasp echoes the visor seal. Project onto the belt.
    const t=Math.cos(a),r=Math.sin(a),s=Math.abs(t)+Math.abs(r)
    return base(.24*u*r/s,.5+.643*u*t/s,.018+.038*(1-u))
  }
  cut('station-clasp',[1,.93,.76,.52,.35,.015].map(u=>range(25,i=>buckle(u,i*tau/24))),
    [D.Recess,D.Metal,D.Crest,D.Trim,D.Glass],true)
  for(const s of [-1,1]){
    for(const x of [.464,1.294,2.363]){
      const pleat=(u:number,k:number)=>drape(s*(x+u*.062+k),u,.006)
      mark(sample(24,u=>pleat(u*.865+.016,0)),.617,'#16203a')
      mark(sample(24,u=>pleat(u*.563+.047,.012)),.423,'#6b8ab0')
    }
    mark(sample(19,u=>drape(s*(Math.PI-.085),u,.009)),.841,'#edb864')
  }
}
export function costume(v:Stage,feet:Legs,flutter=0,stream?:Stream):Costume{
  const c:Costume={surfaces:[],lines:[]}
  for(const side of ['left','right'] as const){
    trousers(v,side,feet[side],c)
    boot(v,side,feet[side],c)
  }
  if(v.job.actor==='sena')stationCoat(v,c,flutter,stream)
  else{
    if(v.ama)apron(v,c,flutter,!!stream)
    else flightBelt(v,c,!!stream)
    if(stream)ties(v,c,stream)
  }
  for(const {part} of c.surfaces)part.owner=v.job.actor
  return c
}
