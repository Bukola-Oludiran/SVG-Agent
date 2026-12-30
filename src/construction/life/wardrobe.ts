/** A portrait cut of the fitted Life jacket. The shoulders come from the
 * same skinned surface as the full drawing. Rings belong to the chest,
 * never to the neck. Even the inner facing is visible from above. */
import {type V,sub,add,dot,norm,range,tau,clamp,mix} from '../space'
import {type Stage,move} from './model'
import {type Piece,type View,shell} from './head-depth'
import {suit} from './torso'
import {tailor} from './tailor'
import {insignia} from './insignia'
import {neckOpening} from './neck-art'
import {collarLoad,type HeadSkin} from '../contact/head'

export function wardrobe(v:Stage,frame:View,camera:(p:V)=>V,cap:number,actingSide?:'left'|'right'|'both',sewn=false,head?:HeadSkin){
  const {chest,ama}=v,base=v.get('neck'),rim=neckOpening(v)
  const suitShell=tailor(v,suit(v))
  const pieces:Piece[]=[]
  const project=(p:V):V=>[dot(frame.x,p),dot(frame.y,p),dot(frame.z,p)]
  const u=project(chest.x),w=project(chest.z),h=project(chest.y)
  const origin=camera(base)
  const axes=(['left','right'] as const).map(side=>{const {a,b}=v.limb(side,'Arm');return {axis:project(norm(sub(b,a))),offset:project(sub(a,base))}})
  const local={sena:v.job.actor==='sena',axes,u,w,h,origin,cap,ama,full:actingSide==='both',practice:v.job.pass==='form'}
  const at=(x:number,y:number,z:number)=>move(base,chest,x,y,z)
  // Cut well below the image, outside both contact seams. Leave the
  // shoulder cap and the entire neckline in the calculation.
  const xyz:V[]=[],faces:number[]=[]
  const patches:number[]=[]
  const remap=suitShell.xyz.map((p,i)=>{
    const b=sub(p,base)
    if(actingSide){
      // Pass the moving forearm on to the wrist drawing. Keep the
      // entire shoulder cap, armpit and upper sleeve in the jacket.
      const m=suitShell.bind[i]!
      if(actingSide==='both'&&m.t===-1&&m.level<-.74)return -1
      const match=actingSide==='both'||m.side===(actingSide==='left'?1:-1)
      if((actingSide!=='both'&&dot(b,chest.y)<-2.012)||
        (m.arm>.5&&match&&m.lower>.212&&m.t>.59))return -1
    }else if(dot(b,chest.y)<-1.18||Math.abs(dot(b,chest.x))>1.40)return -1
    const x=dot(b,chest.x),y=dot(b,chest.y),z=dot(b,chest.z)
    const r=Math.hypot(x,z-rim.center)
    const ease=clamp((rim.width+.35-r)/.32)
    const tuck=(ama?.111:.081)*ease*ease*(3-2*ease)*clamp((y+.41)/.34)
    xyz.push(add(p,chest.y,-tuck))
    return xyz.length-1
  })
  // Split triangles at the material boundary in the bind pose. A whole
  // triangle vote leaves a staircase at the shoulder. Adjacent panels
  // must share a vertex so there is no break in the normal field.
  const seam=new Map<number,number>()
  const stitch=(a:number,b:number)=>{
    const key=Math.min(a,b)*remap.length+Math.max(a,b)
    const known=seam.get(key)
    if(known!==undefined)return known
    const x=suitShell.bind[a]!.join,y=suitShell.bind[b]!.join
    if(x===0)return remap[a]!
    if(y===0)return remap[b]!
    const id=xyz.length
    seam.set(key,id)
    xyz.push(mix(xyz[remap[a]!]!,xyz[remap[b]!]!,x/(x-y)))
    return id
  }
  function split(ids:number[]){
    const sleeve=ids.find(i=>suitShell.bind[i]!.join>0)
    if(sleeve===undefined||ids.every(i=>suitShell.bind[i]!.join>0))return false
    const panel=suitShell.bind[sleeve]!.side===1?1:2
    for(const side of [0,panel]){
      const points:number[]=[]
      for(let i=0;i<3;i++){
        const u=ids[i]!,v=ids[(i+1)%3]!
        const here=suitShell.bind[u]!.join>0,next=suitShell.bind[v]!.join>0
        if(here===(side===panel))points.push(remap[u]!)
        if(here!==next)points.push(stitch(u,v))
      }
      for(let j=2;j<points.length;j++){
        const f=[points[0]!,points[j-1]!,points[j]!]
        if(new Set(f).size<3)continue
        faces.push(...f)
        patches.push(side)
      }
    }
    return true
  }
  for(let i=0;i<suitShell.faces.length;i+=3){
    const a=remap[suitShell.faces[i]!]!,b=remap[suitShell.faces[i+1]!]!,c=remap[suitShell.faces[i+2]!]!
    if(a>=0&&b>=0&&c>=0){
      if(sewn&&actingSide==='both'&&split(suitShell.faces.slice(i,i+3)))continue
      faces.push(a,b,c)
      if(actingSide==='both'){
        const arm=[0,1,2].map(k=>suitShell.bind[suitShell.faces[i+k]!]!)
        const v=arm[0]!
        patches.push(arm.reduce((t,q)=>t+q.join,0)>0?(v.side===1?1:2):0)
      }
    }
  }
  const coat=shell({xyz,faces},'jacket',frame,camera)
  if(actingSide==='both'){
    coat.parts=Uint16Array.from(patches)
    coat.surfaces.push({name:'sleeve-left',paint:''},{name:'sleeve-right',paint:''})
  }
  pieces.push(coat)
  const gold='braid',trim=ama?'cream':'crimson'
  type Row=[number,number,string]
  const rows:Row[]=ama?[
    [.004,-.234,'under'],[.093,-.193,'under'],[.118,-.155,'teal'],[.128,-.133,gold],
    [.127,-.118,trim],[.108,-.097,trim],[.046,-.048,'fold'],[.045,-.032,trim],
    [.073,-.014,trim],[.074,.012,trim],[.056,.045,gold],[.042,.053,trim],[.012,.056,trim],
    [-.005,.04,'under'],[-.017,-.01,'under'],[-.033,-.172,'under']
  ]:[
    [.012,-.223,'under'],[.113,-.18,'under'],[.111,-.166,gold],[.10,-.152,trim],
    [.088,-.132,'under'],[.083,-.123,trim],[.036,.003,gold],[.033,.013,trim],
    [.031,.039,trim],[.015,.051,'under'],[-.007,.048,'under'],[-.021,.012,'under'],[-.037,-.141,'under']
  ]
  const n=128
  const rings=(rows:Row[],point:(r:number,y:number,t:number)=>V,sides=n)=>{
    const points=rows.flatMap(([r,y])=>range(sides,i=>point(r,y,tau*i/sides)))
    const faces:number[]=[],parts:number[]=[]
    for(let j=0;j<rows.length;j++)for(let k=0;k<sides;k++){
      const a=j*sides+k,b=j*sides+(k+1)%sides
      const t=(a+sides)%points.length,p=(b+sides)%points.length
      faces.push(a,b,p,a,p,t);parts.push(j,j)
    }
    const surface=shell({xyz:points,faces},'collar',frame,camera)
    surface.surfaces=rows.map(([, ,name])=>({name,paint:''}))
    surface.parts=Uint16Array.from(parts)
    pieces.push(surface)
  }
  const load=head?collarLoad(v,head):undefined
  const tension=new Map<number,number>()
  rings(rows,(e,y,t)=>{
    const sn=Math.sin(t),cs=Math.cos(t)
    const turn=ama?.049*sn-.031*cs+.02*Math.sin(t*2+.36):-.017*cs-.012*cs**5
    const rise=ama?-.038:.017
    const d=ama?.082:.061
    let drop=0
    if(load){
      if(!tension.has(t)){
        const edge=(r:number)=>load((rim.width+r)*sn,(ama?.056:.051)+rise+turn,rim.center+(rim.depth+r)*cs)
        tension.set(t,Math.max(edge(.012),edge(.058)))
      }
      drop=tension.get(t)!
      if(drop>.156)throw Error('Lower the head turn or ease the collar. No space under the jaw.')
    }
    const fold=clamp((y+.22)/.257)
    return at((rim.width+e)*sn,y+rise+turn-drop*fold,rim.center+(rim.depth+e)*cs+clamp(-y/.165)*d)
  })
  // An enamel pin with a raised rim and a convex stone. Its entire
  // profile projects to a sliver as the collar turns past the viewer.
  const r=local.sena?.071:ama?.092:.062
  const pin:Row[]=[[.015,-1.24,'under'],[.64,-1.22,'under'],[.7,-.22,'under'],[.90,-.058,'under'],[1,-.017,gold],[1,0,gold],[.90,.07,'black'],
    [.776,.074,'black'],[.652,.06,gold],[.574,.14,'stone'],[.484,.23,'stone'],[.23,.32,'stone'],
    [.002,.342,'stone']]
  const px=ama?-.08:0,py=ama?-.16:-.091,pz=rim.center+rim.depth+(ama?.18:.124)
  rings(pin,(k,d,t)=>at(px+r*k*Math.sin(t),py+r*k*Math.cos(t)+d*r*.31,pz+r*d-r*k*Math.cos(t)*.32),local.sena?4:52)
  if(local.sena){
    // A sleeve can pass in front of the chest. Use its bind seam to
    // exclude it from the cloth that receives the captain's buttons.
    const facing:number[]=[]
    for(let i=0;i<suitShell.faces.length;i+=3){
      const tri=suitShell.faces.slice(i,i+3)
      if(tri.every(j=>suitShell.bind[j]!.join<=0))facing.push(...tri)
    }
    pieces.push(...insignia(v,{xyz:suitShell.xyz,faces:facing},frame,camera))
  }
  return {pieces,local,collarDrop:Math.max(0,...tension.values())}
}
export type Apparel=ReturnType<typeof wardrobe>['local']
