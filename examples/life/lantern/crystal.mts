/** The signal glass is blown around the lantern axis. Every lip, rib,
 * petal and rivet on the turning brass goes through the hand lens.
 * The hollow core has room for the curled calf. */
import {type P,type V,range,dot,sub,rad,distance2,tau,lerp} from '../../../src/construction/space.ts'
import {type Pass} from '../station/print.mts'
import {type Lamp} from './motion.mts'
import {escape} from './shots.mts'
import {ease} from '../station/company.mts'
import {type Map2,band,remap} from '../keeper/paper.mts'
import {group,repeat,glint,ice,snow,ink,coral,shove,rotate,mask,star,poly,round,oval,stroke,
  path,linear,radial,polar,stream} from '../station/style.mts'
import {pin,jewel,leaf} from '../wind/metal.mts'
import {pup} from './calf.mts'

export const crystalColors=()=>radial('quartz',[[0,'#fffde2'],[.25,'#fff8ba'],[.56,'#ffc443'],
  [.76,'#fa6627'],[.95,'#b72541'],[1,'#57204d']],.512,.48,.541)+
  radial('hollow',[[0,'#3288bc'],[.38,'#125493'],[.71,'#262b69'],[.93,'#168b9c'],[1,'#88ffeb']],.438,.432,.572)+
  radial('ocean',[[0,'#98fff9'],[.56,'#74ecfa'],[.77,'#1eb2db'],[.93,'#197589'],[1,'#182951']],.494,.447,.552)+
  linear('spectrum',[[0,'#ffc449'],[.16,'#fff6a3'],[.43,'#fffce8'],[.454,'#ffdb80'],[.635,'#ec7543'],[.872,'#ad3241'],[1,'#6d2447']],.77,.23)+
  linear('collar9',[[0,'#a4373e'],[.183,'#ffb043'],[.21,'#ffc352'],[.384,'#fffcbb'],[.534,'#ffdc74'],
    [.593,'#fdad43'],[.81,'#ba4441'],[.927,'#f99d43'],[1,'#873650']],.99,.11)+
  radial('sunInGlass',[[0,'#fffceb'],[.37,'#fffbaf'],[.65,'#ffb643',.76],[1,'#f63721',0]])
const sea='#12204a',shine='#ffffef'
const cloud=(()=>{
  const seed=stream(5871)
  return range(52,()=>[seed(),seed(),seed(),seed()] as [number,number,number,number])
})()

export function starGlass(t:number,burst=1){
  const a=t*1.8,wobble=.837+.14*Math.sin(t*.329)
  return round(0,0,189,'@blaze',undefined,0,.879)+round(0,0,109,'@sunInGlass')
    +rotate(a,star(0,0,91*wobble,'#ffdf56',.926)+rotate(45,star(0,0,76,glint,.89)))
    +shove(0,0,star(0,0,84,shine)+star(0,0,64,shine),12*Math.sin(t*.13),wobble)
    +oval(0,0,162,6,'@blaze',.868*burst)+oval(0,0,142,1.2,glint,.878*burst)
    +repeat(9,i=>{
      const p=polar(81+31*Math.sin(t*.114+i*23),i*137.508-a*.584)
      return star(...p,5+4*Math.sin(a*.17+i),snow,.638)
    })
}
/** On the two test takes the colour and markings are matched. */
export function crystal(l:Lamp,project:(v:V)=>P,eye:V,pass:Pass='color',test=false){
  const {cage,t,atCage:q}=l
  const dir=sub(eye,l.center)
  const look=Math.atan2(dot(dir,cage.x),dot(dir,cage.z))
  const high=dot(dir,cage.y)
  const center=project(l.center),pinpoint=project(l.pivot)
  const angle=Math.atan2(pinpoint[0]-center[0],center[1]-pinpoint[1])/rad
  const unit=distance2(center,pinpoint)/.814
  const fill=pass==='silhouette'?'#1c1632':pass==='lines'?'#fffdf9':null
  const dark=fill??sea,metal=fill??'@collar9',rimInk=pass==='lines'?ink:dark
  const line=Math.max(1.11,unit*.0129),goldLine=fill??leaf
  const small=Math.max(.69,line*.47)
  const glob=(r:number,h:number,a:number)=>project(q([r*Math.sin(a),h,r*Math.cos(a)]))
  const sweep=(h:number,r:number,start=-1.571,end=1.571)=>range(29,i=>glob(r,h,look+lerp(start,end,i/28)))
  const cap=(h:number,r:number,f:string)=>poly(sweep(h,r,-Math.PI,Math.PI),f,rimInk,line*.79)
  const slab=(lo:number,r:number,hi:number,R:number,f:string,s=ink,lw=line*.88)=>
    path(band(sweep(lo,r),sweep(hi,R)),f,s,lw)
  const bead=(h:number,r:number,k:number)=>slab(h-k,r-k*.39,h,r,metal,rimInk,line*.7)+
    slab(h,r,h+k,r-k*.59,goldLine,rimInk,small*.68)
  const bolts=(h:number,r:number,d:number,n:number,gems=false)=>{
    return repeat(n,i=>{
      const theta=i*tau/n,vis=Math.cos(theta-look)
      if(vis<=.018)return ''
      const a=glob(r,h,theta)
      const head=gems?jewel(0,0,1,.22):pin(0,0,1)
      return shove(...a,head,angle,d*unit*vis,1,d*unit)
    })
  }
  const petal=(s:number,opens:number)=>{
    let art=''
    const tips=range(12,i=>i*tau/12).filter(a=>Math.cos(a-look)>-.03)
    for(const a of tips.sort((a,b)=>Math.cos(a-look)-Math.cos(b-look))){
      const point:Map2=(i,j)=>{
        const u=j/100,k=1-u
        const h=s*(.492-.189*(i?Math.min(u,.89):u)+opens*u*.159)
        const r=.451+.105*u+.034*k*u
        return glob(r,h,a+i*.00261)
      }
      const petal=remap('M-89 1 Q-72 44 0 100 Q74 43 89 1 L76 -11 L-76 -11Z',point)
      art+=path(petal,metal,rimInk,small)+path(remap('M-68 2 Q-47 27 0 78 Q52 26 68 0 Q0 26 -68 2Z',point),dark)
        +stroke(remap('M0 5L0 67',point),goldLine,small*.94)
      const p=point(0,39)
      art+=round(...p,.023*unit,fill??(s>0?ice:coral),rimInk,small*.72)
    }
    return art
  }
  const throat=cap(.727,.216,dark)+slab(.705,.23,.801,.069,metal)+bead(.745,.219,.015)
  const foot=slab(-.868,.044,-.739,.196,metal)+bead(-.767,.176,.018)+
    slab(-.742,.172,-.615,.381,dark)+slab(-.711,.242,-.621,.343,metal)+
    bead(-.677,.332,.018)+bolts(-.71,.238,.024,12)+bead(-.608,.426,.024)
  const top=slab(.559,.456,.658,.361,dark)+slab(.62,.411,.719,.241,metal)
    +bead(.666,.346,.019)+bolts(.697,.275,.021,16)+bead(.621,.446,.018)
  const lip=(s:number)=>slab(s*.446,.506,s*.555,.46,dark)+
    bead(s*.468,.512,.014)+slab(s*.491,.498,s*.561,.472,metal)+
    bolts(s*.527,.488,.019,22)+bead(s*.562,.478,.019)
  const open=ease(t,1034,1064)*(1-ease(t,1100,1137))
  const deposit=ease(t,380,388),seen=test?0:ease(t,681,715)
  const gate=ease(t,escape-7,escape+15),aload=(test?1:deposit)*(1-seen)
  const empty=test?0:ease(t,escape-2,escape+16)
  const active=deposit*(1-empty)
  const shell='M0 -68 C-35 -68 -53 -43 -57 -16 C-61 7 -59 44 -34 59 Q-8 70 21 65 C55 58 61 17 58 -10 C55 -42 36 -68 0 -68Z'
  const draw=(art:string,opacity=1)=>shove(...center,art,angle,unit/100,opacity)
  let blush=''
  if(!fill){
    const dust=cloud.map(([h,k,n,u],i)=>{
      const f=1-((t*(.005+.007*u)+k)%1)
      const x=100*(h-.5)+5*Math.cos(f*8+i),y=f*119-59
      return i%5?round(x,y,.26+n*.82,glint,undefined,0,.23+u*.714):
        star(x,y,1.3+2.44*u,snow,.626+.37*Math.cos(t*.26+i))
    }).join('')
    const shine=group('',path(shell,'@quartz'),'',aload)
      +group('',path(shell,'@ocean'),'',seen*(1-empty))+
      group('',shove(0,0,starGlass(t,.77),0,.376), '',aload)
    const bubble=repeat(12,i=>{
      const u=(.015*t+i*.323)%1,x=-1+15*Math.sin(i*17.1+3.4*u),y=-14-46*u
      return round(x,y,.377+u*1.2,'none',snow,.356,.823*(1-u))
    })
    const swimming=seen>0&&t<escape-7?shove(3.4,1.6+2.24*Math.sin(t*.135),
      pup(t),0,.147+.011*ease(t,723,756),1-gate)+group('',bubble,'',.881*seen):''
    const core=path(shell,'@hollow')+shine+dust+group('the passenger',swimming,'',seen)
    blush=mask('within-glass',shell,core)
  }
  const light=pass==='color'?round(...center,unit*1.364,seen>.5?'@cold':'@flare',undefined,0,active*.56)+
    round(...center,unit*.871,'@blaze',undefined,0,aload*.53):''
  const bulb=draw(path(shell,fill??dark,rimInk,2.6)+blush+stroke(shell,rimInk,1.7))
  const gleam=fill?'':draw(path('M-52 4 C-54 -33 -36 -54 -24 -54 Q-44 -35 -44 -9 L-47 5Z',shine,undefined,0,.65)
    +path('M-45 21 Q-40 40 -26 46 Q-50 40 -50 19Z',ice,undefined,0,.42)
    +path('M53 -12 Q58 15 48 31 L44 26Q53 9 53 -12Z',snow,undefined,0,.623)
    +stroke('M-52 -6 Q-52 -19 -47 -28',snow,1.92,.96)
    +oval(-43,-28,2.28,4.02,shine,.86)+round(-48,12,2,glint)+
    stroke('M34 40 Q48 30 53 2',ice,.712,.73)+star(-39,-34,7,glint,.961))
  // Chamfered crown and base can overlap in an overhead view.
  // The nearest face is the last to print.
  const north=petal(1,open)+lip(1)+top+throat
  const south=petal(-1,open)+lip(-1)+foot
  const edge=(s:number)=>{
    const p:Map2=(a,b)=>glob(.594-.075*(b/50)**2,b*.01,look+s*(1.526-a*.01))
    return path(remap('M0 -51 Q48 -20 37 0 Q47 32 0 51 Q8 17 0 0 Q8 -20 0 -51Z',p),metal,ink,small)
      +stroke(remap('M19 -39Q26 -17 14 0 Q24 16 19 39',p),goldLine,small)
      +shove(...p(23,0),jewel(0,0,1,.82),angle,.039*unit,1,.061*unit)
  }
  const metalwork=high>=0?south+north:north+south
  const out=bulb+gleam+edge(-1)+edge(1)+metalwork
  return {art:group('signal lantern',out),light,center,unit,angle,gate}
}
