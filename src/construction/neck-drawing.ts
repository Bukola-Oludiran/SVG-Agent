import type {Neck} from './cervical'
import type {Part,Pen} from './board'
import {type V,mix,dot,sub,lerp,range,sample,tau,close} from './space'

export function addBust(p:Part,n:Neck,color:string){
   const bottom=(t:number)=>range(56,i=>{
      const u=tau*i/56
      return n.point([(.714+t*.041)*Math.sin(u),-.006-t*.105,(.335+t*.018)*Math.cos(u)])
   })
   p.skin('neck',[bottom(1),bottom(.53),...n.skin(56)],{color,weight:.94,insideWeight:0,envelope:true})
}
export function neckMarks(p:Part,n:Neck,options:{clothed?:boolean;small?:boolean}={}){
  const branches=[n.left,n.right],world=p.world
  const label=(name:string,q:V)=>p.pin(name,q)
  const {pivot,occiput,notch,c7,throat,nape}=n
  label('atlas',pivot)
  label('occipital-anchor',occiput)
  label('throat',throat)
  label('nape',nape)
  if(n.bust){
    label('notch',notch)
    label('c7',c7)
  }
  const limb=(s:typeof n.left)=>({
      origin:[world(s.sternum),world(s.clavicle)],insertion:world(s.mastoid),
      lengths:[s.sternumLength*p.size,s.clavicleLength*p.size],
      collar:sample(12,s.collar).map(world),shoulder:world(s.acromion),
      path:sample(16,t=>s.scm(t)).map(world),fan:sample(16,t=>s.slope(t)).map(world),
  })
  p.measure('neck-construction',{pivot:world(pivot),seat:n.seat,occiput:world(occiput),c7:world(c7),
     throat:world(throat),nape:world(nape),notch:world(notch),
     left:limb(n.left),right:limb(n.right),axis:sample(12,n.axis).map(world)})
  const map=p.board.options.scaffold==='neck-map'
  const guide=(pts:V[],pen:Pen,weight=1)=>p.guide('rough-map',pts,'forms',pen,weight)
  const dotAt=(q:V,pen:Pen)=>p.dot('rough-mark',p.plot(q),'forms',pen,.0053)
  if(map){
     guide(sample(24,n.axis),'bone',1.1)
     guide([occiput,pivot,mix(n.right.mastoid,n.left.mastoid)],'under',1.42)
     guide([c7,notch],'bone',1.17)
     for(const v of [.207,.545,.789])guide(close(n.ring(v)),'under',1.06)
     dotAt(pivot,'bone')
     for(const q of [occiput,c7,notch])dotAt(q,'accent')
  }
  for(const s of branches){
     label(s.name+'-sternal-head',s.sternum)
     label(s.name+'-clavicular-head',s.clavicle)
     label(s.name+'-neck-insertion',s.mastoid)
     if(n.bust&&p.want('anatomy')){
        p.guide(s.name+'-scm',sample(36,t=>s.scm(t)),'anatomy','muscle',1.2)
        p.guide(s.name+'-clavicular',sample(18,t=>s.scm(t*.635,true)),'anatomy','muscle',1)
        p.guide(s.name+'-trapezius',sample(34,t=>s.slope(t)),'anatomy','accent',1.24)
     }
     const near=dot(p.cam.toEye(world(pivot)),p.vector(sub(s.mastoid,pivot)))>0
     if(map){
       guide(sample(32,s.collar),'bone',1.5)
       guide(sample(32,t=>s.scm(t)),near?'accent':'muscle',near?2.21:1.43)
       guide(sample(20,t=>s.scm(t*.551,true)),near?'accent':'muscle',1.32)
       guide(sample(32,t=>s.slope(t)),near?'bone':'under',near?2.02:1.3)
       for(const q of [s.mastoid,s.sternum,s.clavicle])dotAt(q,near?'accent':'muscle')
       dotAt(s.acromion,'bone')
     }
     if(!p.want('ink')||p.board.capture)continue
     // Draw only selected inner edges, on the same skin. A T overlap
     // retained under the jaw is more informative than a full loop.
     const line=(id:string,ps:V[],weight:number,intensity=.83)=>{
        p.line(s.name+'-'+id,ps,{pen:'crease',weight,load:[.08,intensity,.67,.1],lift:.0024})
     }
     const active=s.sternumLength<=(s.sign>0?n.right:n.left).sternumLength
     const start=options.clothed?.288:active?.159:.23
     line('neck-tendon',sample(34,t=>s.scm(lerp(start,active?.811:.685,t),false,-.024)),
         active?.946:.748,active?1.05:.79)
     if(!options.clothed){
        line('clavicle',sample(34,t=>s.collar(lerp(.035,.685,t))),1.154,.99)
        if(active&&!options.small)line('neck-fork',sample(12,t=>s.scm(lerp(.104,.281,t),true,.012)),.68)
     }
     line('nape-fold',sample(28,t=>s.slope(lerp(.28,.627,t),-.018)),.71)
  }
}

