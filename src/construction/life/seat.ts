import {add,Y,mix} from '../space'
import {type Pen,type V,group,ring,strip,shift} from './ink'

/** A seat has its own frame. It stays vertical when the pelvis tips.
 * It is never a cue for the elbow and knee fit. */
export function furniture(g:Pen){
  const {v,c,area,line,brush,dot:disc}=g
  const layers:{z:number,art:string}[]=[]
  const empty={base:'',layers}
  if(!v.support)return empty
  const {chair,bench,x,y,z,seat,w,d,at,corners,high,lo,rest,brace}=v.support
  const color=c.flat&&!c.tone
  const skin=color?'#c58159':c.tone?'#e2dfe6':c.paper,light=color?'#f7ce88':c.paper,shade=color?'#83534d':c.tone?'#c4bece':c.paper
  const edge=c.mask?c.ink:color?'#553a41':'#433e4b'
  const legs=v.support.legs.map(({start,end})=>{
    const k=strip(v.pt(start),v.pt(end))
    const layer=v.depth(start)
    const peg=(l:number,d:number)=>k.at(l,d)
    let out=area([peg(0,-9.1),peg(0,9.1),peg(.8,6.9),peg(1,6.77),peg(1,-6.77),peg(.8,-6.9)],skin,1.669,.164,edge)
    if(c.detail){
      out+=area([peg(.002,-8.744),peg(.002,-2.744),peg(.993,-2.74),peg(.992,-6.12)],shade,1.035,.25,edge)
      out+=brush([peg(.174,4.22),peg(.547,4.58),peg(.842,3.881)],.985,c.flat?light:edge)
      out+=disc(peg(.087,2.04),2.166,c.flat?c.brass:c.blank,1.119,2.166,0,edge)
    }
    return {out,layer,point:mix(start,end,.626)}
  })
  const beams=([[0,1],[1,3],[3,2],[2,0]] as const).map(([i,j])=>{
    const a=legs[i]!.point,b=legs[j]!.point
    const layer=v.depth(mix(a,b))
    const pts=[add(a,Y,-.041),add(b,Y,-.041),add(b,Y,.041),add(a,Y,.041)].map(v.pt)
    return {layer,out:area(pts,shade,1.234,.055,edge)}
  })
  const far=[...legs,...beams].sort((l,r)=>l.layer-r.layer).map(q=>q.out).join('')
  const t=.169
  let table=''
  if(bench){
    const outline=(n:number)=>corners.map(p=>v.pt(add(p,y,-n)))
    const top=outline(0),lower=outline(t)
    table+=area(v.eye[1]<0?top:lower,shade,1.668,.042,edge)
    const faces=corners.map((p,i)=>{
      const j=(i+1)%4
      const out=area([top[i]!,top[j]!,lower[j]!,lower[i]!],i%2?shade:skin,1.625,.189,edge)
      return {out,l:v.depth(mix(p,corners[j]!))}
    })
    table+=faces.sort((a,b)=>a.l-b.l).map(x=>x.out).join('')
    table+=area(v.eye[1]<0?lower:top,v.eye[1]<0?shade:light,1.64,.123,edge)
    if(c.detail&&v.eye[1]>.03)for(const b of [-.57,.333])table+=line([v.pt(at(-1,b)),v.pt(at(1,b))],1.12,edge)
  }else{
    const top=ring(v,seat,x,z,w,d),base=ring(v,add(seat,y,-t),x,z,w,d)
    const up=v.eye[1]>0
    table+=area((up?base:top).full(),shade,1.763,.973,edge)
    table+=area([...top.arc(),...base.arc(1,0)],skin,1.676,.712,edge)
    if(c.detail)for(const u of [.19,.35,.65,.81]){
      const point=strip(top.section(u),base.section(u)).at(.5)
      table+=disc(point,1.95,c.flat?c.brass:c.paper,1.04,1.95,0,edge)
    }
    table+=area((up?top:base).full(),up?light:shade,1.687,.961,edge)
  }
  let back=''
  if(chair){
    const post=(a:V,b:V,r:number,col:string)=>{
      const u=strip(v.pt(a),v.pt(b))
      const p=area([u.at(0,-r),u.at(1,-r),u.at(1,r),u.at(0,r)],col,1.716,.145,edge)
      return p+brush([u.at(.023,-r*.61),u.at(.468,-r*.68),u.at(.985,-r*.63)],1.383,light)
    }
    for(const s of [-.96,.96]){
      const c0=v.pt(high(s))
      back+=post(lo(s),high(s),9.13,skin)+disc(c0,10.7,skin,1.73,10.7,0,edge)+disc(shift(c0,-1.69,-1.38),6.18,light,1.03,6.18,0,edge)
    }
    // Attach the rail to the sitter’s right side. Keep it below
    // the resting forearm when the camera passes that shoulder.
    const rail=group('armrest',post(at(-.974,.804),rest,7.76,skin)+post(brace,rest,10.239,skin)
      +disc(v.pt(rest),6.17,light,1.45,6.17,0,edge))
    if(v.depth(x)<-.291)layers.push({z:Math.min(v.depth(mix(brace,rest)),v.depth(v.joints.rightElbow!)-.12),art:rail})
    else back+=rail
    for(const t of [-.52,0,.52])back+=post(lo(t),high(t),7.3,skin)
    for(const y of [.133,.749,.967]){
      const a=mix(lo(-.975),high(-.975),y),b=mix(lo(.975),high(.975),y)
      back+=post(a,b,y>.85?14:8.1,skin)
      for(const u of [a,b])back+=disc(v.pt(u),3.208,light,1.21,3.208,0,edge)
    }
  }
  if(back){
    const frame=group('backrest',back)
    if(v.depth(z)<-.014){
      layers.push({z:Math.max(v.depth(v.get('chest'))+.134,v.depth(add(add(seat,Y,1.412),z,-1.07))),art:frame})
      back=''
    }else back=frame
  }
  return {base:group('support',far+back+table),layers}
}
