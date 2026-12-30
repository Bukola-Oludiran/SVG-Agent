/** Each plate runs from one rib to the next. A fluke is a pair of
 * flexible fans. Follow their own span and lag the gold trailing edge. */
import {curve,band,mask,sample,path,stroke,group,at,mark,round,oval,ink,night,deep,gold,pearl,azure,milk,sun,repeat,
  shove,op,jewel,rotate,star,wheel} from './paper.mts'
import {type Whale,tailShot,tailEdges,finPlan} from './hull.mts'
export function flukes(w:Whale){
  const a=w.awake,power=op('#28c2cf','#ffe174',a)
  return [-1,1].map(side=>{
    const {point:p,d}=tailShot(w,side),q=at(p),s=mark(p)
    const blade=path(d,'@flipper',night,3.65)
    const light=q('M-3 -23 C43 -27 129 -44 200 69 Q213 94 221 136 Q201 79 166 63 C135 55 90 -12 3 -5Z','@spar')
      +q('M-3 -23 C43 -27 129 -44 200 69 Q213 94 221 136 Q193 56 129 32 Q78 -5 -3 -13Z','@featherblue')
      +s('M2 -18 C70 -23 171 6 211 106',power,2.42)
      +q('M24 18 C89 2 131 65 191 88 Q166 84 140 73 Q84 27 24 32Z','@india')
      +s('M16 19 C93 -3 142 83 200 102',gold,5)+s('M13 19 C95 1 117 70 200 104',milk,1)
      +repeat(12,i=>{
        const g=i/12
        const x=18+g*159,y=16+g*g*69+4.67*Math.cos(g*8)
        const [u,v]=p(x,y)
        return round(u,v,(i%3===0?2.17:.82)*(1-.47*g),power)
      })+q('M4 5 C69 -10 78 11 135 46 Q67 23 4 5Z','@copper',night,1.14)
      +s('M5 4 Q70 -1 129 43',milk,.88)
      +q('M21 36 C97 31 94 95 172 96 C113 98 77 57 21 42Z','#28829c')
      +q('M14 27 Q52 17 90 40 Q45 25 14 32Z',power)
      +s('M45 49 C86 62 101 111 155 97 Q183 96 208 118',power,1.75)
    return group('fluke',blade+mask('edge'+(side===1?'a':'b'),d,light)+path(d,'none',night,1.62))
  }).join('')
}
export function stem(w:Whale){
  const {p,side,upper,lower}=tailEdges(w),d=band(upper,lower)
  const a=w.awake
  const on=(s:number,t:number,h:number,j:number)=>sample(16,u=>p(s+u*(t-s),h+(j-h)*u))
  const rib=(s:number,thickness:number,c:string)=>{
    const line=(s:number)=>sample(24,u=>p(s+.038*Math.sin(Math.PI*u),-Math.cos(u*Math.PI),Math.sin(Math.PI*u)))
    return path(band(line(s),line(s+thickness)),c,deep,1.51)
  }
  const light=op('#38ccdf','#fcd674',a)
  const pieces=path(d,'@enamel',ink,3)
    +path(band(upper,side(-.72)),'@spar')+path(band(upper,side(-.891)),azure,undefined,0,.65)
    +path(band(side(.449),lower),'@belly')
    +path(band(side(.827),lower),'#342c56',undefined,0,.79)
    +stroke(curve(side(.4)),night,7.57)
    +stroke(curve(side(.4)),gold,3.21)
    +stroke(curve(side(-.483)),light,1.12)
    +repeat(10,i=>rib(i*.098-.006,.0055,'#328a9d'))
    +path(band(on(.012,.942,-.618,-.2),on(.012,.942,.3,.13)),'#17193c',night,1)
    +repeat(6,i=>{
      const s=.056+.14*i
      const r=1.13-s*.68
      return path(band(on(s,s+.115,-.41*r,-.034),on(s,s+.115,.18*r,-.034)),'@lapis',gold,1.56)
        +round(...p(s+.041,-.116,.988),r*4.9,light)+star(...p(s+.041,-.116,.991),r*9.5,milk,a)
    })+repeat(23,i=>round(...p((i+1)/25,-.581,.71),i%4===0?2.9:1.09,milk))
    +[.161,.524,.727,.89].map((t,i)=>{
      const r=19-3.1*i
      return rib(t-.017,.052,'@edge')+rib(t,.024,gold)+jewel(...p(t+.048,-.063,.92),r*.73,a)
    }).join('')
  return mask('spine-line',d,pieces)+path(d,'none',ink,2.45)
    +shove(...p(.978,0,.2),oval(0,0,26,21,'@edge',1,ink,2.44)+jewel(0,1,15.5,a),w.swim.pitch-20)
}
export function fins(w:Whale,s:1|-1){
  const {point:p,d,upper,lower}=finPlan(w,s),a=w.awake,near=s===1
  const light=op('#38bcd9','#fffab2',a),c=near?'@flipper':'@india'
  const h=at(p),draw=mark(p)
  const fill=path(d,c,ink,3.58)+path(band(upper,sample(38,u=>p(375*u,-18-6*u))),'@spar')
    +path(band(lower,sample(42,u=>p(375*u,31-55*u))),'@whitecap')
    +h('M-3 -31 Q41 -53 91 -40 C146 -18 249 49 372 -26 C299 44 260 14 218 39 Q123 91 10 24Z','@enamel',deep,2.36)
    +h('M4 -25 Q41 -49 83 -34 C137 -26 237 42 351 -18 Q269 40 194 20 C98 -6 71 -19 4 0Z',gold,ink,1.95)
    +h('M37 -28 Q94 -39 172 9 C133 -2 74 -19 37 -14Z','#e4fcf0')
    +h('M70 1 Q152 14 224 32 Q127 50 70 1Z','#102550',deep,.85)
    +h('M90 10 Q134 13 199 32 Q121 33 90 10Z',light)
    +draw('M78 4 Q116 48 217 36 Q134 72 60 11',gold,1.439)
    +stroke(curve(sample(45,u=>p(374*u,-48+25*u-26*Math.sin(u*Math.PI*1.18)))),light,4.95)
    +stroke(curve(upper),gold,6)+stroke(curve(upper),light,1.49)
    +repeat(12,i=>{
      const j=i/12,x=37+j*296
      const [u,v]=p(x,-41-24*Math.sin(j*Math.PI)+16*j)
      const r=(i%3===0?3:1.27)*(1-.43*j)
      return round(u,v,r,light)+(near&&i%3===0?star(u,v,2.83*r,pearl,a*.764):'')
    })
    +repeat(7,i=>{
      const j=i/7,x=81+j*263,at=(y:number,k:number)=>p(x+k+39*y,-120+140*y)
      return stroke(curve(sample(10,u=>at(u,8*Math.sin(u*2.51)))),gold,1.38,.65)
    })
  const joint=p(0,0)
  const detail=near?shove(...joint,round(0,0,48,'@india',ink,2.78)+round(0,0,43.7,'none',gold,3.57)
    +wheel(37,22,6,w.t*.228+90*a,gold,ink,.871)+round(0,0,20,'@polish',sun,2.27)+jewel(0,0,14.7,a)
    +repeat(8,i=>rotate(i*45,round(0,-44,1.64,pearl)))):''
  return group(near?'near-flipper':'far-flipper',mask('fin'+(near?'A':'B'),d,fill)+path(d,'none',ink,2.55)+detail,'',near?1:.91)
}
