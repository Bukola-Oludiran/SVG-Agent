/** Two decks of cloud with a bright slot of air between them. The
 * spirals on the forward bank follow the arcs of the clock springs. */
import {air,upper} from './sky.mts'
import type {Frame} from './timeline.mts'
import {lerp,clamp,op,repeat,stream,group,shove,stroke,path,round,oval,star,rect,pt,pearl,lightBlue,milk} from './paper.mts'
type Air=ReturnType<typeof air>
const sweeps=[
  'M-443 73Q-409 11 -333 22C-345 -38 -267 -91 -219 -63C-208 -108 -166 -158 -92 -141C-11 -242 136 -165 118 -84C181 -123 241 -84 249 -27C285 -45 318 -34 329 -7Q411 -31 482 62',
  'M-492 9Q-402 -57 -331 -42C-319 -64 -295 -83 -256 -72C-217 -174 -98 -146 -84 -108Q-35 -139 12 -116C31 -185 179 -192 202 -75C221 -102 271 -82 291 -43Q335 -63 358 -21C390 -44 474 -35 513 29',
  'M-495 81C-451 7 -370 -5 -333 8Q-316 -53 -248 -57C-247 -175 -88 -206 -27 -94Q4 -118 53 -63C72 -115 151 -143 195 -77C232 -86 260 -82 273 -53C317 -69 336 -50 350 -23C386 -39 461 -24 499 22'
]
function bank(m:Air,seed:number,deck:number){
  const {day}=m,i=seed%3,bg=deck===0,line=sweeps[i]!
  const left=[[-443,73],[-492,9],[-495,81]][i]!
  const roll='M-689 316C-791 223 -717 109 -631 158Q-577 39 -531 92Q-535 23 '+pt(left[0]!,left[1]!)
    +line.replace(/^M[^QC]+/,'')+'Q592 -1 616 99 Q737 79 727 197 C787 198 863 322 723 371'
  const fill=roll+'Q547 534 918 974H-794Q-481 398 -689 316Z'
  const shadow=op('#452762','#ac638c',day),rim=op('#ffa6a2','#ffffcf',day)
  const body=path(fill,bg?'@deckA':deck===1?'@deckB':'@deckC')
  const high=stroke(roll,pearl,bg?3.645:4.822,bg?.853:.584)
    +shove(0,4,stroke(roll,rim,bg?3.246:7.617,.391))
  const swirl=path('M-405 65 Q-387 32 -321 49C-357 9 -278 -59 -216 -19C-206 -111 -95 -108 -57 -51Q-17 -71 19 -43C50 -125 171 -88 162 -22C198 -43 223 -17 232 9 Q280 -26 316 24Q384 3 421 60Q329 41 274 80L-371 90Z',shadow,undefined,0,.218)
  const lace=path('M-315 15C-316 -30 -221 -38 -229 16C-251 -15 -292 -12 -315 15Z',rim,undefined,0,.35)
    +path('M-212 -17Q-164 -68 -92 -35Q-157 -77 -212 -17Z',pearl,undefined,0,.17)
    +stroke('M84 -20Q108 -6 125 -23 Q130 -44 108 -47Q79 -51 75 -33 Q67 0 116 6 C191 11 170 -76 133 -75',rim,3.71,.38)
    +path('M168 18Q210 -38 230 8Q212 -13 168 18Z',rim,undefined,0,.621)
    +stroke('M-294 39C-264 -5 -211 52 -184 26 C-139 -16 -84 -6 -92 24 C-111 67 -169 18 -128 17',rim,3.69,.31)
    +path('M-337 57 Q-182 36 -159 57 C-187 48 -61 86 97 59 Q241 26 284 57 C158 49 195 83 55 95Q-41 104 -337 57Z',shadow,undefined,0,.547)
  const detail=path('M-606 150Q-548 69 -504 125 Q-568 93 -606 150Z',rim,undefined,0,.623)
    +path('M269 108C395 109 481 -18 561 65 Q533 41 488 72Q574 43 606 132Q511 49 433 134C364 219 278 174 259 161C316 188 389 166 435 110C375 139 324 123 269 108Z',rim,undefined,0,.257)
    +stroke('M480 84C449 166 580 154 561 104C544 66 490 116 538 117',pearl,4.18,.348)
    +path('M-586 213 Q-534 128 -418 189C-301 256 -131 155 -89 162C-297 271 -317 268 -479 216Q-532 185 -586 213Z',shadow,undefined,0,.418)
    +stroke('M-473 107Q-391 160 -324 122Q-285 97 -259 114',rim,2.384,.372)
    +stroke('M-632 163Q-606 167 -610 198Q-662 219 -667 176',rim,2.183,.328)
  return body+high+detail+(bg?'':group('wool',swirl+lace,'',deck===1?.664:1))
}
function bankRow(m:Air,row:number){
  const {h,t,dx,close}=m
  const count=row===0?8:row===1?6:6
  const width=[413,726,831][row]!,r=stream(178+row*34)
  const glow=row===0?.713:row===1?.97:1
  const art=repeat(count,i=>{
    const s=row===0?.524:row===1?.854:1.214
    const phase=i*171.618+row
    const drift=86*Math.cos(phase+t*.0021)+dx*(.327+row*.384)
    const c=(i-(count-1)/2)*width
    const side=Math.sign(c),offset=row===0?0:row===1?274:469
    const x=960+c+drift*.648+offset*side
    const tall=clamp(Math.abs(c)/1067)**1.239
    const lift=tall*(row*146+63)+r()*53
    const y=h+[-19,87,351][row]!+36*r()-lift+21*Math.sin(phase+t*.011)
    const scale=s*(1+.125*r()),fy=scale*(.583+.39*r())*(.86+.37*tall)
    if(x<-931*scale||x>1920+931*scale||y-238*fy>1080)return ''
    return shove(x,y,bank(m,i+row*21,row),2.4*r()-1.2,scale*(i%3===0?-1:1),glow,fy)
  })
  return group('cloud-deck-'+row,art,'',close?.592:1)
}
function islet(m:Air,x:number,y:number,k:number,seed:number){
  const {day,t}=m
  const r=stream(seed)
  const arch=op('#453771','#854775',day),b=op('#91609a','#fe9171',day)
  const range=repeat(18,i=>{
    const x=(i-8.5)*13,w=9+r()*15,h=24+(1-Math.abs(i-8.5)/11)*(26+r()**3*156)
    const fin=i%5===2
    return shove(x,-7,rect(-w*.414,-h,w*.828,h+4,'@host')
      +path('M'+pt(-w*.562,-h+2)+'Q'+pt(-w*.08,-h-w*.831)+' '+pt(0,-h-w*1.94)+'Q'+pt(w*.04,-h-w*.416)+' '+pt(w*.557,-h+2)+'Z',arch)
      +rect(-w*.563,-h*.83,w*1.126,6,arch)+rect(-w*.43,-h*.83,w*.13,h*.83,b,undefined,0,0,.477)
      +repeat(4,j=>round(w*.044,-h+8+11*j,1.312,milk,undefined,0,.4+.581*day))+
      (fin?star(0,-h-w*1.94,6.8,pearl):''))
  })
  const base=path('M-136 -22Q0 -43 142 -18L127 -5L41 18L0 68L-31 26L-96 17Z',arch)
    +path('M-120 -4L-43 8L-17 23L1 60L-32 25L-99 11Z',b)
    +oval(1,-20,139,12,'none',.931,milk,2.128)
    +stroke('M-134 -12Q0 11 142 -13',b,6.813)
  const fall=repeat(4,i=>{
    const j=i%2?1:-1
    const x=j*(62+18*i),w=9+r()*12
    return shove(x,-19,path('M-7 0Q-13 -1 -14 25L-23 278L3 327L6 2Z','@pour')
      +repeat(6,()=>{
        const u=(r()+t*(.009+.006*r()))%1,v=r()*18-13,y=u*223
        return stroke('M'+pt(v,y)+'l-1 24',lightBlue,.76+r()*2,.73*Math.sin(u*Math.PI))
      }),0,w/18,.938)
  })
  const haze=oval(2,44,166,43,'@siren6',.77)+oval(2,-13,257,7,'@amber6',.491)
  return shove(x,y,range+base+fall+haze,0,k,.548)
}
function inlets(m:Air){
  const {x,h,t}=m
  const water=rect(-5,h-11,1930,753,'@riverbelow')
  const r=stream(389)
  const ripples=repeat(96,()=>{
    const u=r(),cx=lerp(x,960,.31+.52*u)+(r()-.5)*(113+u*833)-66+31*Math.cos(r()*61+.04*t)
    const y=h-4+u*322,w=53+245*u*r()
    return rect(cx-w*.5,y,w,1+r()*u*5+1.123,'@gapLight',undefined,0,0,.835-.526*u)
  })
  const glow=rect(-9,h-9,1937,5,'@gapLight')+oval(x,h-2,1108,31,'@amber6',.83)
  return water+ripples+glow
}
export function ocean(f:Frame){
  const m=air(f),{h,dx,close,t,x}=m
  const cap=bankRow(m,0),foothills=bankRow(m,1)
  const a=close?'':islet(m,158+dx*.778,h-63+14*Math.cos(t*.033),.931,89)
    +islet(m,1854+dx*.612,h-209+23*Math.sin(t*.014),1.254,94)
    +islet(m,1441+dx*.637,h-37+11*Math.sin(t*.015),.45,4)
  const glint=oval(x,h-9,1131,98,'@amber6',.497)
  const water=inlets(m)
  const far=upper(f)+cap+a+water+glint+foothills
  const shade=rect(0,0,1920,1080,'#301c59',undefined,0,0,close?.133:0)
  const fog=oval(889,h+121,1492,166,'@siren6',.345)
  return far+fog+bankRow(m,2)+shade
}
