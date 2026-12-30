/** Station uniform. Fit pins to the sewn coat in the rib frame.
 * Shoulder boards bridge collar and acromion, clear of the swinging arm.
 * The same geometry is used by the depth, shadow and collision passes. */
import {type V,dot,range,mix,sub,tau,clamp} from '../space'
import {type Stage,move} from './model'
import {type Piece,type View,shell} from './head-depth'
import type {Shell} from './contour'
import {captain} from './company'
import {Dye as D} from './head-paint'

export function insignia(v:Stage,source:Shell,frame:View,camera:(p:V)=>V){
  const file=captain.uniform
  const base=v.get('neck'),b=v.chest
  const local=(p:V):V=>{const d=sub(p,base);return [dot(d,b.x),dot(d,b.y),dot(d,b.z)]}
  const world=(x:number,y:number,z:number)=>move(base,b,x,y,z)
  const pos=source.xyz.map(local),ids=source.faces
  // Read a cross section from the actual front cloth. Raised sleeves
  // outside this facing must never pick up a button.
  function surface(x:number,y:number){
    let k=-Infinity
    for(let i=0;i<ids.length;i+=3){
      const a=pos[ids[i]!]!,q=pos[ids[i+1]!]!,r=pos[ids[i+2]!]!
      if(x>Math.max(a[0],q[0],r[0])||x<Math.min(a[0],q[0],r[0])||
         y>Math.max(a[1],q[1],r[1])||y<Math.min(a[1],q[1],r[1]))continue
      const u=q[0]-a[0],w=r[0]-a[0],h=q[1]-a[1],t=r[1]-a[1],det=u*t-w*h
      if(Math.abs(det)<1e-10)continue
      const l=((x-a[0])*t-(y-a[1])*w)/det,m=((y-a[1])*u-(x-a[0])*h)/det
      if(Math.min(l,m,1-l-m)<-1e-6)continue
      k=Math.max(k,(1-l-m)*a[2]+l*q[2]+m*r[2])
    }
    return k
  }
  const pieces:Piece[]=[]
  function mount(name:string,rows:V[][],dyes:D[],loop=false){
    const n=rows[0]!.length,faces:number[]=[],parts:number[]=[]
    for(let j=0;j<rows.length-1;j++)for(let i=0;i<n-(loop?0:1);i++){
      const u=j*n+i,w=j*n+(i+1)%n
      faces.push(u,w,w+n,u,w+n,u+n)
      parts.push(j,j)
    }
    const piece=shell({xyz:rows.flat(),faces},name,frame,camera)
    piece.surfaces=dyes.map(d=>({name:'work:'+name,paint:String(d)}))
    piece.parts=Uint16Array.from(parts)
    pieces.push(piece)
  }
  function pin(name:string,x:number,y:number,r:number,diamond=false){
    const z=surface(x,y)
    if(!Number.isFinite(z))return
    const slope=(a:number,c:number)=>{
      const f=surface(x+a,y+c),g=surface(x-a,y-c)
      return Number.isFinite(f+g)?clamp((f-g)/(.068),-.75,.75):0
    }
    const dx=slope(.034,0),dy=slope(0,.034)
    const n=diamond?4:20
    const ring=(k:number,depth:number)=>range(n,i=>{
      const u=k*r*Math.sin(tau*i/n),w=k*r*Math.cos(tau*i/n)
      return world(x+u,y+w,z+u*dx+w*dy+depth*r)
    })
    mount(name,[ring(.84,-.52),ring(1,.05),ring(.99,.24),ring(.82,.36),ring(.71,.36),
      ring(.60,.345),ring(.43,.41),ring(.01,.52)],
      [D.Black,D.Recess,D.Metal,D.Crest,D.Trim,D.Metal,diamond?D.Glass:D.Crest],true)
  }
  for(const s of [-1,1]){
    const suffix=s>0?'left':'right'
    for(const [j,[x,d]] of file.buttons.entries())pin('stud-'+suffix+j,s*x,-d,file.buttonRadius)
    const joint=local(v.get(suffix+'Shoulder'))
    const shoulder=Math.abs(joint[0])
    const cap=clamp(.074+v.measure.bicep,.224,.325)
    const inner:V=[s*.279,-.047,.066],outer:V=[s*(shoulder+cap*.672),joint[1]+cap+.025,joint[2]]
    const lace=(u:number,w:number,y:number)=>{
      const center=mix(inner,outer,u)
      const amount=(.112+.094*u)*w
      const bend=.039*Math.sin(u*Math.PI)-.025*w*w-.038*u**7
      return world(center[0]+s*(file.board-.579)*u,center[1]+y+bend,center[2]+amount)
    }
    const bands:[number,number,D][]=[
      [-.83,-.032,D.Trim],[-1,-.01,D.Metal],[-1,.021,D.Crest],[-.939,.036,D.Trim],[-.786,.039,D.Band],
      [-.66,.044,D.Metal],[-.518,.045,D.Trim],[.518,.045,D.Metal],[.66,.044,D.Band],[.786,.039,D.Trim],
      [.939,.036,D.Crest],[1,.021,D.Metal],[1,-.01,D.Trim],[.83,-.032,D.Trim],[-.83,-.032,D.Trim]]
    mount('board-'+suffix,bands.map(([w,y])=>range(21,i=>lace(i/20,w,y))),bands.map(q=>q[2]))
    const welt=[-.91,-.75,0,.75,.91]
    const fold=welt.map(w=>range(17,i=>{
      const u=.037+.922*i/16
      return lace(u,w,-.035-.105*Math.sin(Math.PI*u)**.32*(1-.29*w*w))
    }))
    mount('padding-'+suffix,[range(17,i=>lace(.037+.922*i/16,-.92,0)),...fold,range(17,i=>lace(.037+.922*i/16,.92,0))],Array(6).fill(D.Trim))
    // A returned edge keeps the spun gold visible in profile.
    mount('board-end-'+suffix,[[.984,.046],[1,.041],[1.008,.029],[1.008,-.024],[.964,-.035]].map(([u,y])=>
      range(15,i=>lace(u!,i/7-1,y!))),[D.Crest,D.Metal,D.Metal,D.Trim])
  }
  pin('signal',0,-.736,.123,true)
  return pieces
}
