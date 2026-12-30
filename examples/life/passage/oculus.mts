import {gate} from './architecture.mts'
/** Twelve wheel seats and six pairs of vanes. All the gears revolve
 * around fixed pivots. The gate's wings repeat the bird's enamel work. */
import {ink,milk,sun,rect,group,shove,rotate,arc,path,stroke,star,round,oval,rim,repeat,stream,polar,linear,radial,tau} from '../wind/ink.mts'
import {gold,edge,wheel,pin,jewel} from '../wind/metal.mts'
import {ease} from '../../../src/construction/winding/spring.ts'
import {lerp} from '../../../src/construction/space.ts'
import {foam,pear,jade} from './sky.mts'
export const gateDefs=()=>
  radial('door',[[0,'#fff3ad'],[.133,'#ffba65'],[.316,'#e47579'],[.491,'#766596'],[.688,'#2e4b82'],[.847,'#154575'],[1,'#092041']],.483,.655,.558)
  +linear('glass-arch',[[0,'#674177'],[.256,'#1d2952'],[.647,'#1c1b42'],[.856,'#2b3757'],[1,'#10849c']])
  +linear('night-feather',[[0,'#1cded7'],[.151,'#117fa4'],[.234,'#213e71'],[.461,'#151b46'],[.512,'#112044'],[.714,'#155a84'],[1,'#37e5cd']],.238,.887)
  +linear('gate-gold',[[0,'#fff9b6'],[.176,'#ffbf53'],[.394,'#bc573d'],[.641,'#713453'],[.82,'#d56c43'],[1,'#ffc961']],.293,.861)
  +linear('crown-blue',[[0,'#0e2e61'],[.453,'#155c8c'],[.73,'#147b9d'],[1,'#63f5d8']])
  +linear('intake',[[0,'#c8fff2',.998],[.093,'#86f9ff',.834],[.252,'#3de2f3',.897],[.733,'#1471bb',.613],[1,'#114c93',0]])
  +linear('light-thread',[[0,'#ffffbf',0],[.28,'#ffe5a2',.863],[.527,'#e2fff4'],[.776,'#5ef3ff',.782],[1,'#6aeaff',0]])
const ringGold='@gate-gold',dark='#111636'
function vane(w:number,i:number){
  const root=stroke('M0 0L128 -3',ink,23)+stroke('M1 0L127 -3',gold,16)
  const outer=path('M68 0C164 -101 393 9 581 -154C513 -48 385 76 116 36L73 17Z','@night-feather',ink,5.8)
    +stroke('M71 -1C181 -100 390 6 575 -149C492 -6 310 68 116 33',ringGold,4.414)
    +path('M92 -9C182 -69 342 14 549 -128C439 -36 246 1 92 -9Z',i%2?'#23bbb5':'#337ca3')
    +path('M172 -8Q281 6 433 -63Q305 -29 222 -29Q160 -31 118 -24Z','@quill')
    +stroke('M91 5Q350 40 561 -133',foam,2.244,.885)
    +path('M127 11 Q248 29 402 -27 Q304 33 127 17Z',i%2?sun:'#54e8cf')
    +stroke('M136 -29Q195 -44 253 -36 M145 -24Q166 -28 184 -28',pear,2.311)
  const ring=shove(318,-13,oval(0,0,50,17,ink,1,gold,3.554)
    +oval(0,0,29,10.83,'@gem',1,foam,1.032)+star(-8,-3,9,pear),-10)
  const pearls=repeat(7,j=>round(259-j*15,-11,3.17-j*.26,j%2?milk:foam))
  const bearing=round(79,0,29,'@marine',ink,3)+jewel(79,0,19,.578)
  const angle=16-i*9.88-ease(w,631+i*3.57,689+i*3.4)*(16+i*1.131)+1.136*Math.cos(w*.045-i)
  return rotate(angle,root+outer+pearls+ring+bearing)
}
export function vanes(w:number){
  const goldLeaf=path('M-4 -13Q22 -110 96 -116Q59 -35 7 4Z',ringGold,ink,4.05)+stroke('M2 -2Q57 -80 83 -101',milk,2.247)
  const cog=wheel(147,36,8,-w*.682,'@glass-arch',ink,3.126)
    +wheel(97,30,6,w*.823,gold,ink,1.331)+round(0,0,64,dark,gold,6)
    +rim(55,jade,2.414)+jewel(0,0,39,.997)+star(0,0,22,milk)
  const cables=stroke('M-95 173Q260 -86 442 -212 M-80 213Q251 -59 547 -285','#62304a',6.665)
    +stroke('M-95 173Q260 -86 442 -212 M-80 213Q251 -59 547 -285',gold,3.143)
  const blades=repeat(6,i=>shove(i*2,-i*4,vane(w,i),0,1-i*.051))
  const jewelCase=shove(45,4,cog,0,.774)+shove(67,69,goldLeaf,76,.61)
  const single=shove(283,56,cables+blades+jewelCase)
  return group('feather-gears',single+group('mirrored-wing',single,'scale(-1 1)'))
}
function portal(w:number){
  const r=stream(90918)
  const clock=round(0,0,294,'@door',ink,3)
  const stars=repeat(196,i=>{
    const [x,y]=polar(Math.sqrt(r())*277,r()*360)
    const a=.43+.517*Math.cos(tau*r()+w*.047)**2
    return i%9===2?star(x,y,4.81+r()*6.75,pear,a):round(x,y,.311+r()*1.682,foam,undefined,0,a)
  })
  const sparks=rotate(w*.3,repeat(12,i=>rotate(i*30,stroke('M0 -256Q42 -147 1 -1Q33 -144 0 -256',foam,1,.22))))
  const goldLight=round(0,58,178,'@helios',undefined,0,.83)
    +round(0,51,97,'@signal-glow',undefined,0,.911)+star(0,52,46,pear,.93)
  // Inside the arch, the high river winds through suspended terraces.
  const road=path('M-92 291C-3 235 166 167 52 129C-14 103 -119 128 -67 83Q-35 54 -3 57Q-85 97 -8 87C197 72 249 175 72 294Z','@intake')
    +stroke('M-72 287C31 225 183 167 52 129C-14 103 -119 128 -67 83Q-35 54 -3 57',foam,4.241,.793)
    +stroke('M-46 277 C145 174 169 124 -15 107Q-110 102 -21 66',milk,1.646,.847)
    +stroke('M-2 279C121 210 205 116 40 101 M14 291C177 203 190 120 72 97',foam,1.813,.851)
  const waterfront=path('M44 115L80 111L136 121L176 108L212 108L212 153L153 155L112 154L44 118Z','#393062')
    +repeat(5,i=>shove(86+i*24,123+i*3,rect(-14,-11,28,20,dark)+stroke('M-8 -7H5 M-8 -3H10 M-8 3H3',milk,.651)))
  const arcades=repeat(2,i=>group('far-quay',waterfront+repeat(7,j=>{
    const k=j%3===1?.686:.336
    const t=rect(-9,-2,18,38,dark)+path('M-9 0V-81L-16 -88L-8 -91L0 -148L9 -91L15 -89L9 -81V0Z',dark)
      +stroke('M-6 -85V-19 M1 -81V-34',sun,1.439)+star(0,-144,7,pear)
    const x=44+j*27
    return shove(x,119+.021*(j-2)**3,t,0,k+.079*j)
  })+path('M42 111Q128 111 215 144L180 186L166 148L142 141L123 178L100 126L55 124Z','#1b1942')
    +stroke('M43 111Q147 113 207 143',milk,1.177),i?'scale(-1 1)':'',.815))
  const glints=repeat(31,i=>{
    const u=((w*.024+i/31)%1),x=104*Math.sin(u*6.57-.163)*Math.pow(1-u,.573)
    const y=lerp(266,51,u)
    return star(x,y,1.78+3.65*r(),i%3?foam:pear,Math.sin(u*Math.PI))
  })
  const bright=shove(0,-103,path('M-6 -58C-53 -46 -74 11 -38 44Q-6 77 36 48Q56 32 59 9Q23 36 -4 12Q-33 -11 -6 -58Z','@swan',milk,2.188)
    +star(9,-20,12,pear)+star(32,-27,4.351,foam)+round(0,0,111,'@glacier',undefined,0,.518))
  return clock+stars+sparks+goldLight+arcades+road+glints+bright
}
export function clockGate(w:number){
  const main=round(0,0,386,'@glacier',undefined,0,.812)
    +wheel(368,72,0,w*.114,ringGold,dark,3.011)
    +round(0,0,339,'@glass-arch',ink,4.435)+rim(333,gold,4.16)
    +round(0,0,298,'#2f1942',milk,2.416)+portal(w)
  const face=repeat(72,i=>{
    const important=i%6===0
    const mark=important?path('M-11 -316L0 -352L11 -316L0 -283Z',gold,ink,1.711)
      +jewel(0,-317,10.576,.493):path('M0 -326L4 -316L0 -305L-4 -316Z',i%3?sun:foam,ink,1.162)
    return rotate(5*i,mark)
  })
  const orbital=rotate(-w*.133,repeat(96,j=>rotate(j*3.75,stroke('M0 -292v'+(j%4===0?14:6),j%4===0?milk:foam,1.459,.796))))
  const trim=rim(290,ringGold,5.883)+rim(285,foam,1.869,.917)+rim(gate.inner,foam,.917,.537)
    +rim(381,gold,2.307,.778)+rim(gate.outer,foam,1.161,.639)+stroke(arc(405,222,365),milk,1.489,.758)
  const pivot=repeat(6,i=>rotate(i*60,shove(0,-363,wheel(35.79,17,5,-w*.449+i*16.357,edge,ink,1.4)
    +pin(0,0,12,true)+round(0,0,48,'@glacier',undefined,0,.806))))
  const crown=path('M-75 -333 Q-21 -351 0 -459 Q22 -352 76 -334L0 -321Z','@night-feather',gold,4)
    +path('M0 -447L18 -358L0 -328L-18 -358Z',gold,ink,2)
    +jewel(0,-367,19.778,1)+star(0,-456,19.282,pear)
  const moments=repeat(12,i=>{
    const k=ease(w,648+i*4.16,656+i*4.16)
    return rotate(i*30,round(0,-317,38,'@glacier',undefined,0,.922*k)+star(0,-317,11.471,foam,k))
  })
  return group('moon-gate',main+face+orbital+trim+pivot+crown+moments)
}
