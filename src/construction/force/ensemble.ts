/** Location exercise. Two actors share a floor. The secondary group is
 * a single contour with a repeated head rhythm. */
import type {StudyExample} from '../studies'
import type {ConstructionItem} from '../index'
import {type V,range,tau} from '../space'

export function encounter(crowd=false):StudyExample{
  const items:ConstructionItem[]=[]
  const line=(name:string,points:V[],width:number,closed=false)=>{
    items.push({id:name+'-'+items.length,type:'stroke',pen:'under',points,closed,width,
      ...(!closed?{load:[.15,1,.76,.27]}:{})})
  }
  if(crowd){
    for(const sign of [-1,1]){
      const at=(x:number,y:number,z=0):V=>[sign*x,y,-2.5+z]
      const group:V[]=[]
      const heights=sign>0?[1.68,2.37,2.74]:[2.59,2.25,1.46]
      for(const [i,y] of heights.entries()){
        const x=3.66+i*1.112
        line('bystander',range(16,n=>at(x-.12+.415*Math.cos(tau*n/16),y+.55*Math.sin(tau*n/16))),1.16,true)
        line('sight',[at(x-.495,y-.053),at(x-.181,y-.092),at(x+.26,y)],.865)
        group.push(at(x-.603,y-.985),at(x-.321,y-.534),at(x+.125,y-.563),at(x+.553,y-.994))
        line('turn',[at(x-.37,y-.722),at(x-.063,.212),at(x-.393,-1.411),at(x-.346,-3.533)],.946)
      }
      line('cluster',[at(3.115,-3.578),at(3.067,-1.526),at(3.061,.27),...group,at(6.484,-1.1),at(6.264,-3.59)],1.73)
    }
  }
  const a:ConstructionItem={type:'figure',id:'caller',at:[-1.84,-.07,0],heads:7,rotate:[52,0,0],
    physique:{template:'female'},hipTilt:5,ribTilt:-6,twist:8,forward:7,head:[19,-3,1],
    leftArm:{reach:{target:[.41,1.643,1.42],pole:[.815,.431,.251]}},
    rightArm:{bend:25,swing:4},face:{hair:'coils'},garment:'tunic',
    leftLeg:{stance:7,bend:18},rightLeg:{stance:5,bend:7},rhythm:{path:'left-to-right'}}
  const b:ConstructionItem={type:'figure',id:'listener',at:[1.87,.108,-.53],heads:7.46,rotate:[-56,0,0],
    physique:{template:'male'},forward:12,hipTilt:-6,ribTilt:7,twist:-9,head:[-12,-11,9],garment:'unitard',
    rightArm:{reach:{target:[-.284,1.18,.927],pole:[-.99,-.032,.181]}},leftArm:{spread:12,bend:24},
    rightLeg:{stance:8,bend:6},leftLeg:{stance:4,bend:18},rhythm:{path:'right-bow'}}
  items.push(a,b)
  return {title:crowd?'The message · leave an opening in a crowd':'The message · call and response',
    family:'Location gesture',plan:{camera:{projection:'orthographic',span:crowd?13.97:8.65,azimuth:2,elevation:4},
      medium:'digital',layers:['ink'],weight:1.55,items}}
}
