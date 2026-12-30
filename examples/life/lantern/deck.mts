/** The rear platform opens on a sea of cloud. Look through the near
 * rail. The far rail, astrolabe and boot marks share one projection. */
import {type V,type P,add,range,tau,turn,Y,Z} from '../../../src/construction/space.ts'
import type {Camera} from '../../../src/construction/travel/course.ts'
import {ease,pulse,type Player} from '../station/company.mts'
import {cloudDeck,peaks,ringOfDay} from '../station/weather.mts'
import {streamers} from '../station/lights.mts'
import {jig,axes} from '../station/projection.mts'
import {badge} from '../station/metalwork.mts'
import {linear,glint,radial,ink,ice,rect,stream,star,round,oval,group,repeat,xy,stroke,shove,snow,
  navy,brass,poly,mask,loop,polar} from '../station/style.mts'
import {leaf,edge,jewel,pin} from '../wind/metal.mts'
import {lip,rail,deckWidth} from './check.mts'
import {gust} from './motion.mts'

export const deckColors=()=>linear('morningStar',[[0,'#0e1035'],[.156,'#171c56'],[.263,'#253680'],
  [.395,'#2862a4'],[.566,'#1386b4'],[.689,'#63d1d2'],[.832,'#ffceaa'],[1,'#a45f8a']])+
  linear('sunUp',[[0,'#252256'],[.245,'#534885'],[.414,'#bc6688'],[.57,'#ff976e'],[.75,'#ffe1a7'],[.841,'#fff1bd'],[1,'#b46e91']])+
  radial('glaze',[[0,'#4872a4'],[.277,'#2f5287'],[.585,'#233464'],[.83,'#231d40'],[1,'#100d29']],.47,.13,.761)+
  linear('paintedSteel',[[0,'#385e89'],[.14,'#1e426d'],[.43,'#1a2657'],[.663,'#112143'],[1,'#261437']],.647,.71)+
  linear('railSun',[[0,'#efede2'],[.084,'#ffc56e'],[.198,'#d67a51'],[.226,'#ae5656'],[.332,'#4e324a'],[.76,'#342044'],[.86,'#181733'],[1,'#3d2649']])+
  linear('railGlow',[[0,'#ffffff',0],[.335,'#fff5cb',.993],[.563,'#ffdc8c',.827],[1,'#ffb663',0]],.984,0)
const stars=(()=>{
  const r=stream(42577)
  return range(440,()=>[r(),r(),r(),r()] as [number,number,number,number])
})()

export function outside(t:number,c:Camera,quiet=false){
  const close=ease(13-c.width,0,8)
  const rose=quiet?0:.079*ease(t,229,621)+.754*ease(t,981,1232)
  const drift=(t-600)*1.113-c.azimuth*.519
  const h=close*294-56*c.elevation
  const back=rect(-50,-138,2020,1430,'@morningStar')+rect(-50,-138,2020,1430,'@sunUp',undefined,0,0,rose)
  const sparks=stars.map(([u,v,k,w],i)=>{
    const x=(2587+u*2587+drift*.452)%2587-352,y=v*1312-314+h*.29
    const alpha=(.737+.263*Math.sin(i+t*(.077+.079*w)))*(.8+.2*w)*(1-ease(y,459,893))*(1-.669*rose)
    if(x< -28||x>1948||y< -26||alpha<.019)return ''
    const r=.738+2.51*k**4
    if(i%19===0)return star(x,y,r*4.966,glint,alpha)+round(x,y,r*17,'@cold',undefined,0,alpha*.431)
    return round(x,y,r*(1+.738*close),i%3?snow:ice,undefined,0,alpha*.832)
  }).join('')
  const breeze=shove(-192,h*.147,streamers(t+1208,2.3),-7,1.24,.72*(1-.43*rose))
  const luna=1623+62*Math.sin(t*.006)+(c.azimuth+13)*16.2
  const moon=ringOfDay(luna,233+h*.32,t,107+38*close,true)
  const depth=round(417,684,1288,'@cold',undefined,0,.431)+oval(1515,469,971,838,'@rose',.206+rose*.199)
  const far=cloudDeck(t,858+h*.338,drift*.781,.813,'@blueCloud',ice,148)
  const nearer=cloudDeck(t,1155+h*.28,drift*1.66,1.153,'@storm','#ddb3da',358,true)
  const towers=peaks(t,1121+h*.238,drift*1.034,.759,'#22215d','#fddebe')
  const dawn=round(1667,636,656,'@blaze',undefined,0,rose*.84)+round(1576,656,989,'@flare',undefined,0,rose*.574)
  const atmosphere=group('cloud sea',far+group('spires',towers,'',.586)+nearer,'',.941-.34*close)
  return {sky:back+sparks+depth+group('moon',moon,'',(.831-.829*close)*(1-1.214*rose))+breeze,clouds:atmosphere+dawn}
}
const dark='#0c1030',muted='#315576',rim='#648aa0'
export function deck(c:Camera,t:number,study=false){
  const back=c.eye[2]<0
  const x=deckWidth/2,z=back?lip:rail
  const floor=jig(c,axes([0,0,0]))
  const ground=([u,v]:P)=>c.screen([u,0,v])
  const slab=([a,b]:P,[d,e]:P,f:string,s=dark,lw=.014)=>
    floor.part([[a,0,b],[a,0,e],[d,0,e],[d,0,b]],f,s,lw)
  const cord=(p:P[],f:string,w:number,a=1)=>stroke('M'+p.map(q=>xy(ground(q))).join('L'),f,w*c.focal/c.distance,a)
  const field=(r:number,o:P=[0,0],u=1,v=1)=>range(131,i=>ground([o[0]+r*u*Math.cos(i*tau/130),o[1]+r*v*Math.sin(i*tau/130)]))
  const hoop=(r:number,f:string,w:number,a=1)=>poly(field(r),'none',f,w*c.focal/c.distance,a)
  const perimeter=[[-x,rail],[x,rail],[x,lip],[-x,lip]] as P[]
  let surface=''
  if(c.screen([0,0,z])[1]<1158||c.width>9){
    let brasswork=hoop(4.49,ink,.105)+hoop(4.49,edge,.067)+hoop(4.448,glint,.021,.753)
      +hoop(4.08,muted,.041)+hoop(3.89,leaf,.017,.673)+hoop(3.84,ink,.023)+hoop(3.193,muted,.061)
      +hoop(2.66,ice,.017,.48)+hoop(2.633,muted,.041)+hoop(1.46,brass,.028,.615)
    brasswork+=repeat(120,i=>{
      const d=i*3,r=i%5?4.238:4.072
      return cord([polar(r,d),polar(4.379,d)],i%5?rim:glint,i%5?.021:.043,i%5?.616:.902)
    })+repeat(12,i=>{
      const d=i*30,k=i%3===0
      const points=[polar(k?3.74:3.629,d),polar(2.791,d-5),polar(1.142,d),polar(2.791,d+5)]
      return poly(points.map(ground),k?'#38608a':'#2a4770',rim,1.57,.657)+
        poly(points.slice(0,3).map(ground),k?'#c79267':'#5989a6',undefined,0,.806)+
        poly(field(.081,polar(3.937,d)),leaf,ink,1.537,.946)
    })
    const wood=slab([-x,rail],[x,lip],'@glaze')+repeat(19,i=>{
      const u=-4.88+i*.504
      return cord([[-x,u],[x,u]],'#0f122b',.022,.718)+cord([[-x,u+.013],[x,u+.013]],'#7392bc',.011,.499)
        +repeat(3,n=>{
          const a=-7+(i%4)*1.189+n*5.5
          return cord([[a,u],[a,u+.504]],ink,.011,.628)
        })
    })
    const front=back?rail:lip
    let border=''
    for(const [y,d,f] of [[-.77,.596,'@paintedSteel'],[-.3,.058,'@railSun'],[-.178,.188,'@railSun']] as const){
      border+=floor.slab(-x,y,x,y+d,front,f,ink,.018)
      for(const a of [-x,x])border+=floor.part([[a,y,rail],[a,y,lip],[a,y+d,lip],[a,y+d,rail]],f,ink,.018)
    }
    surface=border+mask('boards',loop(perimeter.map(ground)),wood+group('floor dial',brasswork,'',study?.54:.833))
  }
  // Cut away the rail on the lens side so both boot contacts stay legible.
  const j=jig(c,axes([0,0,z],back?180:0))
  let railings=''
  if(c.width>8||c.screen([0,2.661,z])[1]<1110){
    railings=j.slab(-9,0,9,.596,0,'@paintedSteel',dark,.049)+j.slab(-9,.407,9,.483,.02,'@railSun')
    for(let i=-5;i<=5;i++){
      const a=i*1.717
      if(!j.visible(a,1.52,0,2.384))continue
      railings+=j.slab(a-.064,.33,a+.064,2.452,0,'@paintedSteel',dark,.023)
        +j.line(a-.031,.676,.011,a-.031,2.447,.011,rim,.019)
      for(const s of [-1,1]){
        railings+=j.cord([[a,.581,.03],[a+s*.71,1.318,.03],[a+s*.87,1.878,.03],[a+s*.867,2.431,.03]],dark,.068)
          +j.cord([[a,.61,.035],[a+s*.71,1.339,.035],[a+s*.87,1.889,.035],[a+s*.867,2.459,.035]],rim,.019)
      }
      railings+=j.face(a,1.3,.052,badge(false),.394)
        +j.face(a,.277,.048,pin(0,0,9.5),.976)
    }
    railings+=j.slab(-9,2.308,9,2.499,.066,'@railSun',dark,.03)+j.line(-9,2.428,.07,9,2.428,.07,brass,.025)
      +j.line(-9,2.492,.065,9,2.492,.065,'#ffe7c7',.017,.83)
    for(let i=-2;i<=2;i++){
      const a=i*3.434
      if(!j.visible(a,1.41,0,2))continue
      railings+=j.part([[a-.252,0,.119],[a-.09,1.962,.119],[a-.155,2.285,.119],[a+.155,2.285,.119],[a+.09,1.86,.119],[a+.252,0,.119]],'@paintedSteel',dark,.037)
        +j.slab(a-.177,2.198,a+.177,2.544,.128,'@railSun',navy,.031)
        +j.face(a,2.364,.154,jewel(0,0,7.9,.46),1)
        +j.line(a-.076,.131,.14,a-.032,1.846,.14,'@railGlow',.023)
    }
    // End columns and the return towards the open side of the cut.
    for(const dir of [-1,1]){
      const a=dir*x
      railings+=j.part([[a,0,0],[a,0,3.23],[a,.54,3.23],[a,.54,0]],'@paintedSteel',dark,.031)
      for(const z of [0,1.55,3.19]){
        railings+=j.line(a,0,z,a,2.51,z,dark,.177)+j.line(a,.107,z,a,2.507,z,'@paintedSteel',.107)
          +j.disc(a,2.52,z,.136,brass,navy,.021)
      }
      railings+=j.part([[a,2.316,0],[a,2.316,3.219],[a,2.501,3.219],[a,2.501,0]],'@railSun',dark,.026)
        +j.line(a,2.491,0,a,2.491,3.219,glint,.016)
    }
    const u=.289+.119*Math.cos(t*.071)
    railings+=j.line(-6+3.22*Math.sin(t*.043),2.477,.095,-3+3.22*Math.sin(t*.043),2.477,.095,'@railGlow',.079,u)
  }
  return group('teak',surface)+group('railings',railings,'',study?.609:.856)
}
/** Place the boot contact darks on the floor plane. A rising sole
 * spreads and loses its core shadow. No shift on a fixed heel. */
export function shadow(p:Player,c:Camera){
  const flat=(at:V,w:number,d:number,heading:number,colour:string,alpha:number)=>{
    const outline=range(39,i=>{
      const u=tau*i/39
      return c.screen(add(at,turn([w*Math.sin(u),0,d*Math.cos(u)],Y,heading)))
    })
    return poly(outline,colour,undefined,0,alpha)
  }
  const at=p.place.p
  let s=flat(add(at,[-.491,0,-.389]),1.886,1.172,57,'@shade',.934)
  for(const side of ['left','right'] as const){
    const {foot}=p.marks[side],y=p.place.yaw+foot.yaw
    const off=Math.min(p.marks[side].heel[1],p.marks[side].toe[1])
    const size=1+off*.48,dark=.72*ease(.6-off,0,.6)
    const heel=p.place.world(foot.center),center=add([heel[0],0,heel[2]],turn(Z,Y,y),.22)
    s+=flat(center,.56*size,.83*size,y,'@shade',.981)+flat(center,.233,.552,y,ink,dark)
      +flat(center,.267,.613,y,'@shade',.853)
  }
  return s
}
export function wind(t:number,c:Camera){
  const amount=.1+.147*gust(t)+.239*pulse(t,1081,20,81)
  return group('slipstream',stars.slice(0,53).map(([p,k,r,d])=>{
    const x=(p*4752+t*(6+18*r)+c.azimuth*3.4)%3131-492,y=k*1067+42*Math.sin(t*.13+p*11)
    const a=.49+.49*Math.sin(t*.182+d*42)
    return oval(x,y,r*119+55,1.079+r*.89,'@railGlow',a)+star(x+74,y,1.55+r*5.309,snow,a)
  }).join(''),'',amount)
}
