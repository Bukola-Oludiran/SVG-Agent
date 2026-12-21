import type {Part} from './board'
import {ellipsoid} from './forms'
import {type Pose,type Side} from './pose'
import type {LimbSection} from './limb-section'
import {axilla} from './axilla'
import {lerp,sample,range,add,mix} from './space'
export function drawAxilla(p:Part,pose:Pose,side:Side,segment:LimbSection,color:string,sleeve=false){
   const a=axilla(pose,side,segment)
   const {s,active:k,edge}=a
   const step=p.board.options.scaffold
   const front=sample(22,t=>edge(t)),rear=sample(22,t=>edge(t,false))
   p.pin('axilla',a.pit)
   p.pin('pec-insertion',a.pec)
   p.pin('lat-insertion',a.lat)
   p.measure('axillary-folds',{spread:a.elevation,open:k,front:front.map(p.world),back:rear.map(p.world),
      hollow:sample(22,a.sideLine).map(p.world),
      crests:[true,false].map(bank=>sample(22,t=>a.crest(t,bank)).map(p.world))})
   const core=add(mix(a.root,pose.girdle.at,.192),pose.girdle.vector([0,-.044,0]))
   const mass=segment.high(.16)
   const related=['trunk',side+'-girdle',...['limb','axilla','capsule','deltoid'].map(n=>side+'-arm-'+n)]
   const finish={color,weight:.99,crease:136,insideWeight:0,envelope:true,related}
   ellipsoid(p,'capsule',core,[.248*s.build,.218*s.build,.201*s.build],finish,pose.angles.chest,16)
   const shell=a.cover()
   p.skin('deltoid',shell,finish)
   p.pin('deltoid-tip',a.insertion)
   p.measure('deltoid-form',{origin:[a.collar,a.acromion,a.ridge].map(p.world),width:mass.width*p.size,
      front:sample(16,t=>a.cheek(t)).map(p.world),rear:sample(16,t=>a.cheek(t,true)).map(p.world)})
   if(s.finish!=='masses'&&s.garment==='study'){
      for(const back of [false,true]){
         p.line(back?'rear-insertion':'front-insertion',sample(28,t=>a.seam(t,back)),{
            pen:'crease',weight:.93,lift:.0043,load:[.012,.36,.94,.976,.46,.19,.014]})
         const path=sample(23,t=>a.cheek(lerp(.178,.908,t),back))
         p.line(back?'rear-delt':'front-delt',path,{pen:'crease',weight:1.19,lift:.0071,load:[.03,.54,.76,.59,1.13,1.22,.04]})
      }
   }
   if(step==='figure-map'){
      const shell=segment.high(.31)
      for(const turn of [-.25,0,.25]){
         const arc=sample(20,t=>a.deltoid(t,turn))
         p.guide('rough-map',arc,'forms',turn?'under':'bone',1.35)
      }
      p.guide('rough-map',[a.collar,a.acromion,a.ridge],'forms','bone',1.41)
      if(k>.023)p.guide('rough-map',front,'forms','muscle',1.46)
      p.guide('rough-map',[a.root,shell.center],'forms','bone',1.75)
   }
   if(step==='shoulder-map'||step==='arm-map'){
       for(const v of [-.24,0,.24])
           p.guide('rough-map',sample(20,t=>a.deltoid(t,v)),'forms',v?'bone':'accent',1.54)
       for(const rear of [false,true]){
           p.guide('rough-map',sample(24,t=>a.seam(t,rear)),'forms','bone',1.43)
           p.guide('rough-map',sample(24,t=>a.roof(t,rear)),'forms','muscle',1.29)
       }
       p.guide('rough-map',[a.collar,a.acromion,a.ridge],'forms','accent',1.42)
   }
   if(k>.023){
      if(sleeve){
        const cloth=sample(18,t=>range(32,i=>a.gusset(t,i/32)))
        p.skin('axilla',cloth,finish)
        p.pin('sleeve-gusset',a.gusset(.5,0))
        for(const d of [1,-1]){
           const seam=sample(24,t=>a.gusset(lerp(.134,.68,t),d*(.193-.097*t+.038*Math.sin(t*Math.PI))))
           p.line('armhole',seam,{pen:'crease',weight:1.17,lift:.005,load:[.024,.71,1,.43,.013]})
           p.guide('gusset',seam,'forms','muscle',1.19)
        }
        p.measure('gusset',{fabric:color,open:a.elevation,
           seam:sample(20,t=>a.gusset(t,0)).map(p.world)})
      }else p.skin('axilla',a.skin(),finish)
      if(s.finish!=='masses'&&s.garment==='study'){
        const stroke=(forward:boolean)=>{
           const path=sample(29,t=>edge(lerp(.115,.926,t),forward))
           p.line(forward?'front-fold':'rear-fold',path,{pen:'crease',weight:1.34*k,lift:.006,
              load:[.02,.58,1,1.43,1.24,.61,.12,.03]})
        }
        stroke(true)
        stroke(false)
        if(a.opening>.027){
          p.line('lat-turn',sample(28,t=>a.latTurn(lerp(.215,.832,t))),{pen:'crease',weight:1.29*a.opening,lift:.0069,
               load:[.012,.341,.84,1.18,.961,.498,.04]})
          p.line('pec-turn',sample(23,t=>a.pecTurn(lerp(.445,.817,t))),{pen:'crease',weight:.944*a.opening,lift:.0068,
               load:[.025,.47,.81,.74,.31,.03]})
        }
      }
   }
   if(step==='shoulder-map'||step==='arm-map'){
      p.guide('rough-map',front,'forms','accent',2)
      p.guide('rough-map',rear,'forms','muscle',2)
      if(k>.023){

         for(const arc of [a.pecTurn,a.latTurn])p.guide('rough-map',sample(22,arc),'forms','muscle',1.29)
         p.guide('rough-map',sample(22,a.sideLine),'forms','bone',1.24)
         p.guide('rough-map',sample(20,u=>a.at(.5,lerp(-.218,.218,u))),'forms','under',1.3)
      }
   }
   return {...a,shell}
}
