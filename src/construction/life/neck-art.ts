/** Draw the fitted junction in the same camera as the head and coat.
 * Keep the two open boundaries inside the cranium and the garment.
 * The skin data itself is untouched by the caps and seam allowance. */
import {type V,add,sub,mix,mul,clamp,dot,dist} from '../space'
import {type Pen,group,strip} from './ink'
import {type Stage,move} from './model'
import {safe} from './cues'
import {neckSurface} from './neck'
import {markers} from './neck-bind'
import {projectSurface,normals} from './contour'
import {clipped} from './overlap'

/** Close the two actual boundary loops with a pair of interior fans.
 * Use ordered edges to preserve winding for interpolated shading. */
let sealed:Int16Array|undefined
function capFaces(f:Int16Array,p:V[]){
  if(sealed)return sealed
  const n=p.length,open=new Map<number,[number,number]>()
  const edge=(a:number,b:number)=>{
    if(!open.delete(b*n+a))open.set(a*n+b,[a,b])
  }
  for(let i=0;i<f.length;i+=3){
    const a=f[i]!,b=f[i+1]!,c=f[i+2]!
    edge(a,b);edge(b,c);edge(c,a)
  }
  const faces=Array.from(f)
  // Classify whole loops. A short chin can fall below another
  // build's neckline, but cannot switch fans from one edge to the next.
  const next=new Map<number,number>()
  for(const [a,b]of open.values())next.set(a,b)
  while(next.size){
    const start=next.keys().next().value!
    const ring:number[]=[]
    let a=start
    do{
      ring.push(a)
      const b=next.get(a)
      if(b===undefined)throw Error('Broken neck boundary')
      next.delete(a)
      a=b
    }while(a!==start)
    const apex=ring.reduce((s,k)=>s+p[k]![1],0)<0?n:n+1
    for(let j=0;j<ring.length;j++)faces.push(ring[(j+1)%ring.length]!,ring[j]!,apex)
  }
  return sealed=Int16Array.from(faces)
}

export function neckSize(v:Stage){
  const u=neckSurface(v).rest.xyz
  const r=u[markers.leftSide]![0],b=u[markers.napeBase]![2],f=u[markers.throat]![2]
  const w=clamp(r,.14,.292),d=clamp((f-b)/2,.14,.295)
  return {w,d,center:clamp((b+f)*.5,.05,.17)}
}

export function neckOpening(v:Stage){
  const {w,d,center}=neckSize(v)
  return {width:Math.max(v.ama?.284:.252,w+.039),depth:Math.max(v.ama?.273:.238,d+.032),
    height:v.ama?.016:.049,center}
}
export function neckShell(v:Stage,portrait=false,fullness=0){
  const n=neckSurface(v),bind=n.rest.xyz
  const {w,d,center}=neckSize(v)
  const {chest,head}=n
  const base=n.chain[0]!,tip=n.chain[3]!
  const front=bind[markers.throat]!
  const xyz=n.xyz.map((a,i)=>{
    const [x,y,z]=bind[i]!
    // Slip the base into the opening. The extra triangles on the shoulders
    // are useful to the fit but must not poke through a closed jacket.
    // The portrait already draws its own chin. Turn the shared under-jaw
    // strip upward into the head at the throat, before that second contour
    // can show below the stylized chin. Preserve the jaw on the study mesh.
    const fold=Math.max(0,z-(center+d*.71))*clamp((y-front[1]+.117)/.139)
    // On a depth-tested portrait retain more of the forward shelf. The
    // lower edge of the drawn mandible decides where the skin disappears.
    const volume=clamp(fullness/.85)
    const back=portrait?-.48+.39*volume:-.99
    const up=portrait?.92-.816*volume:1.15
    a=add(add(a,head.z,back*fold),head.y,up*fold)
    if(y<.112){
      const ang=Math.atan2(x/w,(z-center)/d)
      const seat=move(base,chest,w*Math.sin(ang),-.068,center+d*Math.cos(ang))
      const t=clamp((.112-y)/.176)
      return mix(a,seat,t*t*(3-2*t))
    }
    return a
  })
  const faces=capFaces(n.faces,bind)
  xyz.push(add(add(base,chest.z,center),chest.y,-.079),add(tip,head.y,.183))
  return {xyz,faces,n,center}
}

/** Return just the exposed skin for isolated contour audits. */
export function classicNeck(g:Pen){
  const {v,area,brush,c}=g,{ama:A,get,chest,head,pt}=v
  const neck=move(get('neck'),chest,0,0,.091)
  const root=add(v.skull,head.z,-.1)
  const tube=strip(pt(neck),pt(root))
  const size=A?26:20
  let a=area([tube.at(.85,-size),tube.at(.391,-size*.906),tube.xy(-11,-size*1.166),
    tube.xy(-14,-size*.493),tube.xy(-15,size*.675),tube.xy(-10,size*1.16),
    tube.at(.39,size*.913),tube.at(.81,size*1.159),tube.at(1.13,0)],c.skin,1.786)
  if(c.flat)a+=area([tube.at(.26,-size*.868),tube.at(.745,-size),tube.at(.74,size),tube.at(.038,size*.969),
    tube.at(.22,size*.411)],c.skinLow)
  if(c.detail)a+=brush([tube.at(.74,size*.65),tube.at(.323,size*.35),tube.xy(-8,-size*.408)],1.499,c.fine)
  return a
}

export function neckArt(g:Pen){
  const {v,c,path,brush}=g
  if(v.job.neck==='classic')return classicNeck(g)
  const skin=neckShell(v)
  const q=projectSurface(v,skin,.32)
  const edge=q.path(undefined,4,1.345)
  const border=path(edge,c.skin,1.756)
  if(!c.detail)return group('neck-skin',border)
  const {n,center}=skin,{head,chain}=n
  const bind=n.rest.xyz,seat=chain[3]!
  const side=bind[markers.leftMastoid]!
  const foot=bind[markers.notch]!
  const contact:number[]=[],height:number[]=[],ribbon:number[]=[]
  const key=safe(add(add(mul(v.x,-.66),v.y,.77),v.eye,.43))
  const normal=normals(skin,2)
  for(const [i,u] of skin.xyz.entries()){
    const r=bind[i]??(i===bind.length?foot:side)
    const a=sub(u,seat)
    const y=dot(a,head.y),z=dot(a,head.z)
    const front=clamp((z+.086)/.376)
    const t=clamp((r[1]-foot[1])/(side[1]-foot[1]))
    const angle=Math.abs(Math.atan2(r[0],r[2]-center))
    // The cast edge follows the underside of the mandible, high on
    // the side and lower at the throat. It turns with the skull.
    contact.push(y+.137+.226*front-.074*dot(a,key))
    height.push(t)
    // An oblique plane leading from behind the ear towards the sternum.
    ribbon.push(angle-(.115+1.56*t+.125*Math.sin(Math.PI*t)))
  }
  const h=q.field(height),band=q.field(ribbon),shadow=q.field(contact)
  const light=q.field(normal.map(t=>dot(t,key)))
  const facing=q.field(normal.map(t=>dot(t,v.eye)))
  let art=''
  if(c.flat){
    const plane=c.tone?'#e4e0e7':v.ama?'#8c4a3d':'#b25c49'
    const deep=c.tone?'#a19ba9':v.ama?'#62343a':'#833941'
    art+=path(q.path(i=>light[i]!<.21&&h[i]!<.94,12,1.59),plane)
    art+=path(q.path(i=>shadow[i]!>0||light[i]!<-.375,12,1.52),c.skinLow)
    art+=path(q.path(i=>shadow[i]!>.104&&light[i]!<.52,13,1.47),deep)
  }
  // Only show the part of the turn that lies on a visible side plane.
  const seams=q.lines((i,j)=>h[i]!>.46&&h[i]!<.957&&facing[i]!>.38&&
    (band[i]!>0)!==(band[j]!>0)&&Math.abs(q.depth[i]!-q.depth[j]!)<.037,9,1.8)
  for(const pts of seams)art+=brush(pts,c.flat?1.04:1.216,c.fine)
  return group('neck-skin',path(edge,c.skin)+clipped('neck-planes',edge,art)+path(edge,'none',1.75))
}

/** A see-through study. Circles along the central column are rig joints.
 * The side landmarks are proxies on the skin, not measured skull bones. */
export function neckGuide(g:Pen){
  const {v,line,brush,dot:disc,area}=g
  const {pt}=v
  const n=neckSurface(v)
  const {chain,landmarks:t}=n
  const ink='#17304a',bone='#fcfbf6',teal='#087579',red='#ca4828',gray='#72959f'
  const near=v.depth(n.head.x)>0
  const mastoid=near?t.leftMastoid:t.rightMastoid
  const ear=near?t.leftEar:t.rightEar
  const side=near?t.leftAngle:t.rightAngle
  const high=chain[3]!
  const skull=pt(high)
  const occ=pt(t.occiput)
  const notch=pt(t.notch)
  const jaw=pt(v.get('chin'))
  const mast=pt(mastoid)
  const hinge=pt(n.hinge)
  // Distinguish the rig's midline mandibular pivot from the lateral joint.
  const socket=pt(add(n.hinge,n.head.x,(near?1:-1)*dist(ear,high)*.91))
  const axis=chain.map(pt)
  const clav=v.symbol(near?'leftCollar':'rightCollar')
  const cheek=[socket,pt(side),jaw]
  let a=line([pt(t.napeBase),pt(t.nape),occ,mast],1.43,gray)
  a+=line([pt(t.throat),pt(t.underChin),jaw],1.26,gray)
  a+=line([skull,hinge,socket],1.1,gray,0)+line([skull,pt(v.skull)],1.42,gray)
  a+=line(cheek,3.88,bone,.48)+line(cheek,1.739,ink,.48)
  a+=disc(socket,2.72,bone,1.22,2.72,0,ink)
  a+=disc(jaw,1.92,ink)+disc(pt(ear),2.025,gray,.7,2.025,0,bone)
  const mid=add(mix(mastoid,t.notch,.5),n.chest.z,.073)
  a+=brush([mast,pt(mix(mastoid,mid)),pt(mid),notch],2.4,teal,.34,.62)
  a+=brush([mast,pt(mid),clav],1.41,teal)
  const [x,y]=mast,d=3.25
  a+=area([[x-d,y],[x,y-d],[x+d,y],[x,y+d]],teal,1.18,0,bone)
  a+=disc(notch,2.27,teal,.93,2.27,0,bone)
  a+=line(axis,4.8,bone,.48)+line(axis,2.15,red,.48)
  for(const p of axis.slice(0,3))a+=disc(p,2.43,bone,1.28,2.43,0,red)
  a+=disc(skull,4.16,red,1.23,4.16,0,bone)+disc(skull,1.25,bone)
  return group('neck-chain',a)
}
