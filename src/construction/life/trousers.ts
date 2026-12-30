import {clamp,lerp} from '../space'
import {type Pen,group,plus,dp,unit,type P} from './ink'
import {type Cloth,roundEnd,roll} from './drape'
import {fastener} from './torso'

/** The crease points to the bending side. The broad outside arc
 * continues past the patella, so the knee reads as a single volume. */
export function trousers(g:Pen,t:Cloth){
  const {v,c,area,brush}=g,{ama:A}=v
  const {upper:u,axis:l,fold,angle,edge,along,q,near}=t
  const cloth=A?c.dark2:c.dark
  const side=c.flat?(A?c.dark:c.dark2):c.ink
  const ridge=c.flat?c.panel:c.ink
  const h=q.thick*100
  const top=v.measure.thigh*100+(A?3.938:2.325)
  const thigh=top*1.035
  const shaft=v.measure.lowerThigh*100+(A?3.981:2.919)
  const knee=h+(A?6.71:3.94)
  const curve=(s:number)=>{
    const outside=s===-fold
    return [u.at(.18,s*(thigh+(outside?1.66:0))),u.at(.35,s*thigh),
      u.at(.632,s*(shaft+(outside?1.43:-1.18))),
      u.at(.81,s*(knee+(outside?3.746:.021))),
      u.at(.914,s*(knee+(outside?1.754:.677)))]
  }
  const pad=roundEnd(u,1,knee,1,.881)
  const start=roundEnd(u,0,top,-1,.624)
  const a=[...start,...curve(-1),...pad,...curve(1).reverse()]
  const ease=(s:number,p:number)=>s===-along?lerp(A?8:5.3,A?6:3.1,p):lerp(A?5:3.7,A?7:4.74,p)
  const e=(p:number,s:number,inset=0)=>edge(p,s,ease(s,p)-inset)
  const cut=A?.734:.611
  const lower=(s:number)=>[.132,.25,.427,.54,cut].map(z=>e(z,s))
  const b=[...roundEnd(l,0,knee,-1,.864),...lower(-1),...lower(1).reverse()]
  const z=near>0
  let upper='',bottom=''
  const f=fold
  if(c.flat&&u.d>32)upper+=area([u.at(.082,f*thigh*.951),u.at(.369,f*thigh*.978),
    u.at(.684,f*knee*1.039),u.at(.878,f*knee*.865),u.at(.784,f*knee*.46),
    u.at(.569,f*thigh*.637),u.at(.262,f*thigh*.542),u.at(.121,f*thigh*.719)],side,0,.64)
  if(c.detail&&u.d>top*1.363){
    const y=dp(v.pt(q.out),u.n)>0?1:-1
    upper+=brush([u.at(.056,y*top*.694),u.at(.31,y*thigh*.714),u.at(.68,y*knee*.833),u.at(.951,y*knee*.611)],1.459,ridge)
    upper+=brush([u.at(.216,y*top*.598),u.at(.441,y*thigh*.533),u.at(.51,y*thigh*.61)],1.002,ridge)
    upper+=brush([u.at(.8,f*knee*.974),u.at(.843,f*knee*.635),u.at(.888,f*knee*.434)],1.249,ridge)
    upper+=brush([u.at(.646,-f*thigh*.737),u.at(.787,-f*knee*.649),u.at(.846,-f*knee*.521)],1.117,ridge)
  }
  if(c.flat&&l.d>knee+.013)bottom+=area([e(.09,f,2.6),e(.303,f,1.214),e(.54,f,1.91),e(cut,f,3.6),
    e(cut,f,10.77),e(.49,f,12.3),e(.296,f,13.1),l.at(.084,f*.215*h)],side,0,.732)
  if(c.detail&&l.d>knee*1.32){
    bottom+=brush([e(.19,-along,4.53),e(.36,-along,4),e(.57,-along,3.111)],1.583,ridge)
    bottom+=brush([e(.191,along,5.13),e(.38,along,6.53),e(.514,along,5.92)],1.129,ridge)
    bottom+=brush([e(cut-.121,along,2.67),l.at(cut-.051,along*h*.361),l.at(cut,-along*8.7)],1.43,ridge)
    if(A)bottom+=brush([e(cut-.111,-along,3.512),e(cut-.05,-along,7.811),l.at(cut,-along*5)],1.17,ridge)
  }
  // Join the seam-free shapes under both sets of folds. When the
  // foot folds behind the thigh, the nearer cloth hides the rear leg.
  const fill=(points:P[],size=0)=>area(points,cloth,size,.874)
  let p=fill(a,2.315)+fill(b,2.315)
  if(z)p+=fill(a)+upper+fill(b)+bottom
  else p+=fill(b)+bottom+fill(a)+upper
  // The silhouette lost its inner stroke at the overlap. Reinforce
  // the two long outside edges, keeping the middle joint continuous.
  if(c.detail){
    if(u.d>top*1.2)p+=brush(curve(-f),1.275)
    if(l.d>knee*2.092)p+=brush(lower(-f),1.35)
    if(angle<.682){
      const tight=z?l:u
      const pos=z?0:1,dir=z?1:-1
      p+=brush([tight.at(pos+dir*.182,f*knee*.817),tight.at(pos+dir*.073,f*knee*.377),
        tight.at(pos+dir*.015,-f*knee*.376)],1.597,ridge)
    }
    if(l.d>knee*1.774)p+=brush([l.at(.08,-along*h*.732),l.at(.099,-along*h*.114),l.at(.066,along*h*.312)],1.129,ridge)
  }
  return group(q.side+'-trousers',p)
}

/** Draw a free-standing boot opening and shaft over the measured calf.
 * The width includes material and a gap between leather and leg. */
export function gaiter(g:Pen,t:Cloth){
  const {v,c,area,brush}=g,{ama:A}=v
  const {axis:u,near,q,w,along}=t
  const cut=A?.694:.558
  const big=Math.max(w(cut,1),w(cut,-1))
  const small=q.thin*100
  const upper=big+(A?9.98:8.74),lower=small+(A?6.88:6.66)
  const mid=(s:number)=>[u.at(cut,s*upper),u.at(lerp(cut,1,.246),s*(upper-1.12)),
    u.at(lerp(cut,1,.62),s*(lower+1.43)),u.at(.934,s*(lower+.552)),u.at(1.006,s*(lower*.938))]
  const parts=[...mid(-1),plus(u.b,u.x,12.92),...mid(1).reverse()]
  const leather=(w=0)=>area(parts,c.leather,w)
  let p=''
  const front=along
  if(c.flat)p+=area([u.at(cut,-front*upper*.95),u.at(.811,-front*lower*.9),u.at(.988,-front*lower*.943),
    u.at(.983,-front*.404*lower),u.at(.871,-front*.526*lower),u.at(.821,-front*lower*.316),u.at(cut,-front*upper*.48)],c.glove,0,.6)
  if(c.detail&&u.d>upper*1.992){
    p+=brush([u.at(cut,front*.676*upper),u.at(.822,front*lower*.66),u.at(.934,front*lower*.636)],
      1.39,c.flat?c.shine:c.ink)
    p+=brush([u.at(.736,-front*.882*lower),u.at(.816,-front*.589*lower),u.at(.849,front*.17*lower)],1.132)
  }
  const dy=A?6.881:8.75
  const turn=roll(g,plus(u.at(cut),u.x,-dy),plus(u.at(cut),u.x,dy+1.619),upper+3.772,upper+1.43,
    near,c.sole,c.glove,1.768)
  const folds=p
  p=turn.art
  if(c.detail&&u.d>upper*1.84){
    const gold=turn.at(.22,.61)
    p+=brush([turn.at(.244,-.911),turn.at(.244,-.025),gold,turn.at(.244,.91)],1.51,c.flat?c.shine:c.ink)
    const belt=roll(g,plus(u.at(.879),u.x,-5.87),plus(u.at(.879),u.x,4.826),lower+2.84,lower+2.03,
      near,c.glove,c.sole,1.336)
    p+=belt.art
    const m=dp(u.n,unit(v.pt(q.out)))
    p+=fastener(g,belt.at(.516,clamp(m,-.621,.621)),5.13,0,.984)
  }
  return {leather,folds,trim:p}
}
