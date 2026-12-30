/** Neutral practice suit. Keep the same fitted core and poses for
 * comparisons. The bands and end caps are outside the measured data. */
import {type Pen,group,ring} from './ink'
import {type V,add,dot,mul,mix,cross,sub,length,clamp,perpendicular} from '../space'
import {neckSize} from './neck-art'
import {move} from './model'
import {lifeSurface} from './surface'
import {drivers,topology} from './bind'
import {safe,sides} from './cues'
import {normals,projectSurface} from './contour'
import {shoe} from './last'
import {cloth} from './drape'
import {hand} from './sleeve'
import {head} from './head'
import {tools} from './ink'
import type {Stage} from './model'
import {armOverlap,type ReadArms} from './overlap'

function study(v:Stage){
  const skin=lifeSurface(v)
  const neck=v.job.neck==='fitted'?neckSize(v):null
  const d=topology().drivers
  const arm=drivers.map(k=>k.startsWith('upperarm'))
  const sleeve=drivers.map(k=>/^(upperarm|lowerarm|wrist|metacarpal|finger)/.test(k))
  const section:number[]=[],weight:number[]=[],coverage:number[]=[]
  const xyz=skin.xyz.map((u,i)=>{
    const p=skin.rest.xyz[i]!,r=skin.rest.points
    const side=p[0]>0?'left':'right'
    const a=r[side+'Shoulder']!,b=r[side+'Elbow']!
    const axis=sub(b,a)
    section.push(dot(sub(p,a),axis)/Math.max(.005,dot(axis,axis)))
    let w=0
    for(let j=i*8;j<i*8+4;j++)if(arm[d[j]!])w+=d[j+4]!/255
    weight.push(w)
    let full=0
    for(let j=i*8;j<i*8+4;j++)if(sleeve[d[j]!])full+=d[j+4]!/255
    coverage.push(full)
    // Tuck the open rings inside the collar, wristbands and boots.
    if(neck&&p[1]>r.neck![1]-.072){
      const dt=clamp((p[1]-r.neck![1]+.072)/.134)
      return mix(u,move(v.get('neck'),v.chest,0,.008,neck.center),dt*dt*(3-2*dt))
    }
    if(p[1]>r.neck![1]+.054)return mix(u,v.get('head'),clamp((p[1]-r.neck![1]-.054)/.192))
    for(const joint of ['Wrist','Ankle']){
      const dist=length(sub(p,r[side+joint]!))
      if(dist<.28)return mix(u,v.get(side+joint),clamp((.28-dist)*3.5))
    }
    return u
  })
  return {xyz,faces:skin.faces,section,weight,coverage}
}
export function bodyStudy(g:Pen,construction=false,readArms?:ReadArms){
  const {v,path,line}=g
  const shell=study(v)
  const q=projectSurface(v,shell)
  if(readArms){
    const arms=q.field(shell.coverage)
    readArms(q,i=>arms[i]!>.54)
  }
  const boundary=q.path()
  const fill=(d:string,paint:string)=>path(d,paint,0,undefined,' fill-rule="evenodd"')
  const crease=q.lines((i,j)=>Math.abs(q.depth[i]!-q.depth[j]!)>.073,6,1.47)
  let art=fill(boundary,construction?'#e1eae8':'#79b9b4')
  if(!construction){
    const nn=normals(shell,2)
    const lamp:V=safe(add(add(mul(v.x,-.64),v.y,.74),v.eye,.46))
    const light=q.field(nn.map(n=>dot(n,lamp)))
    const facing=q.field(nn.map(n=>dot(n,v.eye)))
    art+=fill(q.path(i=>light[i]!<.32,6,1.4),'#408491')+
      fill(q.path(i=>light[i]!<-.22,6,1.4),'#245472')+
      fill(q.path(i=>light[i]!>.78,7,1.4),'#d0e5ce')+
      fill(q.path(i=>light[i]!>.18&&facing[i]!<.25,13,1.1),'#ffdf93')
  }
  const ink=construction?'#7099a0':'#112e47'
  art+=crease.map(points=>g.brush(points,1.824,ink,.24,.24)).join('')
  const along=q.field(shell.section),arm=q.field(shell.weight)
  for(const t of [.34,.72]){
    const seams=q.lines((i,j)=>arm[i]!>.5&&arm[j]!>.5&&Math.abs(q.depth[i]!-q.depth[j]!)<.068&&
      (along[i]!>t)!==(along[j]!>t),5,1.92)
    for(const s of seams)art+=line(s,1.11,ink)
  }
  return group('fitted-form',art+path(boundary,'none',1.68,ink))
}

/** These are the three rig anchors. The middle landmark does not
 * describe the full extent or contour of a shoulder blade. */
export function socketGuide(g:Pen){
  const {v,line,dot:disc,area}=g
  const ink='#172d44',paper='#fff8e8',warm='#d84e27',teal='#00797b'
  const sorted=[...sides].sort((a,b)=>v.depth(v.get(a+'Shoulder'))-v.depth(v.get(b+'Shoulder')))
  return group('shoulder-chain',sorted.map((s,i)=>{
    const arm=v.limb(s,'Arm')
    const a=v.symbol(s+'Collar'),b=v.symbol(s+'Scapula'),c=v.pt(arm.a)
    const tip=v.pt(mix(arm.a,arm.b,.56))
    const color=i?warm:teal
    const d=4.5
    let marks=line([a,b,c,tip],5.7,paper,0)+line([a,b,c,tip],2.766,color,0)
    marks+=disc(a,4.15,paper,1.571,4.15,0,ink)
    marks+=area([[b[0]-d,b[1]],[b[0],b[1]-d],[b[0]+d,b[1]],[b[0],b[1]+d]],color,1.21,0,ink)
    marks+=disc(c,6.92,color,1.426,6.92,0,paper)+disc(c,2.237,paper)
    return group(s+'-shoulder',marks)
  }).join(''))
}

export function form(g:Pen){
  const {v,area,brush}=g
  const colors=tools({...v,job:{...v.job,pass:'color'}})
  const studio={...colors,c:{...colors.c,glove:'#23516a',leather:'#266173',sole:'#142e45',shine:'#74aba8'}}
  const torso=v.depth(v.get('chest'))
  const cover=armOverlap(v)
  const layers=[{z:torso,art:bodyStudy(g,false,cover.read)}]
  function band(point:V,n:V,ref:V,r:number){
    const x=perpendicular(n,ref),z=cross(x,n)
    const a=ring(v,add(point,n,-.055),x,z,r,r)
    const b=ring(v,add(point,n,.078),x,z,r*.96,r*.96)
    return area([...a.arc(),...b.arc(1,0)],'#245371',1.386)+brush(a.arc(),1.51,'#ffd476')
  }
  function highCollar(){
    const {w,d,center}=neckSize(v)
    const seam=(h:number)=>ring(v,move(v.get('neck'),v.chest,0,h,center),
      v.chest.x,v.chest.z,w+.052-h*.17,d+.046-h*.12)
    const a=seam(-.119),b=seam(.081)
    const inside=v.depth(v.chest.y)>0?area(b.full(),'#102e47',1.26):''
    const under=v.depth(v.chest.y)<0?area(a.full(),'#79b9b4'):''
    return inside+under+area([...a.arc(),...b.arc(1,0)],'#245371',1.420)+brush(a.arc(),1.51,'#ffd476')
  }
  const neck=v.job.neck==='fitted'?highCollar():band(add(v.get('neck'),v.chest.y,.071),v.chest.y,v.chest.x,v.ama?.284:.251)
  layers.push({z:torso+.011,art:cover.collar(neck)},{z:Math.max(torso+.02,v.depth(v.skull)),art:cover.face(head(colors))})
  for(const s of sides){
    const arm=v.limb(s,'Arm'),leg=v.limb(s,'Leg'),foot=shoe(studio,s)
    const wrist=band(arm.c,safe(sub(arm.b,arm.c)),arm.across,arm.thin+.038)
    const boot=band(leg.c,safe(sub(leg.b,leg.c)),leg.across,leg.thin+.048)
    layers.push({z:v.depth(arm.c)+.031,art:hand(studio,cloth(v,arm))+wrist},
      {z:v.depth(leg.c)+.046,art:foot.behind+foot.leather(1.91)+foot.detail+foot.front+boot})
  }
  return layers.sort((a,b)=>a.z-b.z).map(t=>t.art).join('')
}
