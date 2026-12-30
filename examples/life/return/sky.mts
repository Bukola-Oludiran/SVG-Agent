/** Paint the two horizons of the observatory from the same promenade.
 * The high camera looks back into the blue hour. Spires, archways
 * and cables have fixed world positions. The distant cloud banks pan
 * more slowly and have their own wind. */
import {clamp} from '../../../src/construction/space.ts'
import type {Camera} from '../../../src/construction/travel/course.ts'
import {stream,arc,path,stroke,star,oval,rect,pt,round,rim,shove,repeat,group,rotate,ice,navy,snow,butter,xy,poly} from './palette.mts'

function farClouds(t:number,night:boolean,layer:number,parallax:number,height:number){
  const random=stream(7124+2141*layer+(night?11:0))
  const rim=night?['#dcfff8','#a1e9ec','#b1a6eb'][layer]!:['#fff9bd','#ffce93','#ffa684'][layer]!
  const fill=['@lightCloud','@midCloud','@lowCloud'][layer]!
  const shadow=night?'#474798':'#a73e73'
  let x=-2407
  const y0=height+[0,161,325][layer]!
  let edge='',inlay='',lines=''
  const swell=52+layer*34
  for(let i=0;x<4483;i++){
    const span=(.73+2.48*random())*swell
    const y=y0+Math.sin(x*.009+2.71*layer)*31+random()*27
    const b=span*(.177+.481*random()),c=span*(.22+.233*random())
    const peak=x+span*.57
    const end=x+span
    if(!i)edge='M'+pt(x,y)
    const s='C'+pt(x+span*.038,y-c*.854)+' '+pt(peak-span*.156,y-b)+' '+pt(peak,y-b*.939)
      +'C'+pt(peak+span*.217,y-b*.979)+' '+pt(end-span*.067,y-b*.494)+' '+pt(end,y-.168*b)
    edge+=s
    if(random()>.17)inlay+=path('M'+pt(x,y)+s+' C'+pt(peak+.25*span,y-b*.895)+' '+pt(peak-.295*span,y-b*1.083)+' '+pt(x,y),rim,undefined,0,.523)
    if(random()>.54&&span>64){
      const w=span*.00608
      lines+=shove(peak,y+.365*span,stroke('M-104 40C-38 47 20 -2 48 -2C91 -2 91 35 63 33C46 32 49 17 62 21',rim,1.3,.535)
        +path('M-110 36Q-90 43 -54 31C-15 18 16 -22 60 -11C22 -12 -4 25 -33 36Q-74 54 -110 36Z',shadow,undefined,0,.34),
        random()*7,w,1,random()>.43?w:-w)
    }
    x=end
  }
  const top=edge+'V1770H-2410Z'
  const r=stream(1634+layer*473)
  const bands=repeat(49,()=>{
    const x=-1200+r()*4450,y=y0+r()*272
    return oval(x,y,16+r()*145,.42+r()*1.83,r()>.66?shadow:rim,r()*.399)
  })
  const drift=-parallax*(.64+.29*layer)+t*(.143+.074*layer)*(night?-1:1)
  return group('cloud-bank-'+layer,path(top,fill)+stroke(edge,rim,2.37+layer*.267,.89)+inlay+lines+bands,'translate('+drift.toFixed(4)+' 0)')
}
function radiance(x:number,y:number,t:number,night:boolean,r:number){
  const rnd=stream(51),color=night?ice:snow
  let art=repeat(41,i=>{
    const a=i*8.78+rnd()*3.541,w=3.71+rnd()*66
    return rotate(a,poly([[-2,0],[-w*1.6,-1900],[w,-1900],[2,0]],color,undefined,0,rnd()*.062+.008))
  })
  art+=round(0,0,r*7.48,night?'@cold':'@blaze',undefined,0,.526)
  art+=round(0,0,r*2.964,night?'@cold':'@blaze',undefined,0,.59)
  art+=rim(r*1.172,color,.96,.5)+rim(r*1.284,color,1.54,.337)
  const rr=r/120
  if(night)art+=shove(0,0,path('M-62 -101C30 -157 166 -20 94 74C32 154 -86 137 -115 33C-22 123 105 -44 -62 -101Z','#d2fff2',ice,1)
      +star(1,-14,8,ice)+star(-53,13,14,snow),0,rr,.85)
  else art+=round(0,0,r,'#fffed3')+round(0,0,r-.9,snow)+round(0,0,r*1.76,'@milkVeil',undefined,0,.62)
  art+=rotate(.044*t,repeat(12,i=>rotate(i*30,star(0,-r*1.286,i%3?2.5:6.7,color,.87))))
  return shove(x,y,art)
}
/** A bell tower on an aerial tramway. The upper rooms turn slowly. */
function crown(t:number,k:number,h:number){
  const r=stream(k+725)
  const metal=k%3?'@dome':'@copper'
  let s=path('M-21 320L-15 0H15L21 320Z','@jet',navy,1)
  s+=repeat(5,i=>rect(-12+i*5,7,2.1,281,i%2?'@goldLeaf':'#405284',undefined,0,0,.561))
  for(let i=0;i<7;i++)s+=rect(-18,i*40+29,36,2.7,'@brass',navy,.7)
  // Pendant ends are visible below the tram line on high views.
  s+=shove(0,317,path('M-22 -9H22L23 1L12 8L0 54L-12 8L-23 1Z','@brass',navy,1.12)
    +path('M-11 2H11L0 40Z','@dome',navy,1)+stroke('M0 33V81',butter,2)
    +star(0,76,8.6,snow)+rect(-24,-19,48,6,'@brass',navy,.9))
  s+=path('M-15 20L-28 -8V-16H28V-8L15 20Z','@brass',navy,1.16)
  s+=rect(-22,-h,44,h-12,'@china',navy,1.04)
  const n=k%2?1:2
  for(let i=0;i<n;i++)for(let j=0;j<5;j++){
    const x=-17+j*8.5,y=-h+8+i*(h-12)/n
    const a=(h-12)/n-14
    s+=shove(x,y,path('M-2 0Q0 -7 2 0V'+a+'H-2Z',r()>.2?'@litGlass':'#263266',navy,.7))
  }
  for(const v of [-h-2,-h+2,-14,-9])s+=rect(-26,v,52,3.9,'@brass',navy,.712)
  s+=shove(0,-h,path('M-25 -1C-26 -23 -13 -20 0 -57C10 -21 27 -26 25 -1Z',metal,navy,1.34)
   +stroke('M-13 -2Q-16 -18 0 -55Q19 -15 14 -2M0 -6V-73','#ffd892',1.28)
   +star(0,-74,6.28,snow)+round(0,-54,3.8,'@brass',navy,1))
  // Each station has an observatory, lookout, mast or belfry.
  if(k%5<2){
    for(const side of [-1,1]){
      s+=shove(side*23,-h*.33,rect(-5,-52,10,76,'@china',navy,.77)
       +rect(-7,-54,14,2.4,'@brass')+path('M-7 -54L0 -86L7 -54Z',k%2?'@dome':'@copper',navy,.87)
       +stroke('M0 -51V-3',butter,1.564)+star(0,-84,3.114,snow))
    }
  }else if(k%5===3){
    s+=shove(0,-h-73,stroke('M0 19V-43',navy,1.268)
      +path('M0 -42Q11 -37 32 -42L20 -35L26 -30L0 -32Z','@copper',butter,.6)
      +round(0,-43,2.34,ice))
  }else{
    s+=shove(0,-h,stroke('M-31 -3Q-28 -13 -35 -15L-43 -17Q-25 -27 -19 -44Q-12 -34 -10 -26M31 -3Q28 -13 35 -15L43 -17Q25 -27 19 -44Q12 -34 10 -26',butter,1.112))
  }
  if(k%3===1){
    s+=shove(0,-h-18,rotate(t*.37,oval(0,0,32,10,'none',1,butter,1.365)+star(32,0,5,snow)))
  }
  if(k%2===0){
    s+=shove(0,-.58*h,round(0,0,24,'@brass',navy,1.427)+round(0,0,20,navy)+round(0,0,17,'@litGlass')
      +repeat(12,i=>rotate(i*30,stroke('M0 -17V-14',navy,1.25)))
      +rotate(41,stroke('M0 2V-12',navy,1.972))+rotate(-16+.288*t,stroke('M0 4V-16',navy,1.246))+round(0,0,2.276,'@brass'))
  }
  return s
}
type Pin={x:number,y:number,z:number,id:number,w:number,h:number}
function bank(c:Camera,night:boolean,t:number,near:boolean,cull:boolean){
  // Bounds for the complete opacity group in camera coordinates.
  // A cable is a quadratic with one lower control point. A tower can
  // extend 120 units above its crown and 404 below its base. Include
  // the finial, flag, roll and stroke margin in the conservative box.
  let top=Infinity,bottom=-Infinity
  const rnd=stream((night?5557:44967)+(near?6:0))
  const list:Pin[]=[]
  let x=-183
  for(let i=0;x<181;i++){
    const z=(night?1:-1)*(near?23.1:54.6)
    x+=(near?5.3:7)*(1+.53*rnd())
    const y=(near?-6.42:-5.3)-rnd()*(near?4.8:5)
    const w=(near?.0412:.058)*(.68+rnd()*.38)
    const h=48+117*rnd()
    list.push({x,y,z,id:i+429,w,h})
  }
  function support(p:Pin){
    const {x,y,z,w,h,id}=p
    const [u,v]=c.screen([x,y,z])
    const k=c.focal*w/c.depth([x,y,z])
    if(u< -348||u>2268||c.depth([x,y,z])<4)return ''
    const a=Math.max(1,Math.abs(1-.00011*c.elevation**2))
    const pad=k*49*Math.abs(Math.sin(c.roll*Math.PI/180))+2
    top=Math.min(top,v-(Math.abs(c.roll)>90?404:h+120)*k*a-pad)
    bottom=Math.max(bottom,v+404*k*a+pad)
    let s=crown(t,id,h)
    s=shove(u,v,s,-c.roll,k,1,k*(1-.00011*c.elevation**2))
    return s
  }
  const bridge=list.map((p,i)=>{
    const q=list[i+1]
    if(!q)return ''
    const a=c.screen([p.x,p.y,p.z]),b=c.screen([q.x,q.y,q.z])
    if(Math.max(a[0],b[0])< -10||Math.min(a[0],b[0])>1930||c.depth([p.x,0,p.z])<3||c.depth([q.x,0,q.z])<3)return ''
    const k=Math.abs(a[0]-b[0])
    top=Math.min(top,a[1]-.012*k-2,b[1]-.012*k-2)
    bottom=Math.max(bottom,Math.max(a[1],b[1])+k*.434+8)
    const middle=pt((a[0]+b[0])*.5,(a[1]+b[1])*.5+k*.26)
    const draw='M'+xy(a)+'Q'+middle+' '+xy(b)
    const u=(i*7.191+t*.0026)%1
    const x=a[0]*(1-u)+b[0]*u,y=a[1]*(1-u)+b[1]*u+k*.52*u*(1-u)
    const tram=near&&i%3===2?shove(x,y,stroke('M0 0V8',navy,2)
       +path('M-11 21L-8 8H8L11 21Q0 37 -11 21Z','@jet',navy,1.154)
       +rect(-6,10,12,11,'@litGlass',navy,1.17)+stroke('M0 9V22',navy,1.454)
       +star(0,16,4.2,snow),0,k*.0034):''
    return stroke(draw,navy,k*.018)+stroke(draw,butter,k*.0081)
      +group('',stroke(draw,navy,k*.008),'translate(0 5)')+tram
  }).join('')
  const art=bridge+list.sort((a,b)=>c.depth([b.x,b.y,b.z])-c.depth([a.x,a.y,a.z])).map(support).join('')
  // A fully clipped opacity group cannot contribute. Avoid asking
  // the rasterizer for a zero-height offscreen backing surface.
  if(cull&&art&&(top>1080||bottom<0))return ''
  return group(near?'trams':'belfries',art,'',(near?.69:.391)*(.369+.631*clamp((c.width-7)/9)))
}

export function dawn(c:Camera,t:number,night:boolean){
  const r=stream(night?62324:82671)
  const rise=clamp((c.elevation-2)/21)
  const h=night?564-370*rise:608-266*rise
  const slide=night?(c.azimuth-159)*11:(c.azimuth-1.7)*12
  let s=rect(-8,-8,1936,1096,'@firstLight')
  const starfield=repeat(147,()=>{
    const x=r()*2920-488-slide*.63,y=r()*710-rise*221,k=.6+2.807*r()
    const a=(.449+.396*Math.sin(r()*34+.061*t))*(night?.953:.663)
    return k>3.02?star(x,y,k*2.53,snow,a):round(x,y,k*.614,'#fff9de',undefined,0,a)
  })
  s+=starfield
  const lightX=night?1342-slide:486-slide
  const lightY=h-(night?315:112)
  s+=radiance(lightX,lightY,t,night,night?121:152)
  const layer=(i:number)=>farClouds(t,night,i,slide,h)
  const rd=stream(4975)
  s+=repeat(38,()=>{
    const x=-562+rd()*3156-slide*.682+t*.174,y=rd()*614+35-221*rise,k=rd()**2
    return shove(x,y,path('M-193 0C-73 -1 -72 -5 -25 -5C-8 -5 9 -5 48 -3Q62 -2 251 1Q9 4 -193 0Z',night?ice:snow,undefined,0,rd()*.315),-2.39,.263+k*.693)
  })
  const halo=rotate(.064*t,repeat(3,i=>stroke(arc(243+i*9,38,187),night?ice:snow,.684+i*.157,.33))
    +repeat(11,i=>rotate(42+i*13.24,star(0,-252,i%3?3.2:7.1,night?ice:snow,.555))))
  s+=shove(lightX,lightY,halo)
  // Small asymmetric sprays hold the light above the center bank.
  const streaks=stream(night?349:1221)
  s+=repeat(16,i=>{
    const x=streaks()*2671-388-slide*.4+2.66*t,y=-115+streaks()*421-t*.658-32*rise
    return shove(x,y,stroke('M0 0Q22 -6 138 -82',night?ice:snow,.871,.233)
      +star(0,0,i%4?2.42:5.581,snow,.523),13,.314+streaks()*.637)
  })
  return group('firmament',s+layer(0))
}
export function stations(c:Camera,t:number,night:boolean,cull=false){
  const rise=clamp((c.elevation-2)/21)
  const h=night?564-370*rise:608-266*rise
  const slide=night?(c.azimuth-159)*11:(c.azimuth-1.7)*12
  return bank(c,night,t,false,cull)+farClouds(t,night,1,slide,h)
    +rect(-2,h-100,1925,413,'@mistStrip')+bank(c,night,t,true,cull)
    +rect(-4,0,1928,1080,'@fog')+farClouds(t,night,2,slide,h)
}
