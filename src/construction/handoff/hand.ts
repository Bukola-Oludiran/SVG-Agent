/** The working hand uses the existing thumb opposition and finger chains.
 * A contact modifies soft pads only. Wrist placement and bone lengths
 * are available separately for reach and motion checks. */
import {type V,add,mix,range,tau,turn,Z} from '../space'
import {digitGeometry,thumbGeometry,handSkeleton,handStyle} from '../extremities'
import {signPow} from '../forms'
import {handSize} from '../life/company'
import {move,type Basis} from '../life/model'
import {Pigment as P,axes,change,type Drawing,type Surface} from './geometry'

export type Character=import('../life/company').PlayerId
export type Joint=[number,number,number,number]
export type HandSpec={
  side:'left'|'right',size:number,thumb:Joint,fingers:[Joint,Joint,Joint,Joint],cup:number,
  wrist:V,basis:Basis,tension?:number
}
export function handPose(actor:Character):HandSpec{
  if(actor==='oru')return {side:'right',size:.798,cup:.28,wrist:[-.351-.565,-.314,-.072],
    basis:change(axes(47.529,37.419,-147.743),p=>turn(p,Z,26)),
    thumb:[58.194,48.052,17.773,11.484],fingers:[
      [-1.871,42.881,78.435,24.93],[1,61,82,43],[3,70,86,45],[9,74,88,42]
    ]}
  const size=handSize(actor),ratio=size/.875
  return {side:'left',size,cup:.42,wrist:[.19+(.514-.19)*ratio,.01*ratio,-.41*ratio],
    basis:axes(129.8,-20.37,8.538),thumb:[80.61,31.53,19.53,16.58],
    fingers:[[8,42,27,25],[-2,38,42,26],[2,28,23,24],[-8,10,29,32]]}
}
function palmRows(sign:number,cup:number,tension?:number){
  const n=tension===undefined?32:96
  const section=(y:number,r:number,d:number,web:number)=>range(n,i=>{
    const a=tau*i/n,x=signPow(Math.cos(a),.72),z=signPow(Math.sin(a),.76)
    const arch=.04*(x-.16*sign)**2-.02+cup*.044*x*x
    // Four extensor paths fan out from the wrist towards their own
    // metacarpal heads. The palm and its contact pads stay unchanged.
    let relief=0
    if(tension!==undefined&&z<0&&y>.01){
      const ridge=(x:number)=>Math.exp(-x*x)
      const fan=.41+1.19*y
      for(const [j,knuckle] of [.153,.048,-.06,-.155].entries()){
        const dx=x*r-sign*knuckle*fan
        const u=(y-(j===3?.405:.444))/.066
        const head=.012*ridge(dx/.047)*ridge(u)
        const tendon=(.0036+tension*.0047)*ridge(dx/.024)*ridge((y-.3)/.192)
        relief+=(head+tendon)*Math.min(1,-z*1.39)
      }
    }
    return [x*r,y-web*(x-.22*sign)**2+.7*web*z,arch+d*z-relief] as V
  })
  return [section(-.078,.139,.074,0),section(.005,.139,.077,0),section(.073,.15,.084,.004),
    section(.192,.179,.091,.008),section(.295,.203,.087,.011),section(.37,.211,.083,.019),
    section(.44,.212,.08,.024),section(.479,.20,.069,.025),section(.504,.175,.048,.026)]
}
export function articulate(actor:Character,s:HandSpec){
  const {size,wrist,basis,side,thumb,cup}=s
  const style=handStyle.parse({side,cup,thumb,bends:s.fingers.map(b=>b.slice(1))})
  const q=handSkeleton(style,undefined,false,s.fingers.map(f=>f[0]) as Joint)
  const local=(v:V)=>move(wrist,basis,v[0]*size,v[1]*size,v[2]*size)
  const surfaces:Surface[]=[]
  const coating=actor==='ama'?P.Skin:P.Glove
  function skin(name:string,rows:V[][],open=false){
    const obj:Surface={owner:actor,name,material:coating,rows:rows.map(r=>r.map(local)),open}
    surfaces.push(obj)
    return obj
  }
  const palm=skin('palm',palmRows(q.sign,cup,s.tension))
  const root=q.thumb.root,arc=q.fingers[0]!.joints[0]!
  const web=skin('web',range(11,i=>{
    const t=i/10,a=mix(root,q.thumb.joints[0]!,t),b=mix([.115*q.sign,.212,0],arc,t)
    return range(11,j=>{
      const u=j/10,v=Math.sin(u*Math.PI)
      return add(mix(a,b,u),[q.sign*.034*v,-.061*v*t,.043*Math.sin(t*Math.PI)])
    })
  }),true)
  const {thenar,hint}=thumbGeometry(q.thumb,q.sign,style,false)
  const heel=skin('thenar',thenar)
  const digits=[{id:'thumb',joints:q.thumb.joints,lateral:hint,r:.066},...q.fingers].map(k=>{
    const {id,joints,lateral,r}=k
    const geo=digitGeometry(joints,lateral,r,false,false)
    const pad=skin(id,geo.skin)
    return {id,joints:(id==='thumb'?[root,...joints]:joints).map(local),pad,hinges:geo.hinges}
  })
  const drawing:Drawing={surfaces,lines:[]}
  return {actor,style,local,digits,palm,web,heel,spec:s,drawing}
}
export type WorkingHand=ReturnType<typeof articulate>
