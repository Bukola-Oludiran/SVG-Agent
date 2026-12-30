import {type V,type P,lerp} from '../../../src/construction/space.ts'
import {bell,eye,vent} from '../../../src/construction/keeper/leviathan.ts'
import {keeperTime} from '../../../src/construction/keeper/ratchet.ts'
import {animal} from './hull.mts'
import {type Frame,type Shot} from './timeline.mts'
import {beat,pulse,ease,matrix2} from './paper.mts'
export const giants=(id:Shot)=>['reveal','roofs','jam','flight','unlock','eye','fountain','morning'].includes(id)
export function voyage(f:Frame){
  const {t,d,u,i,j,id}=f,k=beat(t),w=animal(t,d.tide,d.yaw),time=keeperTime(t)
  const [bx,by]=w.v.pt(bell),[ex,ey]=w.v.pt(eye),[ax,ay]=w.v.pt(vent)
  type ShotScale=[x:number,y:number,scale:number]
  const e=ease(t,i-6,j+9),slide=(x:number,y:number)=>lerp(x,y,e)
  function frame():ShotScale{
    if(id==='roofs'){
      const z=slide(3.56,2.58)
      return [k([149,2469],[181,1611],[221,465]),z*k([151,483],[186,513],[211,394])+22,z]
    }
    if(id==='reveal'){
      return [slide(719,822),slide(378,454)+12*Math.sin(u*5.27),slide(1.067,.784)]
    }
    if(id==='jam'||id==='unlock'){
      const h=id==='jam'?k([307,0],[328,.84],[336,.93],[348,.62],[366,1],[380,.79],[390,.83]):
        k([739,.39],[755,.862],[767,1],[782,.719],[800,-.489])
      const pickup=pulse(t,334,5,10)+pulse(t,370,5,12)+pulse(t,766,5,11)
      const move=ease(t,769,800)
      const z=3.717+h*.521
      return [677-29*h+264*move+10*pickup-bx*z,607+35*h-97*move+7*pickup-by*z,z]
    }
    if(id==='flight'){
      const z=k([673,3.511],[692,2.642],[711,2.371],[726,3.132],[738,4.335])
      return [k([673,-986],[691,214],[708,809],[721,831],[738,704])-bx*z,
        k([673,1676],[695,1238],[715,718],[734,682],[738,665])-by*z,z]
    }
    if(id==='eye'){
      const z=slide(12.221,8.199)
      return [slide(924,1107)-ex*z,slide(537,512)-ey*z,z]
    }
    if(id==='fountain'){
      const z=slide(2.483,1.681)
      return [slide(1207,1318)-ax*z,k([867,653],[885,821],[918,698],[937,629])-ay*z,z]
    }
    return [slide(1068,1301),k([1003,470],[1034,444],[1068,438],[1080,464]),slide(.91,.765)]
  }
  const [x,y,z]=frame()
  const local=([a,b]:P):P=>[x+a*z,y+b*z]
  const project=(p:V)=>local(w.v.pt(p))
  const place=(art:string)=>'<g data-part="sky-traveller" transform="'+matrix2([z,0,0,z,x,y])+'">'+art+'</g>'
  return {w,x,y,z,local,project,place,time,hour:project(bell),spark:project(time.spark),vent:project(vent),eye:project(eye)}
}
export type Voyage=ReturnType<typeof voyage>
