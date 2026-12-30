import {type V,type P,add,sub,mul,mix,length,dot as dp,cross,clamp,perpendicular,Y} from '../space'
import {safe,type LifeSide} from './cues'
import {type Pen,group,steps} from './ink'
type ShoeInput={job:{seat:string},ama:boolean,pt:(v:V)=>P,get:(n:string)=>V,
  limb:(side:LifeSide,kind:'Leg')=>{c:V,sign:number,along:V}}
import {shell} from './drape'

/** A cobbler's last is a second solid. Orient it with the ankle and
 * three toe targets. Toe splay does not set the thickness of the sole. */
export function last(v:ShoeInput,side:LifeSide){
  const q=v.limb(side,'Leg'),{c,sign}=q
  const big=v.get(side+'Big'),small=v.get(side+'Little'),toe=v.get(side+'Toe')
  const target=mix(toe,mix(big,small),.44)
  const ray=safe(sub(target,c),q.along)
  const direct=perpendicular(ray,mul(sub(small,big),sign))
  const yaw=safe(cross(ray,direct))
  const bias=clamp(.284/length(sub(target,c)),.3,.577)
  const guess=add(mul(ray,Math.sqrt(1-bias*bias)),yaw,bias)
  const up=safe(cross(guess,direct))
  // A toe marker on the outside of a foot is farther back. It can
  // indicate twist in flight, but a supported shoe lies flat below it.
  const floor=Math.min(v.get('leftAnkle')[1],v.get('rightAnkle')[1])
  const planted=(floor< -2.69||v.job.seat!=='none')&&c[1]-floor<.154&&Math.abs(guess[1])<.239&&up[1]>(v.job.seat==='none'?.71:.523)
  const y=planted?Y:up
  const z=planted?perpendicular(y,guess):guess
  const x=cross(y,z)
  const width=clamp(length(sub(small,big))*.5+.064,.187,.26)
  const reach=clamp(dp(sub(target,c),z)+.134,.614,.877)
  const heel=.226+(v.ama?.016:0)
  const base=add(c,y,planted?floor-c[1]-.307:-.307)
  const at=(h:number,u:number,d:number)=>add(add(add(base,z,h),x,width*u),y,d)
  const rim=(h:number,u:number,d:number)=>v.pt(at(h,u,d))
  const tip=at(reach,0,-.063)
  return {x,y,z,c,reach,width,heel,rim,at,tip,base,planted}
}

export function shoe(g:Pen,side:LifeSide){
  const {v,c,area,brush}=g,{z,x,y,rim,reach:L,heel:H}=last(v,side)
  const near=dp(v.eye,z),upper=dp(v.eye,y),visible=dp(v.eye,x)>0?1:-1
  const hull=(s:number,height:number,spread=1,lo=-H,hi=L)=>{
    const t=(hi-lo)/2
    return steps(30,i=>{
      const a=i*Math.PI*2,k=Math.cos(a),u=Math.sin(a)
      return rim(lo+t*(1+Math.sign(k)*Math.pow(Math.abs(k),.644)),s*spread*Math.sign(u)*Math.pow(Math.abs(u),.706)*(.927+.073*k),
        height+.019*Math.max(0,k)**4)
    }).slice(0,-1)
  }
  const sideOf=(lo:number,hi:number,depth=.086)=>{
    const top=hull(1,.005,1.034,lo,hi)
    const bottom=hull(1,-depth,.991,lo,hi)
    return area(shell([...top,...bottom]),c.sole,1.881)
  }
  const heel=sideOf(-H,.096,.103),toe=sideOf(.183,L+.016,.101)
  const welt=sideOf(-H,L+.014,.051)
  const pad=(h:number,a:number,b:number,k:number)=>steps(12,t=>rim(h,a*Math.cos(t*Math.PI*2),b+Math.sin(t*Math.PI*2)*k))
  const middle=hull(1,.058,.981,-H+.005,L)
  const boot=shell([...hull(.989,.012,.988),...middle,...pad(L-.047,.692,.104,.078),...pad(L*.593,.94,.136,.105),
    ...pad(.102,.902,.23,.146),...pad(0,.871,.281,.16),...pad(-H*.617,.823,.229,.129)])
  const leather=(w=0)=>area(boot,c.leather,w,.961)
  let body=''
  const color=c.flat?c.sole:c.ink
  const tip=(t:number)=>rim(L*(.44+.12*Math.cos(Math.PI*t/2)),t*.904,.046+.175*Math.cos(Math.PI*t/2))
  if(c.detail&&upper>-.232&&near>-.715){
    const a=steps(10,t=>tip(2*t-1))
    body+=brush(a,1.523)
    if(c.flat&&upper>.05)body+=brush([rim(L*.59,-.462,.178),rim(L*.721,-.136,.18),rim(L*.926,.241,.151)],2.76,c.shine)
    for(const i of [0,1,2]){
      const z=.13+.062*i,d=.331-.041*i
      const lead=(t:number)=>rim(z+.038*t,t*.53,d-.037*t*t)
      body+=brush([lead(-1),lead(-.23),lead(1)],1.886,color)
      body+=brush([rim(z-.003,.489,d-.02),rim(z+.018,.05,d+.005),rim(z+.057,-.473,d-.062)],1.47,c.flat?c.shine:c.ink)
    }
  }
  if(c.detail&&Math.abs(near)<.898&&upper>-.55){
    const c0=visible
    const p=[rim(-H*.731,c0*.716,.051),rim(.003,c0*.843,.042),rim(L*.518,c0*.95,.061),rim(L*.897,c0*.797,.064)]
    body+=brush(p,1.222,color)
    body+=brush([rim(-H*.561,c0*.736,.281),rim(-H*.31,c0*.789,.168),rim(.112,c0*.936,.101)],1.338,color)
  }
  let tread=''
  if(upper<-.094&&c.detail){
    for(const i of [0,1,2,3,4]){
      const d=L*(.348+.113*i)
      tread+=brush([rim(d,-.686,-.097),rim(d+.029,0,-.099),rim(d,.703,-.097)],1.689,c.flat?c.shine:c.ink)
    }
  }
  const floor=near>0?heel+welt+toe:toe+welt+heel
  return {leather,detail:group(side+'-toe',body),behind:upper>-.041?floor:'',front:upper>-.041?'':floor+tread}
}
