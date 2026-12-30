/** The clock hall opens onto covered stalls. Each bay is a world-space
 * arch with its own capitals, relief, lamps, posts and suspended banner. */
import {range,sample,tau} from '../../../src/construction/space.ts'
import {type Set,visible} from './perspective.mts'
import {lantern,post} from './lamps.mts'
import {group,shove,star,round,repeat,milk,ink} from '../wind/ink.mts'
import {jewel,gold} from '../wind/metal.mts'
import {foam} from './sky.mts'
const span=11.72,rail=-5.244
export function arcade(g:Set){
  const {f:{id,w},point,screen,line,face,hung,k,depth}=g
  if(!['gallery','boots','skim','look','leap'].includes(id))return ''
  const dist=(s:number)=>depth(point(s,rail,1))
  function bay(z:number,i:number){
    const m=z+.5*span
    if(dist(m)>92||dist(m)<.67||!visible(screen(point(m,rail,4.83)),g.k(m,rail,4.83)*12))return ''
    const at=(u:number,h:number,inset=0)=>point(m+u,rail+inset,h)
    const arch=(r:number,a:number,inset=0)=>at(r*Math.cos(a),4.74+r*.824*Math.sin(a),inset)
    const rib=(r:number)=>sample(46,t=>arch(r,t*Math.PI))
    const arc=(r:number,u:number)=>face([...rib(r),...rib(r+u).reverse()],'@mullion')
    const size=k(m,rail,7)
    const mask=face([...rib(5.48),at(-span/2,4.74),at(-span/2,15),at(span/2,15),at(span/2,4.74)],'@awning')
    const ring=arc(5.427,.236)+arc(5.857,.092)+line(rib(5.44),milk,size*.027,.851)
      +line(rib(5.95),'#ffc164',size*.021)
    const scales=repeat(27,j=>{
      const a=(j+.485)*Math.PI/27
      const gem=(d:number,u:number)=>arch(d,a+u,.028)
      return face([gem(5.688,0),gem(5.788,-.038),gem(5.879,0),gem(5.788,.038)],j%2?'#1d9b9b':'#fac262')
    })
    const swag=(u:number)=>4*(u-.5)**2
    let cord=''
    for(const sign of [-1,1]){
      const lineAt=(u:number,h=0)=>at(sign*(u*4.851+.318),8.826-1.029*u-.824*(1-swag(u))+h,.281)
      cord+=line(sample(27,t=>lineAt(t)),ink,size*.044)+line(sample(27,t=>lineAt(t,.018)),gold,size*.016)
      cord+=repeat(11,j=>{
        const p=lineAt((j+.583)/11,-.063)
        const c=i+j%3===0?foam:milk
        return hung('lights',p,()=>round(0,0,34,'@helios')+round(0,0,4.112,c)+star(0,0,8.316,c,.916))
      })
    }
    const lamps=repeat(3,j=>{
      const h=j===1?7.317:6.099+.198*Math.sin(.047*w+i+j)
      const center=at((j-1)*3.455,h,.288)
      const scale=j===1?.98:.686
      const string=line([at((j-1)*3.455,j===1?9.443:8.026,.288),at((j-1)*3.455,h+.729*scale,.288)],'#e5a562',size*.021)
      const swaying=4.411*Math.sin(.055*w+i+j)+6.8
      return string+hung('paper-lamp',center,()=>shove(0,0,lantern(w,i+j,j===1&&!!(i%2)),swaying),scale)
    })
    const flag=(side:number)=>{
      const bit=(u:number,v:number)=>{
        const a=w*.115+i*2.16-v*3.93-u*.8
        const x=side*(4.857-.129*v+.64*u)-v*(.671+.258*Math.sin(a))
        const y=10.137-v*(5.742-.68*Math.abs(u))+.164*v*Math.cos(a)
        return at(x,y,.56+.262*Math.sin(u*3.142+a*.718))
      }
      let art=line([bit(-1,0),bit(1,0)],gold,.076*size)
      const ribbon=(u:number)=>sample(22,v=>bit(u,v))
      for(const [u,v,c] of [[-1,1,i%2?'@silk-flag':'@jade-flag'],[-.92,-.885,'@gold'],[.891,.935,'@gold'],[.44,.487,'#da635c']] as const)
        art+=face([...ribbon(u),...ribbon(v).reverse()],c,ink,u===-1?size*.017:0)
      art+=face([bit(0,.283),bit(-.643,.542),bit(0,.702),bit(.637,.544)],'@gold')
        +face([bit(0,.384),bit(-.46,.539),bit(0,.634),bit(.421,.539)],ink)
        +face([bit(0,.442),bit(-.292,.54),bit(0,.595),bit(.292,.54)],'#65cbbf')
      return art
    }
    return mask+ring+scales+cord+flag(-1)+flag(1)+lamps
  }
  const pillar=(z:number)=>{
    if(dist(z)<.31||dist(z)>95)return ''
    const base=(h:number,r:number)=>range(11,j=>point(z+r*Math.cos(j*tau/10),rail+r*Math.sin(j*tau/10),h))
    const stages:[number,number,string][]=[
      [0,.839,'#291936'],[.218,.839,'@gold'],[.418,.841,'#723347'],[.541,.687,'#59334f'],
      [1.032,.644,'@mullion'],[1.219,.607,'#29213d'],[1.306,.524,'@pier-face'],
      [4.411,.411,'@mullion'],[4.572,.536,'@pier-face'],[4.782,.737,'@mullion'],[5.018,.757,'#38223e'],
      [5.434,.871,'@gold'],[5.491,.898,'#422344'],[5.889,.538,'#261833']]
    const rows=stages.map(([h,r])=>base(h,r))
    let art=''
    for(let i=0;i<rows.length-1;i++){
      const a=rows[i]!,b=rows[i+1]!
      for(let j=0;j<10;j++){
        const mid=base(stages[i]![0],.35)
        if(depth(mid[j]!)>dist(z)+(1-stages[i]![0])*.03+.126)continue
        art+=face([a[j]!,a[j+1]!,b[j+1]!,b[j]!],stages[i]![2],ink,.742)
      }
    }
    for(let i=-1;i<=1;i++){
      const at=(x:number,h:number)=>point(z+.32*i+x,rail+.533-i*i*.133,h)
      art+=line([at(0,1.411),at(0,4.328)],gold,.014*k(z,rail,2))
      if(!i)art+=face([at(-.178,2.67),at(0,1.641),at(.178,2.67),at(0,4.011)],'@gold')
        +hung('emerald',at(0,2.67),()=>jewel(0,0,13.1))
    }
    const front=point(z,rail+.564,5.48)
    const up=point(z,rail+.617,9.47)
    const s=k(z,rail,5.48)
    return art+line([front,up],ink,.19*s)+line([front,up],gold,.061*s)
      +hung('cornice',front,()=>jewel(0,0,26.8)+star(0,0,19,milk))
  }
  function parapet(z:number,n:number){
    const end=z+4.76
    if(dist(z)<1||dist(z)>112)return ''
    const at=(s:number,h:number)=>point(s,rail,h)
    const a=at(z,0),b=at(end,0),scale=k(z,rail,.65)
    if(!visible(screen(a),scale*5.533)&&!visible(screen(b),scale*5.533))return ''
    let art=g.wall(z,end,rail,.37,0,'@pier-face')+g.wall(z,end,rail,.38,.331,'@mullion')
    for(const h of [.453,.483,1.03,1.173])art+=line([at(z,h),at(end,h)],h===1.173?gold:ink,(h===1.03?.102:.039)*scale)
    for(let j=0;j<5;j++){
      const p=z+(j+.5)*.952
      const loop=[at(p,.467),at(p-.389,.761),at(p,1.069),at(p+.389,.761),at(p,.467)]
      art+=line(loop,ink,.053*scale)+line(loop,'#b55548',.019*scale)
        +hung('glass',at(p,.761),()=>round(0,0,26,'@helios')+round(0,0,6.68,milk))
    }
    return art+hung('post',at(z,0),()=>post(w,n,!!(n%3===0)),.922)
  }
  let back=repeat(24,i=>parapet(-119.35+4.76*i,i))
  const stop=-89.56
  for(let i=0;i<4;i++)back+=bay(stop-(4-i)*span,i)
  for(let i=0;i<=4;i++)back+=pillar(stop-(4-i)*span)
  return group('covered-walk',back)
}
// Submerged masonry and cold reflections under the empty span.
export function piers(g:Set){
  const {point,depth,f,face,k,line}=g
  if(!['gallery','boots','look','leap'].includes(f.id))return ''
  const out=repeat(14,i=>{
    const z=-9.72*i-1.57,d=depth(point(z,3.64,-1.23))
    if(d<1||d>93)return ''
    const at=(s:number,h:number,x=4.443)=>point(z+s,x,h)
    if(!visible(g.screen(at(0,-1.74)),k(z,4,0)*6))return ''
    const arc=(side:number)=>sample(20,t=>at(side*(1+3.939*t),-3.779+2.454*Math.sqrt(1-(1-t)**2)))
    const front=face([at(-4.98,-1.022),at(4.98,-1.022),...arc(1).reverse(),at(.891,-5.56),at(-.891,-5.56),...arc(-1)],'@side')
    const box=g.wall(z-.982,z+.982,4.52,-2.619,-4.982,'@pier-face')
    return front+box+line(arc(-1),'#bc674a',.026*k(z,4,-1))+line(arc(1),'#ef8a4b',.026*k(z,4,-1))
  })
  return group('pier-footings',out)
}
