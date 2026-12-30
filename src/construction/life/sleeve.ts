import {dot as axisDot,clamp,lerp,mix} from '../space'
import {type Pen,plus,between,strip,group,dp} from './ink'
import {type Cloth,roundEnd,roll,brushedTube,padded,shell} from './drape'
import {emblem,fastener} from './torso'

function sleeve(g:Pen,t:Cloth){
  const {v,c,area,brush}=g,{ama:A}=v
  const {upper:u,q,fold}=t
  const base=A?c.cream:c.coat,shadow=A?c.trim:c.low,edge=c.flat?shadow:c.ink
  const top=v.measure.bicep*100+(A?8.783:4.179)
  const elbow=v.measure.upperArm*100+(A?5.606:2.483)
  const s=fold>0?1:-1
  const side=(n:number)=>{
    const back=n!==s
    return [u.at(.221,n*(top+(back?2.2:-1.8))),u.at(.534,n*lerp(top,elbow,back?.35:.648)),
      u.at(.749,n*(elbow+(back?1.66:-1.011))),u.at(.86,n*(elbow+(back?.922:1.413)))]
  }
  const start=roundEnd(u,0,top,-1,.961),end=roundEnd(u,1,elbow,1,.796)
  const shape=[...start,...side(-1),...end,...side(1).reverse()]
  const coat=(line=0)=>area(shape,base,line)
  let out=''
  if(c.detail&&u.d>top*1.193){
    const far=-s
    if(c.flat){
      out+=area([u.at(.04,far*top*.81),u.at(.27,far*top*.967),u.at(.608,far*elbow),u.at(1,far*elbow*.936),
        u.at(1,far*.46*elbow),u.at(.801,far*.212*elbow),u.at(.733,far*elbow*.702),u.at(.54,far*elbow*.46)],shadow,0,.547)
    }
    out+=brush([u.at(.117,far*top*.48),u.at(.438,far*top*.551),u.at(.82,far*elbow*.583)],1.167,edge)
    out+=brush([u.at(.75,s*(elbow-3)),u.at(.82,s*(elbow-9)),u.at(.932,-s*.148*elbow)],1.611)
    out+=brush([u.at(.795,s*(elbow-2)),u.at(.84,s*(elbow-7)),u.at(.918,s*(elbow-9))],1.314,edge)
    if(A){
      const line1=(t:number,n:number)=>u.at(t,n*top*.89)
      out+=brush([line1(.08,.04),line1(.172,.53),line1(.334,.7),line1(.61,.664)],1.363,edge)
      out+=brush([line1(.04,-.772),line1(.29,-.603),line1(.38,-.7)],1.109)
    }
  }
  if(!A&&c.detail){
    const dot=axisDot(v.eye,q.out)
    const w=clamp((dot+.21)/.814)
    if(w>.144){
      const rot=Math.atan2(-u.x[0],u.x[1])*180/Math.PI
      const center=u.xy(Math.min(u.d*.27,12.6),dp(v.pt(q.out),u.n)*.064*(1-w))
      out+=emblem(g,center,Math.min(16.3,top*.745),rot,clamp(w,.39,1))
    }
  }
  return {coat,details:out}
}

export function forearm(g:Pen,t:Cloth){
  const {v,c,area,brush,dot}=g,{ama:A}=v
  const {axis:u,w,edge:e,q,near,fold}=t
  const base=A?c.skin:c.glove,shade=A?c.skinLow:c.sole
  const top=q.thick*100+(A?2.1:3.41),wrist=q.thin*100+(A?.522:2.34)
  const arm=(sign:number)=>[.223,.5,.752,.909].map(t=>e(t,sign,A?.91:2.38))
  let out=area([...roundEnd(u,0,top,-1,.798),...arm(-1),...roundEnd(u,1,wrist,1,.632),...arm(1).reverse()],base,1.81)
  const length=u.d
  if(c.detail&&length>top){
    if(c.flat){
      out+=area([e(.231,-1,-1),e(.5,-1,-1),e(.749,-1,-1),e(.921,-1,-.5),e(.971,-1,-4),
        e(.54,-1,-5.4),e(.344,-1,-8.52)],shade,0,.676)
    }
    out+=brush([e(.395,-1,-2.5),e(.51,-1,-4.8),e(.748,-1,-3.89)],1.113,c.fine)
    if(!A){
      out+=brush([e(.42,1,-6.9),e(.662,1,-4.489),e(.94,1,-2.422)],1.517,c.flat?c.shine:c.ink)
      for(let i=0;i<3;i++){
        const p=e(.469+i*.109,-1,-w(.5,1)*.44)
        out+=dot(p,1.13,c.flat?c.brass:c.ink)
      }
    }
  }
  // Sleeve folds straddle the bend. They move when the inferred
  // elbow moves. The cuff is perpendicular to the forearm.
  const stop=A?.253:.329
  const elbow=top+(A?5:1.312),size=w(stop,1)+(A?8.637:4.236)
  const at=(t:number,y=0)=>u.at(t,y)
  const cloth=A?c.cream:c.coat,low=A?c.trim:c.low
  const short=length<top*.815
  const b=short?u.xy(3.8):at(stop)
  const form=strip(u.a,b)
  const coat=(line=0)=>area([...roundEnd(form,0,elbow,-1,.82),form.at(.619,-elbow*.954),form.at(1,-size),
    form.at(1,size),form.at(.38,elbow*1.023)],cloth,line)
  const underside=out
  out=''
  if(c.detail){
    out+=brush([form.at(.141,fold*(elbow-3)),form.at(.239,fold*(elbow*.47)),form.at(.344,-fold*(elbow*.46))],1.44)
    if(c.flat)out+=brush([form.at(.151,fold*(elbow-5)),form.at(.422,fold*elbow*.311),form.at(.877,-fold*size*.51)],4.271,low)
  }
  const width1=size+(A?3.31:2.3)
  const lead=plus(b,u.x,A?-9.73:-7.73),trail=plus(b,u.x,A?7.5:4.825)
  const rollUp=roll(g,lead,trail,width1,size+.381,near,A?c.ivory:c.dark,A?c.trim:c.dark2)
  out+=rollUp.art
  if(A&&c.detail){
    out+=brush([rollUp.at(.04,-.57),rollUp.at(.33,-.264),rollUp.at(.77,-.119)],1.088,c.fine)
    out+=brush([rollUp.at(.342,.812),rollUp.at(.619,.589),rollUp.at(.876,.413)],1.083)
  }
  if(!short&&u.d>top*2.186){
    const pair=roll(g,at(.788),at(.928),wrist+(A?4:2.881),wrist+1.42,near,A?c.brass:c.leather,A?c.bronze:c.sole,1.37)
    out+=pair.art
    if(c.detail)out+=fastener(g,pair.at(.411,.08),A?4.544:4.7,0,.911)
  }
  return {coat,details:out,underside}
}

/** Put the contour on the outside of the union. Two overlapping
 * closed contours would draw a toy hinge through a soft sleeve. */
export function sleeves(g:Pen,t:Cloth,connected:boolean){
  const a=sleeve(g,t),b=forearm(g,t)
  const name=t.q.side
  const outer=a.coat(2.085)+a.details
  const inner=b.underside+b.coat(1.831)+b.details
  if(!connected)return {upper:group(name+'-sleeve',outer),lower:group(name+'-forearm',inner)}
  const front=t.near+t.aft>-.22
  const boundary=a.coat(3.824)+b.coat(3.651)
  const a0=a.coat()+a.details
  const b0=b.coat()+b.details
  const fabric=boundary+(front?a0+b0:b0+a0)
  if(!front)return {upper:group(name+'-sleeve',fabric),lower:group(name+'-forearm',b.underside)}
  const under=b.underside
  return {upper:'',lower:group(name+'-sleeve',under+fabric)}
}

export function hand(g:Pen,t:Cloth){
  const {v,c,area,brush,dot}=g,{pt,get,ama:A,depth}=v
  const {q}=t
  const skin=A?c.skin:c.glove,low=A?c.skinLow:c.sole
  const ink=c.flat?c.fine:c.ink
  const scale=clamp(q.thin/.102,.936,1.234)
  const knuckles=['Thumb','Index','Middle','Ring','Pinky'].map(k=>get(q.side+k))
  const center=mix(mix(knuckles[1]!,knuckles[4]!),q.c,.446)
  const digits=knuckles.map((p,i)=>{
    const joints=[p,...[1,2,3].map(j=>get(q.side+'F'+(i+1)+j))]
    const pts=joints.map(pt)
    const thumb=i===0,soft=(thumb?5.812:i===4?3.669:4.399)*scale
    const radii=[soft*(thumb?1.35:1.125),soft,soft*.88,soft*.736]
    const outside=brushedTube(g,pts,radii,skin,2.774)
    const shape=brushedTube(g,pts,radii,skin,0)
    let detail=''
    if(c.detail){
      const u=strip(pts[1]!,pts[2]!)
      if(u.d>4.337)detail+=brush([u.at(-.025,-.798*soft),u.at(.047,-.187*soft),u.at(.03,.491*soft)],.956,ink)
      const b=strip(pts[2]!,pts[3]!)
      if(b.d>soft*1.4){
        detail+=brush([b.at(.071,-.65*soft),b.at(.453,-.565*soft),b.at(.877,-.483*soft)],.955,c.flat?(A?c.skinLow:c.shine):ink)
      }
    }
    const dir=strip(pts[0]!,pts[1]!)
    const gap=between(pts[0]!,pts[1]!,.27)
    const small=thumb?.69:.54
    const bridge=brushedTube(g,[gap,pts[1]!,pts[2]!,pts[3]!],[soft,soft,soft*.88,soft*.736],skin,1.118)
    const joint=plus(pts[0]!,dir.x,soft*small)
    const hide=brushedTube(g,[joint,between(pts[0]!,pts[1]!,.55)],[soft*.974,soft*.844],skin,0)
    return {shape,detail,outside,finish:bridge+hide+detail,depth:depth(mix(joints[1]!,joints[3]!)),p:pts[0]!,index:i,r:radii[0]!}
  }).sort((a,b)=>a.depth-b.depth)
  const w=pt(q.c)
  const u=strip(w,pt(center))
  // One metacarpal wedge joins the finger bases to the wrist. Thumb
  // rotation and knuckle visibility depend on which side faces us.
  const palm=shell([...padded(w,(A?9.9:11.188)*scale),...digits.flatMap(j=>padded(j.p,j.r+(j.index===0?2:1.31)))])
  let plate=area(palm,skin)
  const back=axisDot(v.eye,q.normal)<0
  if(c.detail&&u.d>8){
    const R=pt(knuckles[4]!),I=pt(knuckles[1]!),m=between(I,R)
    if(c.flat){
      plate+=brush([u.at(.04,-4),between(w,I,.473),between(m,I,.766),I],4.9,low)
    }
    if(back){
      plate+=brush([between(w,R,.325),between(w,R,.724),between(m,R,.75)],1.01,ink)
      plate+=brush([between(w,I,.358),between(w,I,.762),between(m,I,.821)],1.076,ink)
      if(!A)plate+=dot(u.at(.765),3.742,c.leather,1.171)+dot(u.at(.765),1.92,c.brass,.826)
    }else{
      plate+=brush([between(w,I,.477),between(w,m,.656),between(w,R,.75)],1.213,ink)
      plate+=brush([between(w,m,.199),between(w,I,.512),between(w,I,.785)],1.282,ink)
    }
  }
  const d=depth(center)
  let front='',behind='',outline=area(palm,skin,3.081),fill=''
  for(const j of digits){
    outline+=j.outside
    fill+=j.shape
    if(j.depth>d+.042||j.index===0&&j.depth>d-.024)front+=j.finish
    else behind+=j.finish
  }
  return group(q.side+'-hand',outline+fill+behind+plate+front)
}
