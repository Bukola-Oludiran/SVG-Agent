import {add,type V,type P,mix,Y,cross,perpendicular} from '../space'

/** Build supports and costume before framing. These points only affect
 * the drawing. Never feed them into a bend, taper or body prediction. */
export function supportFrame(kind:'none'|'chair'|'bench'|'stool',pelvis:V,front:V,ama:boolean,hipRadius:number,floor:number){
  if(kind==='none')return
  const chair=kind==='chair',bench=chair||kind==='bench'
  const z=perpendicular(Y,front),x=cross(Y,z),y=Y
  const seat=add(add(pelvis,z,-.047),Y,ama?-.496:-.417)
  if(floor>=seat[1]-.314)return
  const h=seat[1]-floor
  const width=hipRadius+(ama?.109:.069)
  const w=chair?width*1.228:bench?width*1.673:width*1.13
  const d=bench?.78:w*.809
  const at=(a:number,b:number,j=0)=>add(add(add(seat,x,a*w),y,-j),z,d*b)
  const high=(t:number)=>add(add(at(t,-.641),Y,2.721),z,-.855)
  const lo=(t:number)=>at(t,-.641)
  const rest=add(at(-1.09,.949),Y,1.563)
  const brace=mix(lo(-1.033),high(-1.033),.574)
  const legs=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([i,j])=>{
    const a=i!*(bench?.83:.643),b=j!*(bench?.769:.596)
    const broad=bench?1.019:1.168
    return {end:at(a*broad,b*broad,h),start:at(a,b,.14)}
  })
  const corners=[at(-1,-1),at(1,-1),at(1,1),at(-1,1)]
  const bounds=[...legs.flatMap(t=>[t.start,t.end]),...corners]
  if(chair)bounds.push(rest,brace,high(-.96),high(.96))
  return {chair,bench,seat,x,y,z,at,w,d,high,lo,rest,brace,legs,corners,bounds}
}

/** Allow the ends to separate in space. Reduce the thickness when
 * viewing the fabric along an edge, while retaining the turned hem. */
export function silk(kind:'short'|'sail'|'none',neck:V,chest:{x:V,y:V,z:V},pt:(p:V)=>P){
  if(kind==='none')return []
  const n=add(neck,chest.z,-.2)
  const ux=pt(chest.y)
  return [0,1].map(k=>{
    const reach=(kind==='sail'?1.783:.876)*(k?.79:1)
    const center=(t:number)=>{
      const height=t*(k?-.782:-.376)+.127*Math.sin(1.97*Math.PI*t+(k?.99:.08))
      return pt(add(add(add(n,chest.x,(.046*t+.476*t*t)*(k?-1:1)),chest.y,height),chest.z,-t*reach))
    }
    const a=center(.08),b=center(.98)
    const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.max(.001,Math.hypot(dx,dy))
    const handed=dx*ux[1]-dy*ux[0]>=0?1:-1
    const g=Math.min(1,Math.abs(dx*ux[1]-dy*ux[0])/(l*48))
    const wx=ux[0]*g-handed*(dy/l)*57*(1-g)
    const wy=ux[1]*g+handed*(dx/l)*57*(1-g)
    const point=(t:number,s:number):P=>{
      const [x,y]=center(t)
      return [x+s*wx,y+s*wy]
    }
    const edge=[point(.01,.132),point(.28,.152),point(.63,.149),point(1.03,.128),point(.897,.037),
      point(1,-.161),point(.68,-.13),point(.32,-.143),point(.04,-.102)]
    return {point,edge}
  })
}
