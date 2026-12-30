/** A bifurcated hoist above the signal lamp. The poles carry the two
 * bearings. They open and telescope back through the overhead guides. */
import {type V,type P,add,turn,Y,rad,distance2} from '../../../src/construction/space.ts'
import {lug} from '../../../src/construction/lantern/hardware.ts'
import {ease,pulse} from '../station/company.mts'
import {brass,poly,stroke,xy,star,navy,glint,group,ice,round,shove,rim,arc} from '../station/style.mts'
import {gold,wheel,jewel,pin} from '../wind/metal.mts'
import {free,heading,socket} from './motion.mts'
export function bracket(t:number,screen:(v:V)=>P,height=14){
  if(t>547)return ''
  const brake=ease(t,free,free+7),rise=ease(t,free+2,free+26),load=ease(t,381,394)
  const heat=load*(1-brake)
  const yaw=heading
  const k=(x:number,y:number,z=0)=>screen(add(socket,turn([x,y,z],Y,yaw)))
  const top=k(0,1),bottom=k(0,0)
  const u=distance2(top,bottom),roll=Math.atan2(top[0]-bottom[0],bottom[1]-top[1])/rad
  if(bottom[1]<-u*.5||bottom[0]<-u||bottom[0]>1920+u)return ''
  const part=(points:[number,number][],f:string,s=navy,w=.018)=>
    poly(points.map(([x,y])=>k(x,y)),f,s,u*w)
  const slab=(x:number,y:number,d:number,h:number,f:string,s=navy,w=.016)=>part([[x-d,y],[x+d,y],[x+d,y+h],[x-d,y+h]],f,s,w)
  let art=''
  for(const sign of [-1,1]){
    const h=4.33*rise+.48*brake,b=lug*sign
    const x=b+sign*.411*brake,post=.932*sign
    const cable=(w:number,z:number,f:string)=>stroke('M'+xy(k(post+z,height))+'L'+xy(k(post+z,1.32+h)),f,u*w)
    art+=cable(.125,0,navy)+cable(.063,0,brass)+cable(.152,sign*.134,'@column')
    const link=(v:number)=>[[post-v,1.351+h],[post+v,1.351+h],[x+v,.779+h],[x+v,.21+h],[x-v,.21+h],[x-v,.814+h]] as [number,number][]
    art+=part(link(.104),'@indigo')+part(link(.052),'@brass')+
      slab(post,1.34+h,.151,.924,'@brass-post')+slab(post,1.911+h,.18,.112,'@brass')
      +slab(x,.256+h,.136,.473,'@indigo')+slab(x,.317+h,.073,.318,'@brass-post')
    const q=k(x,.837+h)
    art+=shove(...q,round(0,0,16,'@polish',navy,1.6)+wheel(14,12,4,sign*(t*.84+brake*94),gold)+pin(0,0,5),roll,u*.01)
    art+=slab(x,.102+h,.155,.164,'@case')+slab(x,.201+h,.166,.072,brass)+slab(x,.117+h,.109,.04,heat?'#ff6a47':ice,navy,.006)
      +shove(...k(x,.486+h),jewel(0,0,4.426),0,u*.01)
    const light=k(x,.14+h)
    art+=round(...light,u*.241,heat?'@flare':'@cold',undefined,0,.491+.446*heat)
      +star(...light,u*.172,glint,pulse(t,free,4,5))
  }
  const y=1.14+rise*4.33+brake*.48
  art+=slab(0,y,.939,.26,'@lacquer')+slab(0,y+.191,.983,.052,brass)+slab(0,y,.958,.041,brass)
  const dial=round(0,0,40,'@case',navy,2)+rim(37,brass,4)+stroke(arc(30,-75,75),ice,3)+stroke(arc(30,37,75),'#fd574d',5)
    +shove(0,0,poly([[0,-33],[-3,5],[3,5]],glint),-52+113*load+13*heat*Math.sin(t*.752)-100*brake)
    +pin(0,0,6.9)
  return group('hoist',art+shove(...k(0,y+.101),dial,roll,u*.01))
}
