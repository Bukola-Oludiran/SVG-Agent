/** Grip, bearings and stirrup. Sections touch the measured pad angles,
 * even on an oblique camera. Heights are in the bail frame. */
import {type V,O,Z,range,tau,spline,add} from '../space'
import {Pigment as D,pipe,travel,type Drawing,type Place,type Surface} from '../handoff/geometry'
import type {Bearing} from '../handoff/grip'
import {radius} from './grip'

export const lug=.474,link=.693
type Band=[number,number,D?]
export function hardware(seats:Pick<Bearing,'point'>[]=[],place:Place=p=>p){
  const surfaces:Surface[]=[]
  const extra=seats.map(({point:[,y,z]})=>(Math.atan2(z,y)+tau)%tau)
  const angles=range(72,i=>tau*i/72).concat(extra).sort((a,b)=>a-b)
  function turned(name:string,data:Band[],n=24,center=O,along:'x'|'y'|'z'='x'){
    const steps=name==='grip'?angles:range(n,i=>tau*i/n)
    const rows=data.map(([h,r])=>steps.map(a=>{
      const u=r*Math.cos(a),v=r*Math.sin(a)
      return add(center,along==='x'?[h,u,v]:along==='y'?[v,h,u]:[u,v,h])
    }))
    surfaces.push({owner:'key',material:D.Gold,name,bands:data.map(k=>k[2]??D.Gold),rows})
  }
  function bent(name:string,path:V[],r:number,material:D){
    surfaces.push({owner:'key',name,material,rows:pipe(spline(path,4),r,Z,12)})
  }
  turned('grip',[[-.418,radius],[.418,radius]])
  for(const s of [-1,1]){
    const profile:Band[]=[[.382,.065],[.389,.079,D.Patina],[.409,.079],[.416,.094,D.GoldLight],
      [.432,.101],[.459,.11,D.Patina],[.491,.11],[.53,.084,D.GoldLight],[.536,.065,D.Gem],[.565,.052],[.58,.019]]
    turned('bearing',s<0?profile.map(([h,r,d])=>[-h,r,d] as Band).reverse():profile)
    const path:V[]=[[lug*s,-.034,0],[.486*s,-.218,0],[.467*s,-.382,0],[.367*s,-.492,0],[.149*s,-.541,0],[0,-.611,0]]
    bent('bail',path,.041,D.Gold)
    bent('bail rib',path.slice(1).map(p=>add(p,[s*.008,-.004,.036])),.0079,D.GoldLight)
    const a:V=[s*lug,-.02,0]
    turned('cap',[[-.103,.047],[-.087,.066,D.Patina],[.079,.066],[.102,.058,D.Gem],[.124,.038],[.127,.01]],18,a,'z')
  }
  turned('joint',[[-link-.083,.054],[-link-.062,.08,D.Patina],[-link+.017,.082],[-link+.038,.111],
    [-link+.069,.104,D.Gem],[-link+.128,.077],[-link+.163,.038]],32,O,'y')
  const part:Drawing={surfaces,lines:[]}
  return travel(part,place)
}
/** Conservative shell around the brass feet, glass and crown.
 * The decorative ribs fit inside this sweep. */
export function shell(at:Place):Surface{
  const data=[[-.893,.089],[-.815,.238],[-.713,.346],[-.59,.497],[-.131,.61],
    [.2,.61],[.51,.522],[.669,.471],[.732,.298],[.838,.117]]
  return {owner:'key',name:'lantern glass',material:D.Gem,rows:data.map(([y,r])=>
    range(40,i=>at([r!*Math.cos(tau*i/40),y!,r!*Math.sin(tau*i/40)])))}
}
