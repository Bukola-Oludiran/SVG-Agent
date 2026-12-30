/** Follow the elbow with the loose cloth and the hand with the cuff.
 * The wrist section turns into the palm. The forearm bones stay rigid. */
import {sub,add,mix,mul,clamp,turn,cross,dot,norm,perpendicular,range,tau,rad,sample} from '../space'
import {type Drawing,Pigment as D} from './geometry'
import {emboss} from './details'
import type {Reach} from './reach'
type Station=[number,number,number,D]
export function sleeve(r:Reach,followElbow=false,tuckPuff=false):Drawing{
  const {chain:{a,b,c,thin,thick},seat:{actor,frame}}=r,ama=actor==='ama'
  const d=norm(sub(c,b)),f=norm(sub(b,a))
  const wrist=perpendicular(d,frame.x)
  const near=perpendicular(d,cross(d,f))
  // Resolve the radial and ulnar sides without flipping the ellipse.
  // For a hand that pronates through a half turn, keep the reference
  // on the thumb side of the elbow. The nearest ellipse can flip by 180°.
  const rest=followElbow?perpendicular(d,mul(f,r.side==='right'?-1:1)):dot(near,wrist)<0?turn(near,d,180):near
  const twist=Math.atan2(dot(d,cross(rest,wrist)),dot(rest,wrist))/rad
  const shape:Drawing={surfaces:[],lines:[]}
  const band=(name:string,stations:Station[],ease=0)=>{
    const rows=stations.map(([t,w,h],i)=>{
      // Hide the inside of the puff under the fitted sleeve on a deep
      // flexion. Sew the ink to those same rings after they are shaped.
      const tuck=tuckPuff&&name==='bishop'?([.54,.617,.872][i]??1):1
      w*=tuck;h*=tuck
      const u=clamp((t-.03)/.944)
      const center=mix(b,c,t)
      const n=norm(mix(d,frame.y,clamp((t-.81)*5)))
      const x=perpendicular(n,turn(rest,d,twist*u*(1.55-.55*u)))
      const z=cross(x,n)
      const loose=ease*Math.sin(Math.PI*clamp(t/.6))
      return range(48,i=>{
        const a=i*tau/48
        const s=1+loose*(.63*Math.cos(a*4-2.1*t)+.37*Math.sin(a*7+t))
        return add(add(center,x,Math.cos(a)*w*s),z,Math.sin(a)*h*s)
      })
    })
    const bands=stations.map(a=>a[3])
    shape.surfaces.push({owner:actor,name,material:bands[0]!,bands,rows})
  }
  const skin=ama?D.Skin:D.Glove
  band('forearm',[
    [.031,thick*.92,thick*.93,skin],[.20,thick*1.045,thick*1.024,skin],
    [.34,thick*1.072,thick,skin],[.49,thick,thick*.945,skin],
    [.738,thin*1.14,thin*.96,skin],[.846,thin*1.052,thin*.84,skin],
    [.917,thin*1.025,thin*.769,skin],[.984,ama?.121:.111,ama?.083:.074,skin],
    [1.034,ama?.104:.096,ama?.058:.056,skin]
  ])
  if(actor==='sena'){
    band('jacket',[
      [-.088,.145,.147,D.Cloth],[-.054,.199,.209,D.Cloth],[.014,.228,.226,D.Cloth],
      [.092,.239,.233,D.Cloth],[.316,.222,.216,D.Cloth],[.50,.207,.201,D.Cloth],
      [.668,.193,.177,D.Cloth],[.725,.178,.159,D.Dark]
    ],.048)
    band('gauntlet',[
      [.68,.168,.149,D.Leather],[.65,.207,.193,D.Gold],[.681,.206,.195,D.Cuff],
      [.701,.20,.187,D.Gold],[.72,.199,.187,D.Leather],[.763,.193,.182,D.GoldLight],
      [.78,.193,.179,D.Cuff],[.865,.183,.164,D.Gold],[.881,.181,.162,D.Leather],
      [.904,.178,.161,D.GoldLight],[.934,.179,.16,D.Leather],[.945,.106,.084,D.Glove]
    ])
  }else if(ama){
    band('bishop',[
      [-.106,.161,.155,D.Velvet],[-.05,.223,.219,D.Velvet],[.064,.259,.246,D.Velvet],
      [.23,.283,.273,D.Velvet],[.319,.286,.27,D.Velvet],[.394,.256,.244,D.Velvet],
      [.452,.206,.197,D.Dark],[.456,.213,.205,D.Binding],[.47,.218,.209,D.Lining],
      [.517,.215,.208,D.Lining],[.54,.209,.202,D.Gold],[.559,.201,.196,D.Velvet],
      [.569,.19,.187,D.Dark],[.552,.146,.131,D.Dark]
    ],.08)
    band('bangle',[
      [.754,.119,.096,D.Gold],[.741,.159,.132,D.Gold],[.754,.17,.139,D.Velvet],
      [.766,.17,.139,D.Gold],[.773,.169,.139,D.Gem],[.811,.164,.134,D.Gold],
      [.821,.164,.136,D.GoldLight],[.83,.155,.127,D.Gold],[.822,.113,.09,D.Dark]
    ])
  }else{
    band('jacket',[
      [-.094,.141,.14,D.Cloth],[-.037,.206,.204,D.Cloth],[.061,.224,.23,D.Cloth],
      [.231,.215,.217,D.Cloth],[.276,.214,.22,D.Cloth],[.344,.185,.199,D.Dark],
      [.371,.177,.18,D.Dark]
    ],.043)
    band('gauntlet',[
      [.371,.174,.173,D.Gold],[.335,.236,.248,D.Gold],[.359,.24,.241,D.Leather],
      [.395,.222,.217,D.Cuff],[.46,.215,.205,D.GoldLight],[.47,.211,.203,D.Dark],
      [.488,.198,.196,D.Glove],[.658,.157,.148,D.Glove],[.816,.134,.114,D.Glove],
      [.846,.127,.11,D.Leather],[.861,.135,.114,D.Gold],[.878,.136,.116,D.Leather],
      [.92,.131,.107,D.Gold],[.936,.13,.106,D.Glove],[.944,.104,.082,D.Glove]
    ])
  }
  const edge=(name:string)=>{
    const q=shape.surfaces.find(s=>s.name===name)!
    return (u:number,v:number)=>emboss(q.rows,u,v,.00031)
  }
  const pen=(at:ReturnType<typeof edge>,u:number,a:number,b:number,width:number,colour:string,n=37)=>{
    const points=sample(n,t=>at(u,a+(b-a)*t))
    shape.lines.push({points,width,colour})
  }
  const repeat=(n:number,at:ReturnType<typeof edge>,seam:(t:number)=>[number,number],width:number,colour:string)=>{
    for(let i=0;i<n;i++){
      const points=sample(30,t=>{
        const [u,v]=seam(t);return at(u,v+i/n)
      })
      shape.lines.push({points,width,colour})
    }
  }
  if(actor==='sena'){
    const braid=edge('gauntlet')
    for(const u of [2,4,6,7,10])pen(braid,u,0,1,.234,'#27142a',130)
    repeat(9,braid,t=>[7.66+.41*Math.cos(t*tau),.054+.026*Math.sin(t*tau)],.394,'#ffd67a')
    repeat(7,edge('jacket'),t=>[4.09-2.14*t,.104+.018*Math.sin(t*Math.PI)],.266,'#24233e')
  }else if(ama){
    const arm=edge('forearm'),puff=edge('bishop'),bracelet=edge('bangle')
    pen(arm,6.81,.068,.367,.26,'#742638')
    pen(arm,6.19,.178,.388,.155,'#602436')
    repeat(7,puff,t=>[4.86-2.88*t,.13+.027*t-.012*Math.sin(Math.PI*t)],.273,'#12415c')
    repeat(7,puff,t=>[4.66-2.25*t,.125+.027*t-.012*Math.sin(Math.PI*t)],.436,'#35989e')
    for(const u of [5.97,7,9.18,11])pen(puff,u,0,1,.244,'#551c33',192)
    pen(puff,8.837,0,1,.313,'#c4704b',196)
    for(const side of [-1,1]){
      repeat(12,bracelet,t=>[4.5+side*.49*Math.sin(Math.PI*t),t/12],.316,'#ffe095')
    }
    repeat(12,bracelet,t=>[4.31+t*.36,1/24],.559,'#fff3b3')
    pen(bracelet,4,0,1,.205,'#451f32',160)
    pen(bracelet,5,0,1,.205,'#451f32',160)
  }else{
    const rim=edge('gauntlet'),jacket=edge('jacket')
    for(const u of [2,3,4,5,6,10.85,12])pen(rim,u,0,1,.225,'#27142a',165)
    repeat(7,rim,t=>[3.5+.32*Math.cos(t*tau),.063+.018*Math.sin(t*tau)],.276,'#e88942')
    repeat(7,rim,t=>[3.347+.246*t,.063],.523,'#ffe19b')
    repeat(6,rim,t=>[6.036+t*2.411,.024+.023*Math.sin(t*Math.PI)],.306,'#211424')
    repeat(6,rim,t=>[6.084+t*1.919,.031+.023*Math.sin(t*.818*Math.PI)],.204,'#ca785e')
    repeat(6,jacket,t=>[3.322-1.737*t,.138+.01*Math.sin(Math.PI*t)],.272,'#912036')
    repeat(6,jacket,t=>[3.01-1.16*t,.144+.01*Math.sin(Math.PI*t)],.334,'#ff7140')
  }
  return shape
}
