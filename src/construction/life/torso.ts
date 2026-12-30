/** Construct a jacket from the actual changing shoulder and pelvis
 * frames. Each seam follows a cross-section. A line on the front
 * surface ends at its tangent as the sitter turns away. */
import {dot as dp3,length,mix,sub,clamp,lerp} from '../space'
import {type Pen,type P,type V,ring,group,steps,strip,shift,between,place} from './ink'
import {blend,move,type Stage,type Basis} from './model'
import {neckArt,neckOpening} from './neck-art'
import {shell as hull,padded} from './drape'
const space=(v:Stage,p:V,b:Basis,w:number,d:number,a=0,y=0,z=0)=>{
  const center=move(p,b,a,y,z)
  return {...ring(v,center,b.x,b.z,w,d),w,d,b,center}
}
type Row=ReturnType<typeof space>
export function suit(v:Stage){
  const {ama:A,get,chest,hip,pelvis,shoulders}=v
  const shoulder=length(sub(get('leftShoulder'),get('rightShoulder')))/2
  // Use the rest envelope throughout the action. Ease belongs to
  // the garment. The apron hangs from the ribs and bridges the waist.
  const m=v.measure
  const build=clamp((m.ribs.depth-.428)*2.9,-.311,.62)
  const width=m.hips.width+(A?.109:.069)
  const deep=m.hips.depth+(A?.121:.077)
  const ribs=m.ribs.width+(A?.141:.113)
  const waistW=A?Math.max(m.waist.width+.152,lerp(ribs,width,.55)):m.waist.width+.049
  const waistD=A?Math.max(m.waist.depth+.16,deep*.895):m.waist.depth+.104
  const sh=mix(shoulders,get('neck'),.14)
  const seat=mix(v.limb('left','Leg').b,v.limb('right','Leg').b)
  const chestJoint=mix(get('chest'),shoulders,.28)
  const low=blend(hip,chest,.32),mid=blend(hip,chest,.66)
  const lap=clamp(dp3(sub(seat,pelvis),hip.z)/1.45)
  const lifts=clamp(dp3(sub(seat,pelvis),hip.y)/1.46)
  const lower=space(v,pelvis,hip,width*.92,deep*.918,0,(A?-.464:-.407)+.056*lifts,.05-.112*lap)
  const hem=space(v,pelvis,hip,width,deep,0,A?-.178+.148*lap:-.251+.253*lap,.078+.276*lap)
  const hipRow=space(v,pelvis,hip,width*(A?1:.983),deep*1.052,0,.018+.138*lap,.093+.113*lap)
  const midriff=mix(pelvis,get('waist'),.54)
  const middle=space(v,midriff,low,lerp(waistW,width,A?.611:.46),lerp(waistD,deep,.713),0,.062*lap,A?.162:.133)
  const waistY=space(v,get('waist'),low,waistW+.007,waistD+.022,0,.038,.181)
  const waist=space(v,mix(get('waist'),get('spine'),.23),low,waistW,waistD,0,.099,.171)
  const lowrib=space(v,mix(get('spine'),chestJoint,.178),mid,lerp(waistW,ribs,.562),lerp(waistD,m.ribs.depth+.101,.576),0,0,A?.25:.163)
  const bust=space(v,mix(get('spine'),chestJoint,.563),chest,ribs*1.045,m.ribs.depth+(A?.123:.131),0,-.018,A?.255:.21)
  const tensor=space(v,chestJoint,chest,ribs*1.044,m.ribs.depth+(A?.107:.117),0,.014,.158)
  const sleeve=space(v,sh,chest,shoulder+.082,.375+.091*build,0,.077,.05)
  const clavicle=space(v,sh,chest,shoulder*.796,.35,0,.19,.051)
  const throat=space(v,get('neck'),chest,A?.379:.328,A?.341:.311,0,-.154,.098)
  const coat=[hem,hipRow,middle,waistY,waist,lowrib,bust,tensor,sleeve,clavicle,throat]
  return {coat,lower,hem,hipRow,middle,waistY,waist,lowrib,bust,tensor,sleeve,clavicle,throat,lap,lifts,width}
}
export type Suit=ReturnType<typeof suit>
function outline(rows:Row[],l=0,r=1){
  const row0=rows[0]!,last=rows[rows.length-1]!
  const rest=rows.slice(1,-1)
  return [...row0.arc(l,r),...rest.map(x=>x.section(r)),...last.arc(r,l),...rest.reverse().map(x=>x.section(l))]
}
function wrap(u:number){return Math.atan2(Math.sin(u),Math.cos(u))}
function uAt(row:Row,radians:number){
  return .5+wrap(radians-row.visible)/Math.PI
}
function marking(rows:Row[],width:number|number[],at=0){
  const pts=rows.map((row,i)=>{
    const half=typeof width==='number'?width:width[i]!
    let center=uAt(row,at)
    if(center<-.4&&at>0)center+=2
    if(center>1.4&&at<0)center-=2
    const a=clamp(center-half/Math.PI),b=clamp(center+half/Math.PI)
    return {a,b,row}
  })
  if(!pts.some(l=>l.b>l.a+.036))return []
  const key=pts[0]!,last=pts[pts.length-1]!
  return [...key.row.arc(key.a,key.b,6),...pts.slice(1,-1).map(x=>x.row.section(x.b)),...last.row.arc(last.b,last.a,6),
    ...pts.slice(1,-1).reverse().map(x=>x.row.section(x.a))]
}
function seam(rows:Row[],angle:number,margin=0){
  return rows.flatMap(r=>{
    const u=uAt(r,angle)
    return u<margin||u>1-margin?[]:[r.section(u)]
  })
}
function stitch(g:Pen,first:Row,last:Row,pos:number,n=6){
  const {dot,c}=g
  const one=uAt(first,pos),two=uAt(last,pos)
  if(Math.min(one,two)<.07||Math.max(one,two)>.93)return ''
  return steps(n,t=>dot(between(first.section(one),last.section(two),t),.711,c.flat?c.trim:c.ink)).join('')
}
export function suitBack(g:Pen,q:Suit){
  const {area,c}=g
  const {v}=g
  const base=v.ama?c.dark2:c.dark
  // Use the full circles at both ends. Two visible half-arcs leave
  // a crescent of paper through the seat in a deep fold or rear view.
  const cap=v.measure.thigh*100+(v.ama?3.94:2.33)
  const seats=[...q.lower.full(),...q.hipRow.full()]
  for(const side of ['left','right'])seats.push(...padded(v.symbol(side+'Hip'),cap*.888))
  const edge=hull(seats)
  return group('gusset',area(edge,base,1.84,.551))
}
export function fastener(g:Pen,p:P,r=5,tilt=0,narrow=1){
  const {dot,brush,c}=g
  let out=dot([0,0],r,c.brass,1.38)
  if(c.detail)out+=dot([0,0],.53*r,c.leather,.82)+dot([0,0],.226*r,c.brass)
    +brush([[-r*.79,-.04*r],[-.62*r,-.5*r],[-.21*r,-.76*r]],.98,c.flat?c.cream:c.ink)
  return group('rivet',out,place(p,tilt,narrow,1))
}
export function emblem(g:Pen,point:P,r=15,angle=0,narrow=1){
  const {dot,area,brush,line,c}=g
  let out=dot([0,0],16,c.dark,1.69)+dot([0,0],12.45,'none',1.4,12.45,0,c.flat?c.brass:c.ink)
  if(c.detail){
    out+=area([[-10,-2],[-5,-2],[0,1],[5,-2],[10,-2],[5,3],[0,5],[-5,3]],c.brass,1.05,.43)
    out+=area([[-8,-6],[-3,-5],[0,-3],[3,-5],[8,-6],[0,-1]],c.brass,.75,.28)
    out+=line([[0,-8],[0,7]],.82,c.flat?c.cream:c.ink)
    out+=dot([0,5],2.9,c.brass,1.2)+dot([0,5],1.49,c.aqua)
    out+=brush([[-13,4],[-14,-2],[-10,-10],[-7,-11]],.924,c.flat?c.ivory:c.ink)
  }
  return group('six-wing',out,place(point,angle,narrow*r/16,r/16))
}
export function torso(g:Pen,q:Suit,trimOnly=false){
  const {v,c,area,brush,dot,line}=g,{flat}=c,{ama:A}=v
  const {coat,hem,hipRow,middle,waistY,waist,lowrib,bust,tensor,sleeve,clavicle,throat}=q
  const shell=A?c.dark:c.coat,sew=flat?(A?c.dark2:c.low):c.ink
  // In an end-on view adjacent garment sections overlap. A single
  // outline can then wind back through itself. Join the solid sections
  // first and ink the boundary once, leaving the waist free to bend.
  const short=Math.abs(v.depth(waist.b.y))>.68||Math.abs(v.depth(bust.b.y))>.78
  let art=''
  if(!trimOnly&&short){
    const strips=coat.slice(1).map((r,i)=>hull([...coat[i]!.full(),...r.full()]))
    for(const s of strips)art+=area(s,shell,2.17,.486)
    for(const s of strips)art+=area(s,shell,0,.486)
  }else if(!trimOnly)art=area(outline(coat),shell,2.17)
  if(!c.detail)return group('jacket',art)
  const low=A?c.dark2:c.low,tint=A?c.panel:c.trim
  // Short and long tension folds turn around the volume.
  if(!trimOnly&&flat){
    const s=coat.map(r=>r.section(.976))
    const inside=[throat.section(.86),clavicle.section(.785),sleeve.section(.694),tensor.section(.721),
      bust.section(.747),lowrib.section(.611),waist.section(.753),waistY.section(.721),hipRow.section(.655),hem.section(.691)]
    art+=area([...s,...inside],low,0,.562)
    art+=area([waist.section(.26),lowrib.section(.09),bust.section(.106),lowrib.section(.14)],low,0,.58)
    art+=brush([hipRow.section(.19),middle.section(.169),waist.section(.252),bust.section(.163)],2.51,tint)
  }
  if(!trimOnly)for(const n of [.15,.87]){
    art+=brush([hem.section(n),middle.section(n+.041),waistY.section(n)],1.09,sew)
    art+=brush([bust.section(n),tensor.section(n+.032),sleeve.section(n)],1.32,sew)
  }
  if(A){
    const skirt=[hem,hipRow,middle,waistY,waist,lowrib,bust,tensor,clavicle]
    const apron=marking(skirt,[1.05,1.071,.995,.966,.906,.796,.711,.623,.366])
    if(apron.length){
      art+=area(apron,c.coat,1.863,.778)
      const edge=seam([hem,hipRow,middle,waistY,waist,lowrib,bust,tensor],.554,.08)
      if(flat&&edge.length>3){
        art+=brush(edge,6.5,c.low)
        art+=brush(seam([waistY,waist,lowrib,bust,tensor],-.52,.15),2.54,c.trim)
      }
      const yoke=marking([tensor,clavicle],[.603,.367])
      if(yoke.length)art+=area(yoke,c.trim,1.03)
      for(const a of [-.45,.45])art+=stitch(g,tensor,lowrib,a)
      for(const a of [-.72,.72])art+=brush(seam([hem,hipRow,middle,waistY,waist],a,.05),1.296,sew)
      const pocket=marking([hipRow,middle,waistY],[.351,.437,.416])
      art+=area(pocket,c.trim,1.345)
      if(Math.abs(wrap(waistY.visible))<1.24){
        const uv=uAt(waistY,0)
        art+=brush(waistY.arc(clamp(uv-.112),clamp(uv+.112)),1.79,sew)
        const f=Math.cos(waistY.visible)
        const mid=between(hipRow.project(0),waistY.project(0))
        art+=emblem(g,mid,12.6,v.tilt(waist.b.y)-3,Math.max(.38,f))
      }
      for(const a of [-.35,.35])if(Math.abs(wrap(a-tensor.visible))<1.277)art+=fastener(g,tensor.project(a),4.59)
      if(Math.abs(wrap(throat.visible))<1.09)art+=fastener(g,clavicle.project(0),7.1)
    }
    if(Math.abs(throat.visible)>1.978){
      art+=brush([throat.project(Math.PI),clavicle.project(Math.PI),tensor.project(Math.PI),lowrib.project(Math.PI),hipRow.project(Math.PI)],1.28,sew)
      art+=area(marking([waistY,waist],1.13,Math.PI),c.coat,1.3)
    }
  }else{
    if(!trimOnly){
      const front=[hem,hipRow,middle,waistY,waist,lowrib,bust,tensor,clavicle,throat]
      art+=brush(seam(front,0,.024),1.89)
      art+=brush(seam(front,-.046,.13),1.067,sew)
      for(const [r,a] of [[bust,.19],[lowrib,.166],[waist,.164],[tensor,.171]] as const){
        if(Math.abs(wrap(r.visible-a))<1.341){
          const at=r.project(a)
          art+=dot(at,2.49,c.brass,1.044,2.994,v.tilt(r.b.y))
          if(flat)art+=dot(shift(at,-.6,-.84),.852,c.cream)
        }
      }
      art+=brush(seam(front,Math.PI,.081),1.52,sew)
      for(const s of [-1,1]){
        art+=brush(seam([hipRow,middle,waistY,waist,lowrib,bust,tensor,sleeve],s*1.052,.089),1.37,sew)
        art+=brush(seam([hipRow,middle,waistY,waist,lowrib,bust,tensor,sleeve],s*2.42,.089),1.37,sew)
      }
      art+=brush([lowrib.section(.76),waist.section(.591),waistY.section(.373)],1.52,sew)
      art+=brush([waist.section(.027),lowrib.section(.14),lowrib.section(.238)],1.321,sew)
    }
    const lowBelt=space(v,middle.center,middle.b,middle.w+.023,middle.d+.034,0,.024)
    const highBelt=space(v,waistY.center,waistY.b,waistY.w+.046,waistY.d+.026,0,-.077)
    art+=area(outline([lowBelt,highBelt]),c.leather,1.944)
    art+=brush(lowBelt.arc(.029,.98),1.217,flat?c.shine:c.ink)
    for(const a of [-1.62,-.96,.96,1.62,2.828]){
      const uv=uAt(lowBelt,a)
      if(uv>.041&&uv<.959)art+=area(marking([lowBelt,highBelt],.069,a),c.glove,1.089)
    }
    if(Math.abs(lowBelt.visible)<1.47){
      const b=between(lowBelt.project(0),highBelt.project(0))
      art+=emblem(g,b,12.974,v.tilt(waistY.b.y),clamp(Math.cos(waistY.visible),.412,1))
    }
  }
  art+=brush([hem.section(.002),hipRow.section(.005),middle.section(.003),waistY.section(.001)],2.126)
  art+=line(hem.arc(.004,.997),1.899)
  return group(trimOnly?'tailoring':'jacket',art)
}

export function collar(g:Pen,q:Suit,withSkin=true){
  const {v,area,brush,c}=g,{ama:A,get,chest,head}=v
  const {throat}=q
  const neck=move(get('neck'),chest,0,0,.091)
  const fitted=v.job.neck==='fitted'
  const B=fitted?chest:blend(chest,head,.32)
  const dims=fitted?neckOpening(v):null
  const turn=space(v,neck,B,A?.348:.297,A?.32:.264,0,A?-.105:.014,.009)
  const top=dims?space(v,get('neck'),B,dims.width,dims.depth,0,dims.height,dims.center):
    space(v,neck,B,A?.296:.264,A?.284:.238,0,A?.016:.049,.03)
  const edge=space(v,throat.center,chest,throat.w+.028,throat.d+.031,0,-(A?.102:.091))
  const shade=A?c.cream:c.red,low=A?c.trim:c.low
  let a=area(outline([edge,turn]),shade,1.71)
  if(fitted&&v.depth(B.y)>0)a+=area(top.full(),c.flat?low:c.paper,1.47)
  if(withSkin)a+=neckArt(g)
  a+=area(outline([edge,turn,top]),shade,1.936)
  if(c.detail){
    a+=brush(top.arc(),1.879)
    a+=brush(turn.arc(.055,.95),1.73,c.flat?low:c.ink)
    if(!A){
      a+=brush(edge.arc(.026,.978),2.886,c.flat?c.brass:c.ink)
      if(Math.abs(turn.visible)<1.405)a+=brush(seam([edge,turn,top],.248),1.94)
    }else{
      const u=uAt(edge,.214)
      if(u>.061&&u<.944){
        const f=edge.project(.214),J=strip(f,top.project(.11))
        a+=area([f,J.at(.381,-16),J.at(.718,-14),J.at(.542,-2),J.at(.824,16),J.at(.224,12)],c.cream,1.49)
        a+=fastener(g,J.at(.02),6.3)
      }
    }
  }
  return group('collar',a)
}
/** Two fabric tails are anchored to the nape. The length is a design
 * choice, never a change to a joint or to the reference measurement. */
export function tails(g:Pen){
  const {c,v,area,brush}=g
  if(v.job.scarf==='none')return ''
  const part=(k:number)=>{
    const {point:pos,edge}=v.silk[k]!
    const cloth=k?c.low:c.coat
    let p=area(edge,cloth,1.716,.784)
    if(c.detail)p+=brush([pos(.132,.045),pos(.343,.089),pos(.65,.082),pos(.89,.069)],1.92,c.flat?c.trim:c.ink)
      +brush([pos(.804,.126),pos(.792,-.018),pos(.818,-.132)],2.646,c.flat?c.brass:c.ink)
    return p
  }
  return group('ribbons',part(1)+part(0))
}
