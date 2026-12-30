/** Spent sparks stay in space as the camera overtakes them. First
 * light on each plate is a result of the bird passing the same mark. */
import {range,add,tau,dot} from '../../../src/construction/space.ts'
import {ease} from '../../../src/construction/winding/spring.ts'
import {stroke,path,shove,star,round,oval,group,repeat,stream,milk,rect,linear,radial} from '../wind/ink.mts'
import {gleam} from '../wind/air.mts'
import {type Race,type Action} from './score.mts'
import {type Set,visible} from './perspective.mts'
import {foam,pear} from './sky.mts'
import {runBird} from './flight.mts'
export const glowDefs=()=>radial('rim-night',[[0,'#040b22',0],[.58,'#071032',0],[.762,'#090c29',.117],[1,'#080522',.603]],.5,.5,.707)
  +linear('sprint',[[0,'#75d5ff',0],[.26,'#4db6ff',.498],[.78,'#efa453',.372],[1,'#b93f52',0]],1,0)
const flash=(w:number,d:number,...times:number[])=>Math.max(...times.map(t=>Math.exp(-(((w-t)/d)**2))))
export function wake(s:Race,g:Set,trail=runBird){
  const {w,frame:{id}}=s
  if(['look','boots','above'].includes(id))return ''
  const rear=id==='ascent'||id==='gate',skim=id==='skim'
  const span=rear?24:skim?11.6:14.6
  const bright=flash(w,17,81,137,248,371,425,495,545,655,693,717)
  const intensity=rear?.969:skim?.834:.835
  const notes=range(26,i=>trail(w-i*span/25))
  function ribbon(index:number){
    const col=index?foam:pear
    const cs=notes.map(({q,point},i)=>{
      const f=i/25
      const p=point.world(q.pos(28,-9,.7))
      const x=Math.sin(f*7.213-w*.217)
      const y=Math.cos(f*9.02-w*.16)
      const size=f*(index?-.337:.316)
      return add(p,point.vector([x*size,y*size-.572*f*f,0]))
    })
    let art=''
    for(let j=1;j<cs.length;j++){
      const a=cs[j-1]!,b=cs[j]!,k=g.scale(b),u=1-j/cs.length
      const w=(.0078+.006*bright)*k
      art+=g.line([a,b],col,w*6.82,u*.126)+g.line([a,b],col,w*1.136,u*.868)
    }
    return art
  }
  const sparks=notes.map(({q,point},j)=>{
    const r=stream(Math.floor(6564+j*94))
    const f=j/(notes.length-1)
    const p=point.world(q.pos(24,-6,0))
    const halo=g.hung('air',p,()=>round(0,0,56,'@glacier',undefined,0,.216*(1-f)**2),1)
    return halo+repeat(4,i=>{
      const phase=w*(.21+.063*i)+r()*tau
      const d=(.112+.79*r())*(f+.123)
      const a=add(p,point.vector([d*Math.sin(phase),d*Math.cos(phase)-.436*f,-r()*.554]))
      const [x,y]=g.screen(a),k=g.scale(a)
      if(!visible([x,y],k*.493))return ''
      const size=k*(.009+r()*.023)
      const light=i%2?foam:pear,opacity=Math.sin(f*Math.PI)**.573*(.567+.424*Math.sin(phase)**2)
      return round(x,y,size*8,i%2?'@glacier':'@helios',undefined,0,opacity*.721)
        +((i+j)%6===2?star(x,y,size*3.25,light,opacity):round(x,y,size,light,undefined,0,opacity))
    })
  }).join('')
  const {point}=s.bird
  const n=g.scale(point.p),[x,y]=g.screen(point.p)
  const glow=visible([x,y],2*n)?round(x,y,n*1.948,rear?'@helios':'@glacier',undefined,0,rear?.92:.432+.18*bright)
    +round(x,y,n*1.25,'@glacier',undefined,0,rear?.921:.252):''
  return group('flight-path',glow+ribbon(0)+ribbon(1)+sparks,'',intensity)
}
function mica(s:Race){
  const {w,frame:{id,s:z,angle}}=s
  const cold=['gate','stones','ascent'].includes(id)
  const face=id==='look'||id==='above'
  const r=stream(7603)
  const bursts=repeat(cold?174:face?44:83,j=>{
    const seed=r()*tau,q=.123+r()*.961,depth=.32+1.36*r()
    const dx=angle*.761+z*(2.56+9.01*depth)
    const x=(r()*2533+dx+19046)%2533-306+29*Math.sin(seed+w*.035)
    const y=(r()*1600-w*(cold?7.81:1.58)*depth+21852)%1600-197
    const radius=(1.11+1.93*q)*depth,hot=cold?j%3===1:j%4!==2
    const shine=(.324+.546*Math.cos(seed+w*.096)**2)*q
    const color=hot?pear:foam,alpha=face?.711:.932
    if(!visible([x,y],56))return ''
    return round(x,y,radius*8.21,hot?'@helios':'@glacier',undefined,0,shine*alpha*.748)
      +(j%7?round(x,y,radius*.722,color,undefined,0,alpha*shine):star(x,y,radius*2.387,color,alpha*shine))
  })
  return group('motes',bursts)
}
function glints(s:Race){
  const {w,bird,a}=s
  const {plate,q}=bird
  const back=s.frame.id==='gate'||s.frame.id==='ascent'
  const pulse=flash(w,4.271,85,113,138,219,246,269,364,389,417,448,477,507,538,638,661,685,715)
  const at=plate.flat(back?q.here:q.brooch)
  const n=plate.scale
  const heart=gleam(at,.177+.794*pulse,n*(back?14.79:9.178),19+w*1.323,true)
  const socket=a.actor.grip
  const dotBack=dot(socket.basis.z,a.plate.view.eye)
  const gem=a.plate.project(socket.at([-.309,.039,dotBack>0?.078:-.078]))
  const key=gleam(gem,flash(w,5.871,97,141,291,315,337,380,412,465,564,602,613,633,695)*ease(Math.abs(dotBack),.151,.437),
    7.443*a.plate.scale,13-w*.414)
  const force=flash(w,3.831,221,374,389,401,439,458,518,582,648,691,714)
  const fire=rect(0,0,1920,1080,back?'#b9fff4':'#ffdfa9',undefined,0,0,.0335*force)
  return group('watchlights',heart+key+fire)
}
function petals(s:Race){
  const {w,frame:{s:z}}=s
  if(s.frame.id!=='gallery'&&s.frame.id!=='boots')return ''
  const r=stream(37683)
  return repeat(25,j=>{
    const seed=r()*tau,phase=seed+w*(.073+.04*r())
    const k=.439+.85*r()
    const x=(r()*2368+z*(22+44*k)+18015)%2368-226
    const y=(r()*1489+1010-w*(2.9+5.4*r())+4912)%1489-132+36*Math.sin(phase)
    if(!visible([x,y],44))return ''
    const leaf=path('M-18 4Q-9 -11 9 -6L14 -7Q21 -5 10 2Q0 11 -18 4Z',j%3?'@petal':'@tulip')
      +stroke('M-17 4Q-3 -2 9 -5',milk,.947,.657)
    return shove(x,y,leaf,57*Math.sin(phase)-21,k,.538+.46*(y/1250)**2,k*(.121+.88*Math.cos(phase)**2))
  })
}
export function finishing(s:Race){
  const {w,frame:{id}}=s
  const close=id==='above'||id==='look'
  const edges=rect(0,0,1920,1080,'@rim-night',undefined,0,0,close?.778:.911)
  const mist=close?oval(950,1300,1417,451,id==='above'?'@glacier':'@fire-side',.217):''
  const streak=close?repeat(5,j=>oval(577*Math.sin(.037*w+j)+892,882+42*j,413+268*j,1.791,'@sprint',.153)):''
  return edges+mist+streak+mica(s)+petals(s)+glints(s)
}
export function launchLight(s:Extract<Action,{kind:'glove'}>){
  const {t,project,mag}=s
  const p=project(s.s.q.brooch),v=project(s.s.q.here)
  const b=s.s.frame.screen(s.s.o.pads[1])
  const pulse=flash(t,3.812,10,17,28,42,58)
  let dust=''
  if(t>22){
    const r=stream(6892)
    dust=repeat(52,j=>{
      const d=t-24-12.89*r(),seed=tau*r(),k=2+5.731*r()
      if(d<0)return ''
      const x=b[0]+d*(r()-.35)*22+41*Math.cos(seed+.147*d)
      const y=b[1]-d*(4.39+16*r())+.297*d*d
      const alpha=ease(d,0,3)-ease(d,7,25)
      const c=j%2?pear:foam
      return round(x,y,k*7,j%2?'@helios':'@glacier',undefined,0,alpha*.746)
        +star(x,y,k*1.645,c,alpha)
    })
  }
  return group('release',dust+gleam(p,pulse,23*mag,33+t*1.671,true)
    +round(...v,163*mag,'@glacier',undefined,0,.072*pulse)
    +gleam(b,flash(t,2.861,27),54,26+t*.829))
}
