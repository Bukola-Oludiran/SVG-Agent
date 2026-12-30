/** The aperture is a physical annulus. Twelve enamel vanes slide over
 * one another inside the rim. Its opening is also the collision radius. */
import {tau,sample,clamp,lerp} from '../../../src/construction/space.ts'
import type {Camera} from '../../../src/construction/travel/course.ts'
import {navy,ice,butter,snow,amber,poly,path,stroke,round,star,repeat,mask,stream,loop,xy} from './palette.mts'
import {type V,mul} from '../../../src/construction/space.ts'
import {placement} from '../../../src/construction/travel/course.ts'
import {iris,portal as fixed,rim,throat} from './set.mts'
import {pulse,ease} from './blocking.mts'

export function gate(c:Camera,t:number,other?:{center:V,yaw:number,scale:number}){
  const scale=other?.scale??1
  const anchor=other?placement(other.center,other.yaw):fixed
  const portal=other?{p:anchor.p,world:(p:V)=>anchor.world(mul(p,scale)),local:(p:V)=>mul(anchor.local(p),1/scale)}:fixed
  const spot=c.screen(portal.p)
  const u=c.focal*scale/c.depth(portal.p)
  if(spot[0]+u*13<0||spot[0]-u*13>1920)return ''
  const lens=iris(t),shut=1-lens/throat
  const q=(x:number,y:number,z=0)=>c.screen(portal.world([x,y,z]))
  const bounds=sample(36,k=>q(Math.sin(k*tau)*8.55,Math.cos(k*tau)*8.55,.81)).map(p=>p[0])
  if(Math.max(...bounds)<-190||Math.min(...bounds)>2110)return ''
  const on=(r:number,a:number,z=0)=>q(Math.sin(a)*r,Math.cos(a)*r,z)
  const curve=(r:number,a=0,b=tau,z=.617,n=180)=>sample(n,k=>on(r,lerp(a,b,k),z))
  const arc=(r:number,a:number,b:number,z=.617,n=21)=>'M'+curve(r,a,b,z,n).map(xy).join('L')
  const rail=(r:number,a:number,b:number,w:number,color:string,z=.617,alpha=1)=>
    stroke(arc(r,a,b,z,Math.ceil(Math.abs(b-a)*29)),color,w*u,alpha)
  const band=(r:number,d:number,fill:string,z=.617,s?:string,w=0,alpha=1)=>
    path(loop(curve(r,0,tau,z))+loop(curve(d,tau,0,z)),fill,s,w*u,alpha)
  const disk=(x:number,y:number,r:number,fill:string,z=.617,s?:string,w=0,alpha=1)=>
    poly(sample(42,k=>q(x+r*Math.sin(tau*k),y+r*Math.cos(tau*k),z)),fill,s,w*u,alpha)
  function gem(r:number,a:number,w:number,z:number,on:boolean){
    const x=r*Math.sin(a),y=r*Math.cos(a)
    const lip=w*.124
    return disk(x,y,w,'@brass',z,navy,.029)+disk(x,y,w*.758,navy,z+lip*.57)
      +disk(x,y,w*.573,on?'@gem':'@litGlass',z+lip)+star(...q(x-w*.053,y+w*.08,z+lip),w*u*.349,on?ice:snow,.821)
  }
  function side(r:number,z:number,b:number,ink:string){
    let art=''
    for(let j=0;j<80;j++){
      const a=tau*j/80,d=a+tau/80
      const facing=portal.local(c.at)
      const e=(facing[0]*Math.sin(a)+facing[1]*Math.cos(a)-r)
      if((r===rim&&e<0)||(r!==rim&&e>0))continue
      art+=poly([...curve(r,a,d,z,4),...curve(r,d,a,b,4)],j%4?ink:'@iron',navy,.74)
    }
    return art
  }
  const a=other?9.95:portal.p[1],plate=loop([q(-10,-a,.62),q(10,-a,.62),q(10,10,.62),q(-10,10,.62)])
  const diskEdge=(d:number,z:number)=>loop(curve(d,0,tau,z,158))
  let art=side(rim,-.617,.617,'#203555')
  art+=band(throat,rim,'@jet',-.617,navy,.048)
  const energy=pulse(t,102,6,10)+pulse(t,128,12,13)+pulse(t,170,10,17)
  const intensity=1-.5*ease(t,147,174)
  // A glimpse of the other bank. Stars and the moon stay fixed behind
  // the opening while the inner ring comes down around them.
  const rand=stream(75)
  const orbit=repeat(5,j=>{
    const r=(j%2?1.764:3.861)+.265*j,a=.771+j*2.683-.0035*t
    return rail(r,a,a+1.627,.011,'#90f4ff',-.48,.58)+rail(r+.04,a+.343,a+1.483,.006,snow,-.478,.41)
      +star(...on(r,a+.714,-.414),.084*u,snow,.681)
      +round(...on(r,a+1.614,-.414),.042*u,ice)
  })
  const moon=other?disk(.41,.617,2.846,'@whiteSun',-.91,snow,.029):disk(-.52,.76,1.846,'@pearl',-.91,snow,.025)
    +disk(.084,1.121,1.513,'#1b477e',-.905)
    +star(...q(.279,1.173,-.894),.381*u,ice)
  const beyond=path(diskEdge(throat+.08,-.127),other?'@honeyAir':'@skyWell')
    +orbit+moon+repeat(82,()=>{
      const r=Math.sqrt(rand())*6.556,a=rand()*tau,w=u*(.007+rand()**3*.096)
      return star(...on(r,a,-.81),w,snow,.657+.312*Math.sin(27*a+t*.081))
    })+repeat(7,i=>rail(2.88+i*.533,1.11*i,1.11*i+4.15,.012,ice,-.248,.315))
    +repeat(18,i=>{
      const x=i*.729-6.55,h=-.981-3.2*rand(),w=.064+rand()*.317
      return poly([q(x-w,-7,-.277),q(x-w,h-1.1,-.277),q(x,h,-.277),q(x+w,h-1.34,-.277),q(x+w,-7,-.277)],
        '#1a3362',ice,.274,.695)
        +stroke('M'+xy(q(x,h-1,-.263))+'L'+xy(q(x,h-3,-.263)),ice,1.317,.637)
    })
  art+=mask('blue-opening',diskEdge(lens+.021,.219),beyond)
  if(shut>.00001){
    const sweep=Math.sqrt(shut)*1.186
    art+=band(lens,throat+.056,'#14315a',.217)
    const cell=(i:number)=>{
      const a=i*tau/12+Math.sqrt(shut)*.594
      const mark=(v:number,s=0)=>on(lerp(lens,throat+.017,v),a+s+sweep*(1-Math.sqrt(1-v*.916)),.225)
      const c=(k:number,d:number,s:number)=>sample(24,u=>mark(lerp(k,d,u),s))
      const edge=[...c(0,1,0),...c(1,0,tau/12+.01)]
      let plate=poly(edge,i%2?'@gateFeather':'@china',navy,1.5)
      plate+=poly([...c(0,1,.009),...c(1,0,.045)],'@goldLeaf',navy,.88)
      plate+=stroke('M'+c(0,1,.061).map(xy).join('L'),ice,.987,.742)
      plate+=poly([...c(.126,.92,.109),...sample(18,u=>mark(lerp(.92,.126,u),.109+.153*Math.sin(Math.PI*u)))],
        '#111c44',butter,1.44,.744)
      plate+=poly([...c(.32,.876,.114),...sample(18,u=>mark(lerp(.876,.32,u),.114+.076*Math.sin(Math.PI*u)))],
        '@graticule',undefined,0,.867)
      const [x,y]=mark(.793,.369),shine=clamp(shut*4)
      return plate+round(x,y,.23*u*shine,'@brass',navy,1.3)+round(x,y,.155*u*shine,'@gem',navy,1.54)
        +star(x,y,.152*u*shine,snow)
    }
    art+=mask('diaphragm',diskEdge(throat,.227)+loop(curve(lens,tau,0,.227)),repeat(12,cell))
  }
  art+=rail(lens,0,tau,.114,navy,.232)+rail(lens,0,tau,.074,snow,.239)
  art+=side(throat,.239,.617,'#136679')
  const face=band(throat,rim,'@brass',.617,navy,.048)
   +band(throat+.109,rim-.112,'@jet',.632,navy,.036)+band(6.854,7.746,'@iron',.64,amber,.015)
   +band(7.013,7.616,'#151c3f',.655,navy,.022)+band(7.21,7.31,'@brass',.661,navy,.012)
   +rail(6.687,0,tau,.039,snow,.652)+rail(7.777,0,tau,.018,ice,.642)+rail(8.068,0,tau,.021,butter,.642)
   +repeat(144,i=>{
     const a=tau*i/144+.127*shut
     const b=i%3?.012:.021
     const outer=i%3?7.459:7.554
     const light=i%12===0
     return poly([on(7.301,a-b*.731,.67),on(outer,a-b,.67),on(outer,a+b,.67),on(7.301,a+b*.731,.67)],light?ice:'@brass',undefined,0,.947)
   })
   +repeat(24,i=>{
     const a=tau*i/24,d=tau/24
     const middle=a+d*.5
     const e=[on(6.913,a,.691),on(7.003,middle-.056,.691),on(7.316,middle,.691),
      on(7.003,middle+.056,.691),on(6.913,a+d,.691),on(6.815,middle,.691)]
     const w=[on(7.902,a,.721),on(7.658,middle,.721),on(7.902,a+d,.721),on(7.948,middle,.721)]
     return poly(e,'@brass',navy,1.388)+poly(w,'@dome',butter,1.04)
        +rail(6.807,a+.016,a+d-.016,.024,ice,.729)+gem(7.928,a,.067,.68,false)
   })
   +repeat(12,i=>{
     const a=i*tau/12
     const tile=[on(6.459,a,.828),on(7.382,a-.074,.828),on(8.297,a,.828),on(7.382,a+.074,.828)]
     const lit=i/12<shut||i===0
     const [x,y]=on(7.262,a,.91)
     return poly(tile,'@brass',navy,2.11)+gem(7.262,a,i%3?.335:.444,.872,lit)
       +round(x,y,u*(lit?1.21:.628),lit?'@cold':'@blaze',undefined,0,lit?.42+.36*energy:.44)
   })
  art+=face
  const glow=round(...spot,u*(2.8+lens),'@cold',undefined,0,.162*intensity+.258*energy)
      +round(...spot,u*3.44,'@blaze',undefined,0,.38*ease(t,149,172))
      +star(...spot,u*(.211+1.45*pulse(t,172,5,15)),snow,ease(t,163,172))
  return mask('above-stone',plate,art)+glow
}
