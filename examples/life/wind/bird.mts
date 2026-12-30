/** The automaton borrows the kingfisher's markings from The Hourbird.
 * The head nods on a pivot. Each enamel primary has a separate root,
 * opening angle and depth. Two pairs of equal links carry the perch. */
import {type Camera,type V,X,Y,Z,turn,add,mul,xy,group,linear,
  path,stroke,oval,round,rim,arc,shove,rotate,plane,repeat,star,ink,plum,sun,milk} from './ink.mts'
import {jewel,pin,gold,edge,fire,wheel} from './metal.mts'
import {ease} from '../../../src/construction/winding/spring.ts'
import {beat} from './score.mts'
export const featherDefs=()=>
  linear('king',[[0,'#65ffff'],[.197,'#26c4ca'],[.237,'#0594ab'],[.402,'#15497a'],[.722,'#102850'],[1,'#130f29']],.15,.96)
  +linear('quill',[[0,'#70ede5'],[.114,'#18b0b9'],[.438,'#106383'],[.67,'#103258'],[1,'#171633']],.04,.81)
  +linear('downy',[[0,'#fffed6'],[.29,'#ffdc82'],[.532,'#ffac3e'],[.7,'#f07932'],[.924,'#bd4038'],[1,'#75203b']],.32,.947)
  +linear('collar',[[0,'#ff6a38'],[.47,'#c32c39'],[.717,'#741c40'],[1,'#380e34']],.51,.919)
const pale='#bffff0',navy='#101732',sea='#12aeba'
const ax=turn(X,Y,31),az=turn(Z,Y,31)
const axle:V=[3.926,6.84,-.598]
export function automaton(t:number){
  const k=beat(t)
  const travel=k([386,.22],[395,.521],[410,1.949],[422,2.337],[427,2.31],[432,2.323])
  const center=add(axle,ax,-travel)
  const length=.687,reach=travel/4
  const h=Math.sqrt(length*length-reach*reach)
  const links=Array.from({length:5},(_,j)=>[add(add(center,ax,j*reach),Y,j%2===1?h:0),add(add(center,ax,j*reach),Y,j%2===1?-h:0)])
  const fan=k([401,.064],[413,.233],[421,.971],[426,.87],[430,.989],[435,.84],[441,1],[452,.597],[461,.448],[471,.516],
    [485,.237],[494,.344],[521,.209],[543,.243])
  const nod=k([396,-26],[414,-17],[422,3],[431,-5],[440,9],[451,-6],[459,-11],[465,-3],[475,0],
    [493,-8],[505,-13],[517,0],[532,-6],[544,-3])
  const gape=k([423,0],[428,.76],[432,.28],[438,1],[442,.18],[448,.91],[455,0],[499,0],[506,.61],[515,0])
  const look=k([400,19],[423,-3],[430,-1],[444,-6],[461,-19],[475,2],[491,5],[499,-9],[540,-4])
  const lean=k([397,-7],[415,4],[422,-3],[433,0],[449,-4],[467,4],[479,1],[501,5],[513,-3],[524,1],[540,0])
  return {center,links,travel,length,h,fan,nod,gape,look,lean}
}
export function lever(v:Camera,mechanism:ReturnType<typeof automaton>){
  const {links,center}=mechanism
  const rod=(points:V[],w:number,c:string)=>stroke('M'+points.map(p=>xy(v.pt(p))).join('L'),c,w)
  let art=''
  for(const [i,item] of links.entries()){
    if(i===0)continue
    for(const row of [0,1]){
      const line=[links[i-1]![row]!,item[row]!]
      art+=rod(line,6.94,ink)+rod(line,5.123,row?'#9a4337':'#cf6b34')+rod(line,1.374,row?'#ed9242':milk)
    }
  }
  for(const [i,item] of links.entries())for(let k=0;k<(i%2?2:1);k++){
    art+=pin(...v.pt(item[k]!),4.75,i%2===0,17+i*41)
  }
  const perch=path('M-28 0 C-26 7 -21 9 -15 10 L-7 13 L0 26 L8 13 C18 11 24 9 28 1Z',edge,ink,.947)
    +path('M-33 -4H32Q36 2 29 4H-29Q-36 2 -33 -4Z',gold,ink,1.014)
    +jewel(0,10,6.6,.77)+stroke('M-29 -2H31',milk,.964)
  return art+plane(v,center,ax,Y,perch)
}
export function blade(i:number,far:boolean){
  const line=far?'#94434a':'#24728b'
  const shaft=path('M-2 -4 Q6 -13 33 -11C57 -9 82 -3 112 -19 C96 -1 70 13 35 12Q11 13 -2 5Z',
    far?'@marine':'@quill',navy,1.05)
    +path('M3 -4 Q10 -11 35 -10 C58 -8 88 -6 109 -17 C76 0 45 -1 5 1Z',far?'#275a76':'#18a3af')
    +stroke('M4 -.65C52 -3 73 7 109 -17',i%2?sun:pale,1.116,.94)
    +path('M25 2Q63 4 96 -9 Q80 2 61 4Q39 7 25 2Z',line)
    +path('M3 -5Q17 -13 38 -10L67 -9Q31 -7 3 -5Z',i%2?'#fac762':pale)
  const bead=shove(69,-1,oval(0,0,7.69,4.045,navy,1,sun,.814)
    +oval(.4,0,3.92,2.27,i%2?gold:'@gem')+star(-1.2,-.953,2.79,milk),-5)
  return shaft+bead
}
export function birdHead(q:Pick<ReturnType<typeof automaton>,'gape'>,t:number,shut?:number){
  const jaw=rotate(-q.gape*11.8,path('M-18 -1 Q-35 7 -61 11 Q-37 14 -21 8L-10 0Z',gold,ink,1.065))
  const bill=path('M-17 -7Q-36 -7 -61 11 Q-38 7 -16 3Z',ink,plum,.902)
    +path('M-17 -6 Q-32 -7 -58 10 Q-39 2 -17 -.17Z','@king')
    +stroke('M-21 -4Q-35 -2 -56 9',sun,1.084)
  const body=path('M-24 -3 Q-24 -20 -9 -24 Q7 -28 22 -19 C30 -19 35 -21 41 -24 Q35 -13 25 -10 L26 2 Q23 21 10 25L1 20L-16 12 Q-23 9 -24 -3Z','@king',navy,1.188)
    +path('M-20 5Q1 15 36 0L24 12L28 11Q21 19 13 21L12 26C6 21 -10 22 -20 5Z','@downy',navy,.962)
    +path('M-17 9Q2 20 29 5Q12 12 9 14L14 11Q-4 15 -17 9Z',milk)
    +path('M-17 2C1 -12 18 -3 38 -15C32 -6 17 0 12 2L20 2C9 6 -.7 10 -8 7Z','#091b3a')
    +path('M-2 6C8 1 21 6 41 -10 Q35 1 28 2L34 2 C24 6 12 7 -2 6Z',fire,navy,.917)
    +stroke('M1 4Q29 4 39 -8',sun,.801)
    +path('M-23 -6C-15 -30 6 -19 21 -24 Q14 -17 8 -17L13 -17Q3 -14 -2 -16Q-13 -18 -23 -6Z',pale)
    +path('M-18 -11C-6 -28 19 -21 38 -25Q23 -17 8 -17L13 -19Q-3 -23 -18 -11Z',gold)
    +path('M2 -9Q17 -11 29 -15 C17 -8 7 -7 2 -9Z',sea)
    +repeat(6,i=>oval(4+i*2.983,-4-i*.382,.932-i*.068,.55,pale))
  const blink=1-.982*(shut??Math.max(...[418,460,507].map(c=>ease(t,c-3,c)-ease(t,c+1,c+4))))
  const eye=shove(-11,-1,round(0,0,10.53,navy)+round(0,0,9.42,gold,ink,.654)
    +rim(8.016,milk,.644)+round(0,0,7.763,navy)
    +shove(0,0,round(0,0,7.54,'@glass')+round(-1,1,6.373,'#071023')
      +round(-3.686,-2.622,2.65,'#ffffed')+round(2.661,2.71,1.12,pale)
      +stroke(arc(6.6,94,184),sun,.943),0,1,1,blink)
    +stroke(arc(9.04,-81,11),milk,1.16))
  return jaw+bill+body+eye
}
export function breast(){
  return path('M-33 -8 Q-19 -35 3 -31 Q22 -27 32 2 Q32 21 14 30 Q3 38 -17 28 Q-42 9 -33 -8Z','@king',navy,1.324)
    +path('M-31 -22 Q-47 2 -24 23 Q-8 39 14 30 C4 20 -5 13 -6 6 L-5 -21Z','@downy',navy,1.055)
    +path('M-30 -21 Q-37 3 -16 25Q-31 16 -34 3 Q-36 -15 -30 -21Z',milk)
    +repeat(3,i=>repeat(3,j=>shove(-25+i*4.5+j*6.087,-2+i*7+j*1.229,
      path('M-2 0Q2 3 3 2Q1 6 -2 0Z','#fff0a4',undefined,0,.607),-12)))
    +path('M-37 -16Q-14 -9 7 -23L-6 2L-6 -4L-12 4L-14 -3L-17 3L-22 -5L-24 0L-28 -8Q-34 -9 -37 -16Z','@collar',navy,.893)
    +stroke('M-35 -15Q-14 -9 6 -23',sun,1.17)
}
export function broochAt(t:number){
  const {center,lean}=automaton(t)
  return add(add(add(add(center,Y,.422),turn(ax,az,lean),.11),turn(Y,az,lean),.01),az,.26)
}
export function hourbird(v:Camera,t:number){
  if(t<386)return ''
  const q=automaton(t)
  const body=add(q.center,Y,.422)
  const base=turn(ax,az,q.lean),up=turn(Y,az,q.lean)
  const local=(x:number,y:number,z=0)=>add(add(add(body,base,x/100),up,y/100),az,z/100)
  const planeAt=(x:number,y:number,z:number,s:string)=>plane(v,local(x,y,z),base,up,s)
  let s=lever(v,q)
  const wing=(far:boolean)=>{
    const spin=far?-11:8
    const fan=q.fan
    return repeat(8,j=>{
      const i=far?7-j:j
      const a=spin+(-22+fan*26)+i*(3.6+fan*8.88)+(far?8:0)
      const axis=turn(base,az,a)
      const chord=turn(axis,up,(far?1:-1)*(16+fan*(30-i*1.7)))
      const span=turn(up,az,a)
      const k=(.475+.306*fan+.044*i)*(far?.832:1)
      const root=local(6+i*1.44,-3+i*1.56,(far?-1:1)*(11+j*.91))
      return plane(v,root,mul(chord,k),mul(span,.644),blade(i,far))
    })
  }
  const tail=repeat(4,i=>planeAt(12,-8,i,rotate(15+i*8+q.lean*.51,shove(0,0,blade(i,true),0,.737,1,.598))))
  const feet=repeat(2,i=>shove(i?9:-9,0,
    path('M-2 -22 L-6 -13 L2 -5 H-7 Q-14 -4 -12 4 L-9 5 L-5 -1L5 -1L7 4Q10 2 8 -4 L-1 -15 L5 -19Z',gold,ink,1.009)
    +pin(-2,-13,4.1)))
  const headX=turn(base,up,q.look),normal=turn(az,up,q.look)
  const hturn=turn(headX,normal,q.nod),ht=turn(up,normal,q.nod)
  const head=plane(v,local(-20,32,12),hturn,ht,birdHead(q,t))
  const brooch=round(0,0,20,'@king',ink,1.028)+wheel(17.4,18,6,t*1.683,gold,ink,.816)
    +round(0,0,12.57,navy,milk,.61)+repeat(12,i=>rotate(i*30,stroke('M0 -11V-9.42',milk,.641)))
    +jewel(0,0,7.36,.97)+star(-2,-3,6.79,'#ffffed')
  s+=tail+wing(true)+plane(v,q.center,ax,Y,feet)+planeAt(0,0,0,breast())+wing(false)+planeAt(11,1,26,brooch)+head
  return group('hourbird',s)
}
