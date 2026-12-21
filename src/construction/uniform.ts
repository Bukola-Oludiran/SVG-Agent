/** Draft the station uniforms on the actor's own ribs, girdle and pelvis.
 * The same construction generates the examples and refits their clothes. */
import type {ConstructionItem as Item} from './index'
import {figurePose,type Figure} from './pose'
import {torsoModel} from './torso'
import {type V,lerp,add} from './space'
const gold='#cd8741',dark='#292338',wool='#31415c',trim='#f4d99f'
export function dress(f:Figure):Item[]{
 const a=f.id==='sena',m=f.id==='miro',older=f.id==='ama'
 const coat:Item[]=[],pose=figurePose(f),model=torsoModel(pose)
 const at=(pin:string)=>({item:f.id,pin})
 const mount=at('origin')
 const strip=(id:string,points:V[],width=1.38,thickness=0,color=dark)=>{
    coat.push({type:'stroke',id,mount,points,width,thickness,color,steps:4})
 }
 const box=(id:string,pin:string,point:V,size:V,tilt=0,color=gold,round=false)=>{
   coat.push({type:'solid',id,mount:at(pin),at:point,rotate:[0,0,tilt],shape:round?'rounded-box':'box',size,color,facets:16})
 }
 const ring=(id:string,pin:string,q:V,r:number,b=.021,z=.021,rounds=24)=>{
   coat.push({type:'lathe',id,mount:at(pin),at:q,profile:[[r-b,-z],[r,-z],[r,0],[r-.005,z],[r-b,z]],
     loop:true,segments:rounds,weight:1.04,color:gold})
 }
 const disc=(id:string,pin:string,q:V,r:number,color=gold)=>{
   coat.push({type:'lathe',id,mount:at(pin),at:q,profile:[[r*.86,-.024],[r,-.018],[r,.018],[.84*r,.03],[.36*r,.032]],
      seams:[3],segments:20,color,weight:.88})
 }
 const rail=(id:string,fn:(t:number,k:number)=>V,steps=9,count=5,seams:number[]=[],color=wool)=>{
    coat.push({type:'patch',id,mount,rails:Array.from({length:count},(_,j)=>Array.from({length:steps},(_,i)=>fn(i/(steps-1),j/(count-1)))),steps:3,seams,color,weight:1.104})
 }
 const cloth=(y:number,u:number,extra=.021)=>model.at(y,u,1+extra)
 for(const [k,d] of [['left',1],['right',-1]] as const){
    const name=k+'-sleeve'
    const radius=(older?.246:a?.24:.252)*f.build
    coat.push({type:'drape',id:name,fold:m?'spiral':'pinch',radius,endRadius:older?.191:m?.162:.17,
      crown:radius*(older?.873:.946),fullness:older?1.048:m?.996:1.04,color:wool,hem:trim,hemTilt:a?-9:m?4:0,
      bind:{figure:f.id,a:k+'Shoulder',b:k+'Wrist',elbow:k+'Elbow'},
      sockets:[{id:'band',across:.3,along:.155}],combine:[{fold:older?'zigzag':m?'pinch':'spiral',amount:.49,from:.24,to:.922}]})
    if(a){
       // Cap the shoulder with two descending chevrons. A matching
       // diagonal runs from the buttons into the flared lower panel.
       const p=pose.limbs[k].arm.root
       rail(k+'-board',(t,b)=>{
          const x=lerp(d*.315,p[0]+d*.253,t)
          return [x,p[1]+.207+.086*Math.sin(t*Math.PI*.8)+.083*(1-t)-.068*(2*b-1)**2,
             lerp(.043,p[2],t)+(2*b-1)*(.103+.117*t)]
       },7,5,[.154,.856],gold)
       for(let i=0;i<3;i++){
         const level=.628-.145*i,point=cloth(level,d*.071,.074)
         coat.push({type:'solid',id:k+'-rivet-'+i,shape:'ellipsoid',size:[.079,.084,.048],at:point,mount,color:gold,facets:16})
       }
       strip(k+'-facing',Array.from({length:12},(_,i)=>cloth(.258+.064*i,d*(.112+.014*Math.sin(i*.2)),.046)),1.26)
       // Separate coat tails make a long diagonal even in stillness.
       rail(k+'-tail',(t,b)=>{
         const top=cloth(.156,d*(.204+b*.278),.038)
         const flare=.174*Math.sin(Math.PI*t/1.392)
         const fold=.051*Math.sin(12*b)*t
         return [top[0]*(1+flare+.19*t)+d*(.086+.14*(1-b))*t,
           top[1]-t*(1.041+1.601*b+.32*Math.sin(Math.PI*b)),
           top[2]*(1+.27*t)-.312*t-.28*t*t+fold]
       },9,13,[.043,.943])
    }
    if(m){
       // The double straps echo the two arcs joining the listening cups.
       rail(k+'-strap',(t,b)=>cloth(lerp(.185,1.162,t),d*(.061+t*.041+.026*b),.038+.01*Math.sin(b*Math.PI)+.096*t**5),11,4,[.163,.79],gold)
       strip(k+'-seam',Array.from({length:10},(_,i)=>cloth(.187+.078*i,d*.021,.026)),1.04)

    }
    if(older){
       coat.push({type:'drape',id:k+'-trouser',fold:'end',radius:.471,endRadius:.349,
         tuck:{fullness:.811,join:true},fullness:.661,count:5,color:wool,
         bind:{figure:f.id,a:k+'Hip',elbow:k+'Knee',b:k+'Ankle'}})
       // A continuous strap runs over the shoulder to the waist.
       const straps=Array.from({length:5},(_,j)=>{
         const x=j/4-.5,u=.087+.036*x
         return [
            ...[.631,.672,.724,.776,.843,.903,.945].map(h=>cloth(h,d*u,.105+.044*(h-.63))),
            ...[[.414,.03,.352],[.448,.132,.239],[.456,.211,.101],[.455,.223,-.044],[.446,.20,-.168],[.401,.122,-.269]]
              .map(([w,y,z])=>pose.girdle.point([d*(w!+x*.143),y!-.122*x,z!])),
            ...[.95,.855,.712,.58,.417,.305,.183].map(h=>cloth(h,d*(.5-.081-.021*(1-h)-x*.032),.062)),
         ]
       })
       coat.push({type:'patch',id:k+'-strap',mount,rails:straps,seams:[.1,.9],steps:3,color:dark})
       coat.push({type:'solid',id:k+'-stud-strap',shape:'ellipsoid',at:cloth(.665,d*.087,.162),mount,
          size:[.081,.081,.069],facets:12,color:gold})
    }
 }
 if(a){
   box('clasp','buckle',[0,0,.044],[.231,.234,.076],45)
   box('clasp-inlay','buckle',[0,0,.092],[.13,.13,.03],45,dark)
   box('seal','socket-medal',[0,0,.093],[.146,.146,.039],45)
   box('seal-inlay','socket-medal',[0,0,.123],[.073,.073,.027],45,dark)
   coat.push({type:'lathe',id:'high-collar',mount:at('neck-frame'),rotate:[0,94,0],aspect:1.107,
    at:[0,-.066,-.025],profile:[[.222,-.166],[.286,-.164],[.288,-.122],[.33,.048],[.354,.117],[.221,.128]],
    seams:[2],loop:true,segments:40,color:dark})
 }else if(m){
   box('buckle','buckle',[0,0,.047],[.232,.151,.048])
   box('buckle-slot','buckle',[0,0,.075],[.133,.082,.031],0,dark)
   // A tuning fork and its sling sit away from the torso.
   const base=add(cloth(.144,-.129,.106),[0,-.157,.021])
   const tip=(x:number,y:number):V=>add(base,[x-y*.147,y,.164+.124*y])
   strip('fork',[tip(-.107,.611),tip(-.107,.18),tip(-.084,.086),tip(0,.059),tip(.086,.086),tip(.107,.18),tip(.107,.611)],1,.03,gold)
   strip('handle',[tip(0,.058),tip(0,-.359)],1,.042,gold)
   rail('sling',(t,b)=>add(tip(lerp(-.169,.169,t),.202-b*.186),
      [0,0,.056-.077*(2*t-1)**2]),6,4,[.132,.873],dark)
   for(const d of [-1,1]){
     strip('sling-link-'+(d+1),[cloth(.146,-.132+d*.056,.034),add(base,[d*.134,.141,.07]),tip(d*.16,.14)],1,.048,wool)
   }
   ring('cord','socket-pin',[0,0,.021],.063,.016,.009)
   strip('chain',[cloth(.78,-.102,.093),cloth(.594,-.114,.124),cloth(.437,-.122,.304),tip(.101,.514)],1,.008,gold)
   for(let i=0;i<4;i++){
     const q=cloth(.37+.141*i,0,.07)
     coat.push({type:'solid',id:'button-'+i,shape:'ellipsoid',size:[.065,.065,.048],mount,at:q,color:gold,facets:12})
   }
   coat.push({type:'lathe',id:'collar',mount:at('neck-frame'),rotate:[0,99,-4],aspect:1.11,at:[0,-.038,-.014],
     profile:[[.19,-.109],[.272,-.159],[.282,-.124],[.313,-.083],[.272,-.038],[.326,.049],[.38,.148],[.224,.145]],
     seams:[2,4,6],loop:true,segments:32,color:wool})
 }else{
   // A bib, a soft apron and a broad patch pocket. The rounded shape
   // repeats the lenses, winding key, locket and two small ear studs.
   rail('bib',(t,b)=>{
      const v=b*2-1,h=lerp(.2,.756-.101*v*v,t)
      return cloth(h,v*(.151-.043*t),.087+.02*t)
   },11,11,[.025,.954],dark)
   const panel=(t:number,u:number):V=>{
      const a=cloth(.185,.151*u+.078*u**5,.098)
      return [a[0]*(1+.06*Math.sin(3.08*t)-.033*t),a[1]-(1.296-.234*u**4-.075*u*u)*t,a[2]+.025*t+.025*Math.sin(8*u)*t+.065*Math.sin(Math.PI*t)-.176*u**6*t]
   }
   rail('apron',(t,b)=>panel(t,2*b-1),10,17,[.028,.967],wool)
   rail('pocket',(t,b)=>{
      const u=2*b-1
      return add(panel(.334+.461*t-.12*u*u*t,u*.623),[0,0,.061+.063*(1-t)])
   },9,10,[.041,.961],trim)
   for(let i=0;i<3;i++){
      const q=panel(.328,-.468+.148*i)
      strip('tool-'+i,[add(q,[0,-.119,.042]),add(q,[-.015,.026,.084]),add(q,[-.074+.046*i,.188+.011*i,.109])],1,.023,gold)
   }
   // The waistband goes all the way around the body. Set both edges
   // over the apron, then turn them behind the two shoulder straps.
   const band=(b:number,t:number):V=>{
      const d=b<0?-1:1,w=Math.abs(b)
      const front=(u:number)=>add(panel(-.054+.112*t,u*d),[0,0,.052])
      const back=(u:number)=>cloth(.232-.089*t,d*u,.097+.009*Math.sin(t*Math.PI))
      if(w<.5)return front(w*2)
      if(w>=.591)return back(.28+.22*(w-.591)/.409)
      const j=(w-.5)/.091
      const start=front(1),end=back(.28)
      return [lerp(start[0],end[0],j)+.044*d*Math.sin(j*Math.PI),lerp(start[1],end[1],j),lerp(start[2],end[2],j)]
   }
   rail('waist-strap',(t,b)=>band(2*t-1,b),41,4,[.176,.831],gold)
   // Bring the straps under a low yoke. Bend the stitch to the seat.
   rail('yoke',(t,b)=>{
      const u=lerp(.286,.714,t),mid=Math.sin(Math.PI*t)
      const h=lerp(.205,.115-.074*mid,b)
      return cloth(h,u,.090-.063*b)
   },15,4,[.741],wool)
   const keeper=band(-.951,.5)
   coat.push({type:'patch',id:'keeper',mount,steps:3,seams:[.182,.823],color:dark,
      rails:Array.from({length:5},(_,j)=>Array.from({length:7},(_,i)=>{
        const v=2*i/6-1
        return add(keeper,[(j-2)*.032+.022*v,v*.097,.119*v*v-.045+(j-2)*.005])
      }))})

   strip('stitch',Array.from({length:15},(_,i)=>add(panel(.361,(i/7-1)*.617),[0,0,.133])),.865)
   disc('watch','socket-medal',[0,-.077,.146],.151)
   ring('bezel','socket-medal',[0,-.077,.181],.124,.012,.012,32)
   disc('watch-catch','socket-medal',[0,.094,.131],.039)
   disc('winder','buckle',[0,-.01,.113],.117)
   ring('winder-rim','buckle',[0,-.01,.145],.088,.019,.008)
   for(let i=0;i<2;i++){
     const q=add(panel(.328,-.468+.148*i),[-.074+.046*i,.188+.011*i,.109])
     coat.push({type:'lathe',id:'key-loop-'+i,mount,at:q,profile:[[.039,0],[.052,0],[.052,.021],[.039,.021]],segments:20,loop:true,color:gold})
   }
   box('hand-long','socket-medal',[.029,-.056,.194],[.082,.016,.018],39)
   box('hand-short','socket-medal',[-.018,-.058,.19],[.056,.016,.021],-34)
   disc('hub','socket-medal',[0,-.077,.176],.022)
   for(const d of [-1,1]){
     const q=pose.cervical!.at(.224,d*.764,1.071)
     const top=cloth(.954,d*.051,.177)
     strip('chain-'+(d+1),[q,pose.girdle.point([d*.282,.07,.377]),top,cloth(.885,d*.039,.222),cloth(.84,d*.025,.241),cloth(.799,d*.006,.284)],1,.008,gold)
   }
 }
 return coat
}
