/** Brass and glass road. The same two edges mark the gap for the actor,
 * the perspective drawing and the splash. The bird energizes each plate
 * before either runner lands on it. */
import {range,tau,lerp,clamp} from '../../../src/construction/space.ts'
import {ease} from '../../../src/construction/winding/spring.ts'
import {group,oval,round,star,linear,repeat,stream,ink,milk} from '../wind/ink.mts'
import {delta} from '../answer/town.mts'
import {type Set,visible} from './perspective.mts'
import {oruRun,amaRun,slab,landing,rise,count} from './route.mts'
import {routeBird} from './flight.mts'
import {foam,pear} from './sky.mts'
export const roadDefs=()=>linear('road',[[0,'#895878'],[.197,'#635178'],[.58,'#484373'],[1,'#232446']])
  +linear('side',[[0,'#392047'],[.195,'#5b304d'],[.397,'#37274b'],[1,'#201b39']])
  +linear('step',[[0,'#579da4'],[.214,'#31738d'],[.64,'#284373'],[1,'#171942']])
  +linear('enamel-bridge',[[0,'#145580'],[.375,'#1c9caa'],[.794,'#184577'],[1,'#17254f']])
  +linear('pavement-line',[[0,'#6ceadc'],[.468,'#bfffd8'],[.535,'#90e1cf'],[1,'#3980ae']])
  +linear('ray-rise',[[0,'#2adcfd',0],[.691,'#2eeff0',.27],[1,'#93fff5',.527]])
  +linear('mullion',[[0,'#ad594c'],[.179,'#e08040'],[.36,'#fbb355'],[.55,'#b05a3e'],[1,'#65344c']])
export const edge=1.176,lip=landing-1.37
export type Tile={i:number,stone:boolean,start:number,end:number,h:number,wide:number,t:number,feet:{t:number,lane:number}[]}
const crossings=range(743,i=>routeBird(i+36).s)
export function lightTime(s:number){
  const k=crossings.findIndex(q=>q>=s)
  if(k<0)return 10000
  if(!k)return -1000
  return k+35+(s-crossings[k-1]!)/(crossings[k]!-crossings[k-1]!)
}
export const tiles:Tile[]=range(91,i=>{
  const stone=i>=49,j=i-49
  const start=stone?lip+slab*j:edge+(i-49)*slab
  const h=stone?rise*clamp(j-5,0,count):0
  const wide=stone?4.216:5.363
  const feet=[oruRun,amaRun].flatMap(r=>r.steps.filter(p=>p.s>=start&&p.s<start+slab))
  return {i,stone,start,end:start+slab,h,wide,t:lightTime(start+slab*.46),feet}
})
export function plateAt(tile:Tile,w:number){
  const {h,stone,t}=tile
  const age=w-t
  const pulse=stone?Math.exp(-(((age-3)/8)**2)):0
  const landing=Math.max(0,...tile.feet.map(p=>Math.exp(-(((w-p.t-2)/3.66)**2))))
  const wake=stone?ease(age,-7,3):1
  const b=stone?h-(1-wake)*1.34+.17*pulse*(1-ease(age,4,10)):h
  return {age,pulse,landing,wake,b}
}
function carving(g:Set,s:number,u:number,h:number,r:number,light:number,seed:number){
  const {point,screen,scale,face,line}=g
  const center=point(s,u,h),k=scale(center)
  if(!visible(screen(center),k*r*1.27)||k<17)return ''
  const x=seed*.674
  const at=(i:number,n:number,d:number,phase=0)=>point(s+Math.cos(i*tau/n+x+phase)*r*d,u+Math.sin(i*tau/n+x+phase)*r*d,h)
  const circle=(n:number,d:number)=>range(n,i=>at(i,n,d))
  const ring=(r:number,c:string,w:number,a:number)=>line(range(49,i=>at(i,48,r)),c,w*k,a)
  const cold=light>0
  const gilt=cold?'#81ebe0':'#e78b57',accent=cold?foam:'#ffcc75'
  const outside=face(circle(24,.983),ink,'#1c1642',k*.019,.651)
    +ring(1,gilt,.023,.757)+ring(.924,accent,.016,.742)
    +ring(.679,gilt,.029,.911)+ring(.492,accent,.014,.532)
    +face(range(12,i=>at(i,12,i%2?.222:.647,-x)),gilt,ink,.88,.893)
    +face(circle(16,.242),'#18314e',accent,k*.017)
    +face(circle(12,.114),cold?foam:'#ee996a')
  const filigree=k*r<34?'':repeat(24,i=>{
    const m=i%3===2
    return face([at(i,24,.897),at(i+.316,24,.8),at(i,24,.722),at(i-.316,24,.8)],m?accent:gilt,undefined,0,m?.98:.651)
  })
  return outside+filigree
}
export function zone(g:Set,tile:Tile){
  const s=(tile.start+tile.end)/2
  const u=g.point(s,0,tile.h),z=g.depth(u),mid=g.screen(u)
  if(z< -tile.wide||z>109||Math.abs(s-g.f.s)>103)return false
  if(z>tile.wide+1.1&&!visible(mid,(tile.wide+3.2)*g.f.camera.focal/(z-tile.wide)))return false
  return true
}
function surface(g:Set,tile:Tile){
  const {stone,i,start,end,wide}=tile
  const {patch,face,line,point,screen}=g
  const {wake,b,landing,pulse,age}=plateAt(tile,g.f.w)
  if(stone&&wake<=.006)return ''
  const s=(start+end)*.5,k=g.k(s,0,b)
  const cold=stone
  const rim=cold?'#7df7eb':'#efa459',rail=cold?'#133e63':'#3a2751'
  const pulseTone=clamp(.26*landing+.426*pulse)
  const near=g.depth(point(s,0,b))<39
  const v=stone?.042:.007,lo=start+v,hi=end-v
  let art=patch(start-.014,end+.014,-wide,wide,b,stone?'#10284b':'#1e193a')
  const base=stone?'@step':'@road'
  const surface=patch(lo,hi,-wide+.02,wide-.02,b,base)
  art+=surface
  const marble=stream(823473*i+422)
  if(!stone){
    for(let j=0;j<3;j++){
      const u1=lo+(hi-lo)*j/3,u2=lo+(hi-lo)*(j+1)/3
      const shift=marble(),d=2.46
      for(let l=0;l<6;l++){
        const x1=Math.max(-wide+.174,-wide-.6-1.528*shift+l*d)
        const x2=Math.min(wide-.174,-wide-.6-1.528*shift+(l+1)*d)
        if(x2<x1+.04)continue
        const color=delta('#152b57','#b7748c',marble())
        art+=patch(u1+.008,u2-.008,x1+.009,x2-.009,b,color,.327,ink,Math.min(2.5,.014*k))
        if(near)art+=line([point(u1+.018,x1+.098,b),point(u1+.018,x2-.109,b)],'#e99a87',.0074*k,.427)
      }
    }
  }else{
    art+=patch(lo,hi,-wide,wide,b,'#79ffe5',pulseTone)
    art+=patch(lo+.161,hi-.161,-wide+.48,wide-.48,b,'@enamel-bridge',.646+.227*pulse)
      +patch(lo+.237,hi-.237,-wide+.607,wide-.607,b,'#161b50',.401)
    for(const side of [-1,1]){
      const z=side*2.011
      const along=(offset:number,width:number,color:string,alpha=1)=>patch(lo+.221,hi-.22,z+offset-width,z+offset+width,b,color,alpha)
      art+=along(-.811,.031,rail)+along(.811,.031,rail)
        +along(-.87,.022,'@edge',.598)+along(.87,.022,'@edge',.598)
      const stroke=(x:number,d:number,c:string,a:number)=>line([point(s+x,z-.82,b),point(s+.715+x,z,b),point(s+x,z+.82,b)],c,d*k,a)
      art+=stroke(-.16,.121,'#131c48',.714)+stroke(-.132,.032,rim,.946)+stroke(-.346,.011,foam,.882)
      if(near)art+=face([point(s-.24,z-.294,b),point(s-.54,z,b),point(s-.24,z+.294,b),point(s+.058,z,b)],rim,undefined,0,.283+pulse*.626)
    }
  }
  if(near){
    const rnd=stream(2147*i+7813)
    art+=repeat(stone?18:28,j=>{
      const x=(rnd()-.5)*(wide*2-.742),l=.071+.55*rnd(),u=lo+.112+(hi-lo-l-.2)*rnd()
      const y0=.024+rnd()*.039,d=.2+.331*rnd()
      const k=.384+.482*Math.sin(g.f.w*.043+j*.123+i)**2
      return face([point(u,x,b),point(u+l*.7,x-y0,b),point(u+l,x,b),point(u+l*.31,x+y0*.543,b)],
        j%3?cold?'#9bffff':'#f8cf95':ink,undefined,0,d*k)
    })
  }
  for(const side of [-1,1]){
    const x=(d:number)=>side*(wide-d)
    const band=(a:number,u:number,c:string,z=1)=>patch(lo,hi,x(a),x(u),b,c,z)
    art+=band(.015,.387,rail)+band(.079,.234,'@mullion')+band(.071,.094,pear)
      +band(.461,.515,rim)+band(.531,.868,rail,.79)+band(.896,.962,rim,.57)
    if(near)for(let j=0;j<6;j++){
      const u=lerp(lo,hi,(j+.5)/6)
      art+=face([point(u-.19,x(.699),b),point(u,x(.784),b),point(u+.19,x(.699),b),point(u,x(.609),b)],j%2?rim:'#ad785d')
    }
  }
  art+=patch(lo,hi,-.167,.167,b,rail,.949)+patch(lo,hi,-.057,.057,b,rim,.618)
  if(i%3===0||stone||i===48)art+=carving(g,s,0,b,stone?.864:.749,stone?.173+pulse:0,i)
  if(stone){
    for(const z of [lo,hi]){
      art+=patch(z-.028,z+.028,-wide+.021,wide-.022,b,rim,.992)
    }
    const [x,y]=screen(point(s,0,b))
    if(pulse>.01&&visible([x,y],k*5))art+=oval(x,y,k*4.91,k*1.679,'@glacier',pulse*.8)
    if(age<12&&near)art+=repeat(12,j=>{
      const x=(j/11-.5)*(wide*2-.45)
      const z=s+.832*Math.cos(j*3.979)
      return face([point(z,x-.156,b),point(z,x-.467,b+2.29*pulse),point(z,x+.673,b+3.17*pulse),point(z,x+.216,b)],
        '@ray-rise',undefined,0,pulse*.578)
    })
  }
  return art
}
function rake(g:Set,tile:Tile){
  const {stone,start,end,h,wide,i}=tile
  const {point,depth,wall,line,face}=g
  const {b,pulse,wake}=plateAt(tile,g.f.w)
  if(stone&&wake<=.006)return ''
  const s=(start+end)*.5,k=g.k(s,0,h)
  const d=stone?.532:1.396
  const near=depth(point(s,0,h))<42
  const side=depth(point(s,wide,h))<depth(point(s,-wide,h))?1:-1
  const x=wide*side
  const bands:[number,number,string][]=stone?[[.01,.566,'#11264a'],[.016,.19,'@mullion'],[.05,.104,foam],[.214,.42,'@enamel-bridge'],[.304,.362,'#71ffe7'],[.435,.502,'@mullion']]:
    [[.014,1.275,'@side'],[0,.177,'@mullion'],[.027,.065,milk],[.22,.317,'#a6624f'],[.376,.894,'#211c43'],[.966,1.05,'#ba5c46']]
  let art=wall(start-.007,end+.007,x,b,b-d,stone?'#142341':'#18132e')
  for(const [lo,hi,c] of bands)art+=wall(start,end,x,b-lo,b-hi,c)
  const riseColor=stone?'#6df7ee':'#ff9239'
  if(!stone&&near)for(let j=0;j<4;j++){
    const z=start+.41+j*.798
    const at=(u:number,y:number)=>point(z+u,x,b+y)
    art+=face([at(-.369,-.623),at(0,-.416),at(.369,-.623),at(0,-.841)],'#573351','#bc6660',k*.014)
      +face([at(-.129,-.623),at(0,-.499),at(.129,-.623),at(0,-.776)],riseColor)
  }
  if(stone||i===48){
    const z=depth(point(start,0,h))<depth(point(end,0,h))?start:end
    art+=g.end(z,-wide,wide,b+.001,b-d,'#1a1d45')
    for(const [lo,hi,c] of bands)art+=g.end(z,-wide,wide,b-lo,b-hi,c)
    if(stone&&near){
      for(const a of [-3.6,-1.02,1.02,3.6]){
        const p=point(z,a,b-.314)
        art+=g.end(z,a-.082,a+.081,b-.046,b-.498,'@gold')
          +g.hung('stud',p,()=>round(0,0,19,'@ice')+round(0,0,6.1,pear),1,.29)
      }
    }
    if(!stone)art+=line([point(z,-wide,b),point(z,wide,b)],pear,k*.044)
  }
  if(stone&&pulse>.008&&near)art+=g.hung('rise',point(s,x,b-.241),()=>oval(0,0,202,68,'@glacier',.892*pulse)+star(0,0,23,pear,pulse))
  return art
}
export function roadbed(g:Set){
  const {depth,point}=g
  const rank=(q:Tile)=>depth(point((q.start+q.end)/2,0,q.h))
  const here=tiles.filter(q=>zone(g,q)).sort((a,b)=>rank(b)-rank(a))
  const art=here.map(q=>rake(g,q)+surface(g,q)).join('')
  return group('promenade',art)
}
