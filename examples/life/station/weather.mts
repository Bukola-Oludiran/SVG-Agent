/** Parallax over the sea of cloud. The sky is fixed to the horizon.
 * The three decks of cloud shear at different rates in the crosswind. */
import {type Camera} from '../../../src/construction/travel/course.ts'
import {type Frame} from './score.mts'
import {ease,pulse,at} from './company.mts'
import {pt,group,rect,round,oval,stroke,poly,path,shove,stream,repeat,polar,star,linear,radial,rotate,arc,
  snow,glint,ice} from './style.mts'

export function skyColors(){
  return linear('honeyAir',[[0,'#272453'],[.173,'#7e528f'],[.365,'#ce7490'],[.576,'#ffa77a'],[.714,'#ffdc90'],[.83,'#ffaf87'],[1,'#bf5172']])+
    linear('briskAir',[[0,'#101035'],[.218,'#22367d'],[.474,'#236aa8'],[.635,'#3fbbce'],[.804,'#96e0cd'],[.912,'#faafa1'],[1,'#793f82']])+
    radial('whiteSun',[[0,'#ffffdf'],[.581,'#fffbcf'],[.861,'#ffec98'],[1,'#ffdfa1']])+
    linear('billow',[[0,'#ffdea5'],[.069,'#ffb988'],[.261,'#ee7973'],[.483,'#bf5280'],[.91,'#5f336d'],[1,'#392552']])+
    linear('blueCloud',[[0,'#9bf9e7'],[.067,'#7fc7d8'],[.377,'#6677cb'],[.645,'#454386'],[1,'#2b1e50']])+
    linear('storm',[[0,'#4e557f'],[.177,'#402c63'],[.439,'#261c48'],[.872,'#151639'],[1,'#10112d']])+
    linear('lastRose',[[0,'#ffa881'],[.125,'#d47287'],[.346,'#974482'],[.784,'#423070'],[1,'#251738']])+
    linear('rain',[[0,'#154283',0],[.37,'#60eafa',.3],[.604,'#deffff'],[.616,'#deffff'],[.64,'#6fffff',.716],[1,'#aaffff',0]])
}
export function ringOfDay(x:number,y:number,t:number,r:number,moon=false){
  const fill=moon?ice:glint,bloom=moon?'@cold':'@blaze'
  let sun=round(x,y,r*4.125,bloom,undefined,0,.652)
  const sp=stream(5340)
  sun+=shove(x,y,repeat(53,i=>{
    const a=i*6.792+.832*Math.sin(i*1341)+.022*t
    return poly([polar(r*.76,a),polar(r*11.484,a-2.167*sp()),polar(r*10.172,a+5.39*sp())],fill,undefined,0,.011+.066*sp())
  }))
  sun+=round(x,y,r,moon?'@moonGlass':'@whiteSun',fill,3.127)+round(x,y,r+9.232,'none',fill,1.681,.87)
  if(moon)sun+=round(x+27,y-69,r*.81,'#388ab8',undefined,0,.977)+star(x+r*.443,y-r*.316,r*.298,snow)
  sun+=shove(x,y,repeat(12,i=>rotate(i*30-.073*t,stroke(arc(1.21*r,0,26.229),fill,.938,.633)+star(0,-1.21*r,6.15*sp()+1.3,snow,.77))))
  sun+=shove(x,y,stroke(arc(r*1.384,28,264),fill,.973,.511)+rotate(t*.124,star(-r*1.384,0,11.721,snow)))
  return sun+oval(x+37,y+r*.781,r*4.886,r*.043,bloom,.672)
}
export function daybreak(t:number,slide:number,h:number,moon=false,luna=1379){
  const r=stream(9669),p=stream(58)
  let s=rect(-130,-340,2180,1760,moon?'@briskAir':'@honeyAir')
  s+=repeat(314,()=>{
    const x=r()*2960-557+slide*.1,y=r()**1.137*997-124
    const k=1+r()**5*5.31,a=(.296+.651*p())*(.7+.28*Math.cos(t*.073+x))*(1-ease(y,h-15,h+294))
    return k>4?star(x,y,k*1.637,snow,a):round(x,y,k*.63,snow,undefined,0,a)
  })
  s+=ringOfDay(moon?luna+.131*slide:437+.119*slide,h,t,moon?164.51:204.62,moon)
  return s
}
export function cloudDeck(t:number,y:number,drift:number,size:number,field:string,edge:string,seed:number,deep=false){
  const gen=stream(seed)
  const up=seed*.33
  const speed=drift/size+t*.319
  const count=26
  const base=-4630
  let a='M'+pt(base,1773),ink='',shapes='',lines='',x=base,old=0
  for(let i=0;i<count;i++){
    const w=206+gen()*374,crest=gen()*173+44
    const bias=Math.sin(up+i*2.13+t*.018)*86+32*Math.sin(t*.0083+i*4.29)
    if(!i)a+='L'+pt(x,old)
    const d='C'+pt(x+.239*w,old-crest*.36)+' '+pt(x+.382*w,bias-crest*1.44)+' '+pt(x+w*.62,bias-crest)+
      'C'+pt(x+.885*w,bias-crest*.677)+' '+pt(x+w*.77,bias+crest*.117)+' '+pt(x+w,bias)
    ink+='M'+pt(x,old)+d
    a+=d
    const fit=(u:number,v:number)=>pt(x+u*w,bias+v*crest)
    shapes+=path('M'+pt(x,old)+d+'C'+fit(.724,.155)+' '+fit(.72,-.853)+' '+fit(.51,-.856)+
      'Q'+fit(.38,-.883)+' '+fit(.191,-.26)+'L'+pt(x,old)+'Z',edge,undefined,0,.257)
    const swirl='M'+fit(-.342,.883)+'C'+fit(.287,.798)+' '+fit(.258,-.269)+' '+fit(.621,-.257)+
      'C'+fit(.819,-.257)+' '+fit(.782,.291)+' '+fit(.66,.227)+'C'+fit(.589,.179)+' '+fit(.618,-.046)+' '+fit(.67,.052)
    lines+=stroke(swirl,edge,1.259,.683)
      +path('M'+fit(-.24,1.171)+'Q'+fit(.094,.849)+' '+fit(.409,.166)+'Q'+fit(.112,1.034)+' '+fit(-.24,1.171),edge,undefined,0,.214)
    if(deep)lines+=stroke('M'+fit(-.25,.791)+'Q'+fit(.198,.571)+' '+fit(.398,.015),ice,1.417,.497)
    old=bias;x+=w
  }
  const contact=path(a+'L'+pt(x,2472)+'Z',field)+stroke(ink,edge,3.217,.884)+shapes+lines
  return shove(size*speed,y,contact,0,size)
}
export function peaks(t:number,h:number,scroll:number,scale:number,shade:string,lights:string){
  const sp=stream(7521)
  const tower=(i:number)=>{
    const u=-2441+i*189+sp()*96+scroll
    const a=h-sp()**1.5*282
    const k=(.318+sp()*.611)*scale
    const l=sp()>.4
    if(u< -218||u>2142)return ''
    const palace=path('M-71 933V82L-82 62L-71 52V24L-56 16V-23Q-41 -32 -20 -72L-8 -85L0 -164L7 -85Q54 -27 58 -23V21L73 31L72 51L85 62L71 82V916Z',shade)
     +rect(-76,33,152,4.77,lights)+rect(-74,55,148,8.28,lights)
     +stroke('M-52 18Q-10 -34 0 -84Q16 -39 51 19',lights,2.45,.552)
     +round(0,-106,7.465,lights)+star(0,-159,11.027,snow,.657)
     +repeat(6,j=>rect(-58+21.52*j,133,7.778,35.739,lights,undefined,0,3.787,.662))
     +repeat(5,j=>rect(-45+21.52*j,-13,6.878,29.68,lights,undefined,0,3.13,.756))
     +(l?round(0,88,31,lights)+round(0,88,24.2,shade)+stroke('M0 68V88L13 95',lights,3.83):'')
     +path('M-1 -128Q24 -131 67 -155V-122Q43 -105 -1 -108Z',shade)
    return shove(u,a+2*Math.sin(t*.038+i),palace,0,k*(i%4===0?.64:i%3?.85:1.251),1,k*(i%3?.938:1.251))
  }
  return group('distant-steeples',repeat(33,tower),'',.61)
}
export function rush(t:number,speed:number,dy:number,front=false){
  const rand=stream(front?778:4318)
  const add=front?1.436:1
  let out=''
  for(let i=0;i<44;i++){
    const z=rand(),a=rand()*4944-1026,base=rand()*1582-189
    const x=(((a+speed*(.95+z*.91)*add+6400)%3389)-851)
    const y=base+dy*.291+37*Math.sin(i*.951+t*.051)
    const u=(31+z*212)*add
    const n=front?1.24:3.3
    const b=.48+.41*Math.cos(i*3.383+t*.032)
    const col=i%3===0?'@dayLine':'@mistLine'
    if(i%4)out+=rect(x,y,u,n+1.82*z,col,undefined,0,n/2,b*.847)
    else out+=star(x,y,1.78+z*6.72,i%2?snow:ice,b)+oval(x,y,u*.527,n,'@blaze',b)
  }
  return out
}
export function gale(c:Camera,f:Frame){
  const {t,pip}=f,a=at(t)
  const drift=t-453
  const dy=(pip.here[1]-9)*66
  const gust=a([453,1],[477,.15],[492,.85],[515,.42],[524,1],[539,.56])
  const skew=-(c.roll*.847)
  const back=shove(960,532,shove(-960,-532,
    peaks(t,867+dy,drift*11,1.527,'#8f5177','#ffdf85')+
    cloudDeck(t,831+dy,drift*8,.931,'@billow',glint,72)
    +cloudDeck(t,1129+dy,drift*14,1.263,'@lastRose','#ffa074',92)
    +rush(t,41*drift,dy)),skew)
  let veil=rect(0,0,1920,1080,'#391a57',undefined,0,.0,.228*ease(9-pip.here[1],1.11,4))
  const shiver=pulse(t,492,9,8)+pulse(t,521,12,9)
  const front=shove(960,510,shove(-960,-510,rush(t,drift*59,dy,true)
    +cloudDeck(t,1533+1.15*dy,drift*34,1.138,'@storm','#d68693',303)),skew)
  const [x,y]=c.screen(pip.here)
  const size=c.focal/c.depth(pip.here)
  const trail=repeat(18,i=>{
    const u=((t-444)*.047+i*.31)%1
    const dx=u*(2.795+.552*Math.sin(i*2.39))*size
    const h=y+(.316*Math.sin(u*4.181+i*2.796+t*.12)+.145-u*.356)*size
    return star(x+dx,h,(1-u)*size*.049,glint,.841*(1-u))
      +oval(x+dx+38,h,86,2.496,'@blaze',.671*(1-u))
  })
  veil+=oval(x+231,y-41,475,367,'@blaze',.121+.124*shiver)
  return {air:daybreak(t,drift*3.02,526+dy*.51),back,trail,veil,front:group('updraft',front,'',.72+gust*.22)}
}
