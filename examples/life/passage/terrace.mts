/** The district from the observatory, now seen at the water line.
 * Luminous arched windows mark the scale of the distant sluices. */
import {type Frame} from './score.mts'
import {type Sky,foam,pear} from './sky.mts'
import {rect,linear,path,stroke,shove,round,oval,rotate,star,rim,group,repeat,stream,milk,sun} from '../wind/ink.mts'
import {delta} from '../answer/town.mts'
export const bankDefs=()=>linear('slate',[[0,'#326284'],[.397,'#243363'],[.564,'#272355'],[1,'#101638']])
  +linear('amber-tower',[[0,'#f98056'],[.32,'#913657'],[.72,'#443055'],[1,'#252245']])
  +linear('midnight-tower',[[0,'#274573'],[.31,'#151e52'],[.82,'#151439'],[1,'#1a1941']])
  +linear('blue-stone',[[0,'#2f4f80'],[.07,'#364a71'],[.093,'#23214c'],[.46,'#17173d'],[1,'#131635']])
  +linear('lamp-wall',[[0,'#ffe399'],[.237,'#ff9859'],[1,'#ff5859',0]])
  +linear('teal-wall',[[0,'#acf6c7'],[.3,'#3fcfd9'],[1,'#1382aa',0]])

function cupola(i:number,base:string,light:string){
  const minaret=path('M-48 -2 C-48 -40 -7 -47 0 -105 C9 -54 47 -42 48 -2Z',base)
    +stroke('M-45 -4Q-44 -33 -16 -55M-34 -5Q-30 -34 -11 -57M-16 -6 Q-12 -34 -7 -48',light,1.66,.58)
  const dome=path('M-47 -4C-48 -63 -19 -43 0 -78C25 -38 46 -58 48 -4Z',base)
    +stroke('M-44 -8Q-42 -45 -22 -50Q-8 -53 0 -74 M-25 -6Q-25 -43 -8 -55 M0 -7V-51',light,1.616,.466)
  const teeth=path('M-49 0L-51 -34L-44 -34L-41 -25L-37 -25L-32 -56L-23 -38L0 -88L22 -38L32 -56L37 -25L41 -25L44 -34L51 -34L46 0Z',base)
    +path('M-23 -38L0 -88L-6 -35L-27 -7Z M-36 -25L-32 -56L-27 -21Z',light,undefined,0,.288)
    +stroke('M-41 -5H42 M-25 -17Q-7 -34 0 -68Q7 -34 25 -17',light,1.051,.676)
  const h=i===1?-76:i===2?-83:-98
  return [minaret,dome,teeth][i%3]!+rect(-1.7,h-34,3,37,base)
    +oval(0,h-5,5,8,base)+round(0,h-34,3.885,light)+star(0,h-34,11,pear,.79)
    +rect(-52,-6,104,9,base)+stroke('M-52 -6H51M-48 -2H48',light,1.214,.597)
}
function block(i:number,late:boolean,near:boolean){
  const r=stream((i+711)*31719)
  const high=i%7===2||i%13===1
  const h=high?174+126*r():64+106*r()
  const shape=Math.floor(r()*5),scale=.49+r()*.68
  const top=high||shape<=1
  const tint=late?'#135586':'#554577'
  const col=near?delta('#111639','#33305a',r()*.492):delta(tint,late?'#4e889a':'#c97b84',r()*.304)
  const shade=near?'#090f2e':'#1b2b50'
  const glow=i%5===3?'#8bf6ea':i%4===0?'#ff804c':milk
  const warm=glow==='#8bf6ea'?'@glacier':'@helios'
  const roof=top?cupola(shape%3,near?'@slate':col,glow):
    rect(-41,-14,55,14,col)+rect(22,-42,13,44,col)+rect(5,-18,9,20,col)+rect(-48,-4,96,8,col)
  const body=rect(-43,0,86,h+16,near?'@midnight-tower':col)
    +rect(12,0,31,h+19,shade,undefined,0,0,.323)+rect(-41,3,3,h+13,glow,undefined,0,0,.34)
  const cornice=rect(-49,33,98,9,col)+rect(-46,43,92,3,glow,undefined,0,0,.257)
    +rect(-51,h-18,102,28,col)+stroke('M-45 '+(h-16)+'h91',glow,.95,.42)
  const windows=repeat(7,j=>{
    const x=(j-3)*10.796
    const c=j%3===2?sun:pear
    return shove(x,0,path('M-3 27 V14 Q-3 10 0 8 Q3 10 3 14 V27Z',c,undefined,0,.25+.74*r())
      +oval(0,20,11,29,warm,.69))
  })
  const rooms=repeat(Math.max(1,Math.floor((h-55)/17)),j=>repeat(5,k=>{
    const hot=r()>.48,x=k*15-32,y=52+17*j
    return rect(x,y,4.96,7.39,hot?glow:shade,undefined,0,.96,hot?.448+.515*r():.313)
      +(hot&&r()>.815?oval(x+2,y+3,11,19,warm,.726):'')
  }))
  const port=near&&high?shove(-6,86,round(0,0,27,col,glow,2.39)+rim(21,glow,2)
    +repeat(12,j=>rotate(j*30,stroke('M0 -20v4.8',glow,1.86)))+stroke('M-9 7L0 0V-15',glow,2.8)+star(0,0,7,glow)):''
  const art=shove(0,-h,body+rooms+port+cornice+windows+roof)
  return {art,scale,h}
}
const arch=(color:string,pale:string,lit:boolean)=>{
  const archway=path('M-16 -15H222V137H190V74C190 -19 15 -19 15 74V137H-16Z',color)
    +stroke('M10 129V74C10 -27 195 -27 195 74V129',pale,1.599,.544)
    +path('M-21 -10L-7 21L-6 105L-17 128L19 128L8 105L7 21L22 -10Z',color,pale,.675,.784)
    +rect(-18,-17,231,4,pale,undefined,0,0,.448)
    +repeat(14,i=>rect(14.73*i,-31,2,17,color))
    +rect(-17,-31,224,3,color)+rect(-2,-65,4,42,color)
    +round(0,-66,4.64,pear)+star(0,-66,12,milk)+round(0,-66,49,'@helios',undefined,0,.872)
  return archway+(lit?shove(102,0,stroke('M0 0V32',pale,1.426)+oval(0,42,7.643,14,'@lumen',1,color,1.326)
    +round(0,42,44,'@helios')+star(0,39,9,pear)):'')
}
export function shoreline(f:Frame,a:Sky){
  const {far,pan,portrait,bay,y}=a
  const family=({gallery:0,boots:6,skim:8,look:16,leap:22,stones:24,ascent:31,above:12,gate:34}[f.id]??0)
  if(bay< -60)return ''
  const extent=pan(2.614),distant=pan(1.353)
  const ridge=(color:string,i:number)=>shove((i-1)*173+pan(.839),y+48,
    path('M-1121 0Q-976 -182 -676 -118C-482 -85 -286 -212 -197 -174 C175 -98 368 -166 611 -112 S966 -193 1237 -154 C1610 -199 1760 -73 2613 -162L3501 -171V238H-1135Z',color),
    0,1,.525,.52+.235*i)
  const skyline=repeat(82,i=>{
    const x=i*37-562+distant
    if(x< -193||x>2135)return ''
    const {art,scale}=block(i+family*3,far,false)
    const hill=72*Math.sin(i*.278)+35*Math.cos(i*.69)
    return shove(x,y+73+hill,art,0,.498+scale*.085)
  })
  const low=far?'#263663':'#3e315b'
  const bridges=repeat(22,i=>shove(152*i-639+pan(1.91),bay-138,arch(low,'#ffa975',false),0,.746))
  const mist=oval(1114,y-84,1833,258,far?'@glacier':'@helios',far?.254:.335)
  const high=f.id==='above'
  const city=repeat(50,i=>{
    const x=i*70-683+extent
    if(x< -177||x>2101)return ''
    const {art,scale}=block(50+i+family,far,true)
    const small=(portrait?.675:f.id==='skim'?.81:.93)*(.825+.259*Math.sin(i*1.612)**2)
    return shove(x,bay+14,art,0,.743+.155*scale,(high?.731:.984),(.357+.53*scale)*small)
  })
  const lower=rect(-398,bay-22,2824,216,'@blue-stone')
    +repeat(46,i=>{
      const x=i*71-766+extent
      return shove(x,bay-19,stroke('M-37 0H38',sun,1.141,.74)
        +rect(-6,-9,12,11,'#281f3f')+round(0,-9,2.993,pear)+round(0,-9,25,'@helios')+star(0,-9,6,pear))
    })
  const fog=oval(1093,bay,1823,119,'@glacier',far?.553:.214)
  const distantCity=ridge('#7e6c9b',1)+ridge('#395987',2)+skyline+rect(-387,y+49,2920,254,low)
  const lights=far?.897:.948
  const art=group('upper-bank',distantCity,'',.871)+bridges+mist+city+lower+fog
  return group('windows',art,'rotate('+f.camera.roll+' 960 540)',lights)
}
export function fireboats(a:Sky){
  const {w,pan,bay}=a
  const r=stream(616929)
  return repeat(7,i=>{
    const x=i*446-391+pan(3.3)+Math.sin(w*.005)*173-w*(i%2?.226:-.381)
    const y=bay+38+r()*27+2.143*Math.sin(.081*w+i)
    const d=.463+r()*.831
    if(x< -192||x>2133||y<0||y>1160)return ''
    const hull=path('M-37 0L-29 9Q2 15 27 9L47 -7L35 -10L39 -6Q32 -3 -37 0Z','#151d43',milk,.687)
      +path('M-26 1L-15 -11H9L16 0Z','#151532',sun,.927)
      +stroke('M0 0V-61L27 -7M0 -58L-27 -7','#161534',1.613)
      +path('M2 -55Q28 -22 22 -10Q8 -6 2 -10Z','@amber-tower',sun,.739)
      +path('M-1 -46V-12L-25 -10Q-24 -22 -1 -46Z','@swan','#751848',.74)
      +oval(-5,0,19,23,'@helios')+star(-5,-6,7,pear)
      +stroke('M-72 11H46M-55 15H-32 M16 16H28',foam,1.755,.534)
      +oval(0,24,16,27,'@waterbeam',.789)
    return shove(x,y,hull,0,d)
  })
}
