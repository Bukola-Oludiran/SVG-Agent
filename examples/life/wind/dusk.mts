/** The old canal below the workshop. Four distances share the same
 * horizon. The arch is a fifth plane close to the camera. */
import {type P,n,pt,linear,radial,glow,rect,path,poly,stroke,oval,round,arc,
  ink,sun,milk,group,shove,repeat,star,stream,rotate} from './ink.mts'
import {gold,edge,pin,jewel,leafMark,wheel} from './metal.mts'
import type {Frame} from './scene.mts'
import {ease} from '../../../src/construction/winding/spring.ts'
export const duskDefs=()=>
  linear('sky',[[0,'#111638'],[.135,'#21335b'],[.36,'#544f80'],[.512,'#b56983'],[.631,'#ec8a6f'],[.727,'#ffd993'],[1,'#cf615f']])
  +linear('after',[[0,'#121339'],[.24,'#183966'],[.56,'#5b5686'],[.77,'#c16d8d'],[1,'#de765a']])
  +linear('fog',[[0,'#fff1aa',0],[1,'#ffdec6',.64]])
  +linear('bank1',[[0,'#b16670'],[.51,'#cb7271'],[1,'#e59577']])
  +linear('bank2',[[0,'#6b4765'],[.6,'#9c5068'],[1,'#c96964']])
  +linear('bank3',[[0,'#3c3157'],[.26,'#644061'],[.78,'#854062'],[1,'#9d5267']])
  +linear('bank4',[[0,'#352449'],[.312,'#3a2b51'],[1,'#71395a']])
  +radial('sky-heat',[[0,'#ffeba9',.986],[.219,'#ffb35e',.827],[.448,'#ffab69',.527],[.69,'#f68578',.257],[1,'#d25b78',0]])
  +radial('sunrise',[[0,'#ffdb62',.926],[.312,'#ffab4a',.632],[.629,'#ff8d41',.288],[1,'#ed5b6a',0]])
  +radial('halo',[[0,'#fffcd5',1],[.121,'#fff3ab',.882],[.334,'#ffdb72',.52],[.59,'#ffbe5f',.214],[1,'#fe885d',0]])
  +linear('cloud',[[0,'#393566'],[.571,'#864c76'],[.923,'#f57571'],[1,'#ffbc72']],.05,.997)
  +linear('river',[[0,'#ffd08a'],[.55,'#ca7578'],[1,'#564672']])
  +linear('stained',[[0,'#7472a7',.52],[.41,'#406990',.04],[.832,'#492356',0],[1,'#e3a466',.22]])
  +linear('rib',[[0,'#85566e'],[.202,'#573c60'],[.455,'#2f2847'],[.833,'#1b1c38'],[1,'#422346']],.527,.84)
  +radial('vignette',[[0,'#151124',0],[.495,'#16152e',0],[.81,'#0a0a21',.238],[1,'#10061b',.462]],.459,.448,.736)
  +radial('near-focus',[[0,'#ffc472'],[.25,'#d98560'],[.72,'#875370'],[1,'#3b3055']],.392,.584,.681)
  +glow('candle','#ffc168')+glow('warm-dust','#ffec90')+glow('cool-dust','#a5ffed')

function skyline(seed:number,key:string,density:number,lit:number){
  const random=stream(seed)
  let silhouette='',detail='',x=-380,i=0
  while(x<2300){
    const w=(16+random()*46)*density,h=(33+random()*127)*density,y=-h
    const center=x+w*.5,kind=Math.floor(random()*9)
    const points:P[]=[[x,12],[x,y]]
    if(kind===1||kind===7||kind===5){
      points.push([x-.099*w,y+2],[center,y-.681*w],[x+1.12*w,y+2])
      if(kind===5){
        detail+=rect(x+.169*w,y-.493*w,.125*w,.52*w,key)+stroke('M'+pt(center,y-.69*w)+'v-13',key,1.052)
      }
    }else if(kind===2){
      points.push([x-w*.07,y],[x+w*.16,y-.23*w],[x+w*.25,y-w*.68],[center,y-w*1.619],[x+.76*w,y-w*.68],[x+w*.85,y-.23*w],[x+1.073*w,y])
      detail+=stroke('M'+pt(center,y-1.534*w)+'v-21',key,1.281)
    }else if(kind===3||kind===6){
      silhouette+=oval(center,y,w*.458,w*(kind===6?.562:.415),key)+rect(center-.06*w,y-w*.77,w*.12,w*.57,key)
      detail+=round(center,y-.741*w,w*.085,key)+stroke('M'+pt(center,y-.766*w)+'v-16',key,1.25)
    }else if(kind===4){
      for(let j=0;j<3;j++)points.push([x+w*j/3,y],[x+w*(j+1)/3,y-12*density])
    }
    points.push([x+w,y],[x+w,12])
    silhouette+=poly(points,key)
    if(lit>0){
      const panes=2+Math.floor(w/19)
      for(let j=0;j<panes;j++){
        const xx=x+w*(j+.5)/panes
        for(let k=0;k<Math.ceil(h/24);k++){
          const yy=y+11+k*20
          if(random()>.427||yy>-3)continue
          detail+=rect(xx,yy,random()*2.3+2,random()*3+3.8,random()>.26?'#ffd37b':'#fab690',undefined,0,.75,lit*(.38+random()*.58))
        }
      }
      if(i%7===0)detail+=oval(center,y-7,2,2,'#ffc475',.59*lit)
    }
    x+=w-.98;i++
  }
  return silhouette+detail
}
function landmark(x:number,y:number,s:number,c:string){
  const tiers=path('M-8 -64L-7 -127L0 -181L7 -127L8 -64Z M-25 0L-21 -63Q-37 -86 -20 -86Q-20 -114 0 -121Q23 -113 21 -86Q36 -84 19 -62L25 0Z',c)
    +rect(-23,-82,46,7,c)+rect(-26,-53,52,5,c)+round(0,-184,3.6,c)
  const crown=stroke('M0 -187V-206M-8 -201H8',c,2.35)+round(0,-205,3.72,'#ffab65')
    +round(0,-205,14,'@candle',undefined,0,.705)
  const glass=repeat(3,i=>shove(-10+10*i,-73,path('M-2 9V0Q0 -4 2 0V9Z','#ffc87c',undefined,0,.687)))
  return shove(x,y,tiers+crown+glass,0,s)
}
function port(f:Frame,x:number,y:number,k:number){
  const {t,azimuth}=f
  const drift=azimuth*3.711
  const layer=(i:number,w:number,z:number)=>shove(drift*(.56+i*.34)-71,y+z*k,
    skyline(i*459+127,'@bank'+i,w,i*.211),0,1,1,k)
  const city1=layer(1,.74,15)
  const city2=layer(2,.934,44)+landmark(421+drift,y+21,1.243,'#834563')+landmark(1382+drift,y+33,1.097,'#844262')
  const viaduct=shove(drift-126,y+3*k,
    rect(0,-3,2418,8,'#854a61')+repeat(14,i=>shove(i*176,0,
      path('M0 79V1H176V79H168C162 -3 14 -3 8 79Z','#854a61')
      +stroke('M0 0V-14H176V0','#8b4760',2.56)
      +rect(-2,-21,5,24,'#673b58')+round(0,-22,3,milk)+round(0,-22,16,'@candle'))),0,1,1,.746*k)
  const random=stream(4513)
  const glints=repeat(168,i=>{
    const u=random(),v=random()
    const d=(u-.5)*(v*566+165)
    return oval(x+d+Math.sin(i*.528+t*.056)*7,y+(v*94+8)*k,7+random()*29,.72+random()*1.54,milk,.23+random()*.523)
  })
  const near=layer(3,.787,164)+layer(4,.624,231)
  return city1+city2+rect(-20,y,1960,177*k,'@river')+glints+viaduct+near
}
function clouds(x:number,y:number,t:number){
  const random=stream(601)
  const group1=repeat(17,i=>{
    const u=i%2===0,dx=u?x+202+random()*731:x-235-random()*807
    const h=y-58-random()*332
    const s=(.508+random()*.857)*(u?-1:1)
    const edge=path('M-422 6Q-148 -17 -75 -12Q-32 -49 0 -41Q30 -37 49 -20Q96 -38 137 -8Q180 -10 235 7C117 11 -211 14 -422 6Z','@cloud',undefined,0,.42)
    const lit=path('M-211 8Q116 3 234 6Q152 11 -211 8Z','#ffbc86',undefined,0,.623)
    return shove(dx+t*.041,h,edge+lit,0,s,1,.39+random()*.526)
  })
  const wisps=repeat(17,i=>oval(random()*1960+t*.061,y-random()*124,22+random()*147,.755+random()*2.44,i%2?'#ffb57e':'#ffc18c',.251))
  return group1+wisps
}
function dusk(f:Frame){
  const {t,lens}=f,wide=lens==='rise'||lens==='coda',intro=lens==='portrait',close=lens==='socket'
  const x=(wide?1073:intro?1251:932)-(t-87)*.067
  const y=(wide?535:intro?492:358)+t*.114
  const k=wide?1.028:intro?1.736:1.461
  const sky=rect(0,0,1920,1080,'@sky')+rect(0,0,1920,1080,'@after',undefined,0,0,.13+.232*ease(t,86,455))
  const random=stream(26773)
  const stars=repeat(208,i=>{
    const x=12+random()*1896,y=12+random()*437
    const a=(.286+.614*random())*(.83+.17*Math.cos(t*.061+i*.443))
    return i%14?round(x,y,random()+.506,'#dedcf6',undefined,0,a):round(x,y,11,'@cool-dust',undefined,0,a*.387)+star(x,y,random()*3.2+1.56,milk,a)
  })
  const heat=oval(x,y,1167,671,'@sky-heat',.867)
  const sunR=wide?48:intro?73:81
  const lamp=oval(x,y,sunR*5.6,sunR*5.6,'@halo')+round(x,y,sunR,'#fff7bc',undefined,0,.98)
  const city=port(f,x,y+(wide?128:176)*k,k)
  const distant=sky+stars+heat+clouds(x,y,t)+lamp+city+oval(x,y,492,352,'@halo',.638)
  if(close)return rect(0,0,1920,1080,'@near-focus')+oval(365,477,977,771,'@sky-heat',.543)+repeat(27,i=>{
    const x=random()*1530,y=random()*1117,r=11+random()*101
    return round(x,y,r,i%3?'#ffb461':'#fff1ab',undefined,0,.036+.118*random())+round(x,y,r*1.91,'@candle',undefined,0,.261)
  })
  const rays=shove(x,y,repeat(21,()=>{
    const a=random()*360,l=(.61+random()*.83)*sunR*9
    const width=random()*23
    return rotate(a,poly([[0,0],[-width,-l],[width,-l]],milk,undefined,0,.015+.024*random()))
  }))
  const goldSky=oval(x,y+93,587,569,'@sunrise',.767)
  return distant+goldSky+rays+round(x,y,sunR,'#fffac4',undefined,0,.975)
    +oval(x,y,135,131,'@warm-dust',.411)
}

/** The high arc is brass with rays cut into the two stepped bands. */
function arch(f:Frame){
  const {lens,azimuth,t}=f
  if(lens==='socket')return ''
  const wide=lens==='rise'||lens==='coda'
  const tilt=azimuth*.235
  const x=wide?892+azimuth*5.62:894+(azimuth-19)*4.43,y=wide?737:1061
  const r=wide?748:1245
  const archway=rotate(tilt,
    path('M-2130 -1335 H2130V1080H787V0A787 787 0 0 0 -787 0V1080H-2130Z','@rib',ink,5.131)
    +stroke(arc(794,-90,90),ink,66)
    +stroke(arc(794,-90,90),'@rib',61)
    +stroke(arc(821,-90,90),'#bc6453',6.544)
    +stroke(arc(779,-90,90),'#211730',23)
    +stroke(arc(773,-90,90),'#c77959',5.433)
    +stroke(arc(762,-90,90),'#f4aa60',1.374)
    +stroke(arc(815,-90,90),'#dfa169',1.98)
    +repeat(25,i=>rotate(i*7.5-90,i%4?pin(0,-801,5.132,false,57):jewel(0,-797,12.495))))
  const glass=round(0,0,763,'@stained',undefined,0,.467)+repeat(3,i=>stroke(arc(632+i*17,-90,90),'#ffce89',i===0?2.33:1.661,.396))
  const scale=repeat(145,i=>rotate(i*1.25-90,stroke(i%6?'M0 -658V-648':'M0 -663V-637','#ffce85',i%6?1.17:2.16,.723)))
    +repeat(13,i=>rotate(i*15-90,stroke('M0 -626 V-608 M-11 -620 H11','#fcbd82',1.204,.649)
      +leafMark(0,-704,0,16,gold,.7)+round(0,-704,24.1,'@candle',undefined,0,.62)))
  const spokes=repeat(7,i=>rotate(i*30-90,
    stroke('M0 -770V-689','#552744',12.96)+stroke('M0 -770V-696','#ee9856',2.88)
    +path('M-35 -764L0 -694L35 -764L23 -764L0 -729L-23 -764Z','@rib',ink,2.31)+pin(0,-731,8.61,true)))
  const outside=shove(x,y,glass+scale+spokes+archway,0,r/768)
  const banks=repeat(2,i=>{
    const xx=(i?2018:-75)+tilt*4.7
    const yy=i?489:511
    return shove(xx,yy,wheel(226,39,8,13+i*7+t*.009,'@rib',ink,2.16)
      +rotate(t*.011,wheel(142,26,5,7,'@trim',ink,2.617))
      +pin(0,0,74,false,31),0,wide?1.114:1.19,.84)
  })
  const rails=wide?shove(0,825,
    rect(-8,0,1936,96,'@case',ink,2.516)+rect(0,-9,1920,10,edge,ink,1.85)
    +stroke('M0 22H1920',sun,2,.396)+stroke('M0 77H1920',sun,3.151,.41)
    +repeat(37,i=>shove(i*57.5-47,46,path('M0 -16L13 0L0 16L-13 0Z','#13172c','#6b4357',2.26)
      +round(0,0,4.26,'#ffa861')+round(0,0,18.473,'@bloom',undefined,0,.564))))
    :rect(0,975,1920,111,'@case')
  return outside+banks+rails
}
function chains(f:Frame){
  if(f.lens==='socket')return ''
  const {t,lens}=f,w=lens==='rise'||lens==='coda'
  const hang=(x:number,y:number,a:number,k:number)=>{
    const l=y/k
    return shove(x,0,
      stroke('M0 -26V'+n(l),ink,7.876)+stroke('M-1.6 -26V'+n(l),'#c08860',1.784)
      +repeat(Math.max(1,Math.floor(l/36)),i=>pin(0,i*36,5.63,false,90))
      +shove(0,l,round(0,0,22,'@rib',ink,2.29)+jewel(0,0,12,.7)+path('M0 13L16 44L0 89L-16 44Z','@glass',ink,3.104)
        +poly([[0,13],[13,42],[0,87]],'#72fbdd',sun,1.22,.67)+star(5,32,13,'#ffefac',.84)
        +round(0,46,69,'@ice',undefined,0,.168)),a,k)
  }
  const a=1.14*Math.sin(t*.035)
  return hang(86,w?381:298,a,1.05)+hang(186,w?221:104,a*.82+1,.715)
    +hang(1781,w?292:167,-a*.81,.814)+hang(1884,w?480:721,-a*.727-.831,1.27)
}
export function windowArt(f:Frame){
  return group('through-glass',dusk(f)+arch(f)+chains(f))
}
