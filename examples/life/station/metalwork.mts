/** Castings shared by the iris, the carriage and the captain's cap.
 * The open centre of each wheel turns independently of the driving rim. */
import {type P,navy,snow,ice,coal,brass,glint,gilt,
  path,poly,round,rim,stroke,arc,polar,star,repeat,shove,rotate,oval,rect,group,range} from './style.mts'
import {ease,pulse} from './company.mts'

export function bolt(r=7){
  return round(0,0,r,brass,coal,r*.19)+round(0,0,r*.714,'@iron')+round(-r*.18,-r*.221,r*.272,glint)
}
export function wing(t:number,r=0){
  let s=''
  for(let i=5;i>=0;i--){
    const d=i*6.41+Math.sin(t*.097-i*.376)*1.14
    const k=1-.081*i
    const body='M-3 3Q70 -49 166 -55C235 -59 237 -52 287 -74C267 -33 226 -17 188 -14Q86 -21 11 14Z'
    const barb=path(body,'@fresh',coal,3.4)
      +path('M11 8Q84 -30 178 -34Q246 -36 287 -74C266 -30 209 -21 186 -22Q68 -26 11 8Z','@graticule')
      +path('M20 2Q119 -46 214 -40Q127 -42 20 2Z',ice)
      +stroke('M8 9Q112 -29 176 -27Q242 -27 268 -53',glint,1.35)
      +stroke('M4 12Q112 -21 179 -19Q245 -16 271 -54',navy,1.31)
    s+=shove(24,0,barb,d-15+r,k)
  }
  return s+path('M-22 -2Q32 -52 190 -38L142 -6Q59 -8 29 30L-22 14Z',brass,navy,3)
    +path('M10 -4Q88 -36 161 -31Q136 -12 109 -12Q55 -12 31 21Z','@jet',coal,1.2)
    +path('M13 0Q91 -30 139 -25Q57 -13 32 12Z',ice)
}
export function badge(shine=true){
  const p=(x:number,y:number)=>poly([[0,-y],[x,0],[0,y],[-x,0]],'@brass',coal,1.85)
  return p(58,69)+poly([[0,-56],[45,0],[0,56],[-45,0]],'@jet',glint,1.73)
    +poly([[0,-42],[33,0],[0,44],[-33,0]],shine?'@gem':'@iron',coal,2)
    +path('M0 -38L-10 3L-29 -1Z',shine?'#cbfff9':'#577394')
    +path('M9 -1L0 41L30 0Z',shine?'#0e7f9d':'#152547')
    +(shine?star(-6,-11,10,snow):'')
}
export function spindle(t:number,lamp=false,simple=false){
  const spin=rotate(t,repeat(simple?12:24,i=>rotate(i*(simple?30:15),
    path('M-2 -84L-6 -65L-3 -65L2 -84Z',i%3?'#c1e1cf':gilt)+
    (i%2?'':path('M-7 -73Q-6 -32 21 -14L37 -7C10 -31 0 -64 5 -73Z',brass,navy,2)))))
  let s=round(0,0,105,'@jet',coal,4)+round(0,0,99,'@brass',navy,2)+rim(95,ice,1.53)+rim(92,navy,2.72)
  s+=round(0,0,86,'@lacquer',navy,2.42)+round(0,0,81,'@jet',glint,1.042)
    +spin+rim(64,ice,1.56)+rim(53,brass,5.412)+rim(45,coal,8.18)+rim(47,snow,2.1)
  if(!simple)s+=repeat(12,i=>shove(...polar(92,i*30),bolt(4.041)))
  s+=round(0,0,43,brass,navy,2.22)+round(0,0,35,lamp?'@lightEye':'@gem',coal,2.5)
    +round(-9,-9,12,snow,undefined,0,.977)+stroke(arc(31,295,344),snow,2.336)
  return s+star(-9,-10,lamp?39:19,snow,.928)+round(0,0,lamp?169:105,lamp?'@blaze':'@mint',undefined,0,lamp?.71:.291)
}
const arcPart=(a:number,b:number,r:number)=>range(36,i=>polar(r,a+(b-a)*i/35))
export function lightHouse(t:number){
  const marks=[339,354,727]
  const lamp=(i:number)=>{
    const at=marks[i]!
    const fizzle=i===2?.62*pulse(t,368,5,6)+.24*pulse(t,376,1,4):0
    const lit=ease(t,at-3,at+4),strength=Math.max(lit,fizzle)
    const strike=pulse(t,at+2,8,14)
    let s=path('M-83 -5L-25 -68L0 -96L25 -68L83 -5L83 5L0 96L-83 5Z','@iron',coal,3)
    s+=poly([[0,-78],[69,0],[0,79],[-69,0]],brass,coal,2.447)
    s+=badge(false)+group('',badge(true),'',strength)
    if(strength>.002){
      s+=round(0,0,142+51*strike,i===2&&t<715?'@flare':'@mint',undefined,0,.65*strength)
        +star(-5,-6,18+75*strike,glint,strength*.89)
        +oval(0,0,156+36*strike,2.9+2.31*strike,'@milkVeil',(.472+.528*strike)*strength)
    }
    if(i===2&&t<722){
      const warn=ease(t,357,366)*(.84+.14*Math.sin(t*.228))*(1-ease(t,703,723))
      s+=group('',poly([[0,-49],[38,0],[0,49],[-38,0]],'none','#ff6b36',6.53)
       +path('M-27 0L0 -27L27 0L0 27Z','@fire',coal,1.3)+round(0,0,54,'@flare',undefined,0,.715),'',warn)
    }
    return shove(136*(i-1),0,s)
  }
  const cap='M-338 7L-221 -39L-156 -78L-83 -66L0 -90L83 -66L156 -78L221 -39L338 7L154 53L0 84L-154 53Z'
  let field=path(cap,'@brass',coal,4.3)
  field+=shove(0,0,path(cap,'@jet',snow,1.84),0,.928)
  for(const sign of [-1,1])field+=shove(0,0,
    stroke('M41 -13Q165 -63 281 0L183 5M38 15L149 37L271 15',brass,4)
    +path('M203 -14L280 0L225 0Z',ice)+path('M212 9L273 6L193 24Z',gilt),0,sign,1,1)
  return field+lamp(0)+lamp(2)+lamp(1)
}
export function dome(t:number){
  let s=round(0,0,173,'@iron',coal,8)+round(0,0,164,'@brass',coal,4)+rim(159,ice,2)+round(0,0,152,'@china',coal,3.36)
  const vanes=repeat(15,i=>{
    const a=i*24
    const edge:P[]=[...arcPart(a-6,a+7,147),...arcPart(a+20,a+10,92)]
    return poly(edge,'@jet',brass,2.54)+stroke(arc(136,a-1,a+5),ice,2)
  })
  s+=rotate(-t*1.87,vanes)+rim(106,coal,9)+spindle(t*2.748,true)
  return s+round(0,0,384,'@blaze',undefined,0,.533)+oval(0,0,290,4.6,'@milkVeil',.96)
}
export function louver(){
  return rect(-91,-27,182,54,'@brass',coal,2.7,15)+rect(-88,-23,176,46,'@jet',navy,1.82,13)
    +repeat(11,j=>shove(-76+j*15.31,-2,rect(-4,-15,8,31,'@iron',coal,1.1,1.7)+rect(-4,-16,2.1,30,'@graticule'),20))
}
