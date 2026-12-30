import {landingDeck} from '../passage/architecture.mts'
/** The bridge opens into a brass orrery. Use the last twelve feet
 * of the bridge and the turntable as one bearing surface. */
import {rad} from '../../../src/construction/space.ts'
import {painters,type Set} from '../passage/perspective.mts'
import type {Race} from '../passage/score.mts'
import {silhouette,contact,stepLight} from '../passage/shadows.mts'
import {type Frame,departing} from './timeline.mts'
import {world,stage,level} from './crossing.mts'

import {round,group,loop,sample,mask,range,repeat,ink,pearl,azure,milk,gold,night,deep,jewel,lightBlue} from './paper.mts'
function foundation(f:Frame,g:Set){

  const R=landingDeck.radius
  const k=g.scale(stage.p)
  const p=(r:number,a:number,z=0)=>world(r*Math.sin(rad*a),z,r*Math.cos(rad*a))
  const ring=(r:number,y=0,count=96)=>range(count,i=>p(r,i*360/count,y))

  const disc=(r:number,c:string,outline?:string,w=.014)=>g.face(ring(r),c,outline,w*k)
  const tab=(r:number,a:number,h:number,w:number,col:string)=>g.face([p(r,a-w),p(r-h,a-w),p(r-h,a+w),p(r,a+w)],col)
  const band=(r1:number,z1:number,r2:number,z2:number,c:string)=>{

    // The surface of revolution faces the incident lens.
    const a=Math.atan2(stage.local(f.camera.at)[0],stage.local(f.camera.at)[2])/rad
    const side=(r:number,z:number)=>sample(64,u=>p(r,a-94+u*188,z))
    return g.face([...side(r1,z1),...side(r2,z2).reverse()],c,night,.011*k)
  }
  const casing=band(6.2,-.24,6.163,-1.37,'@india')+band(6.13,-1.262,6.065,-landingDeck.depth,'@copper')
    +band(6.317,-.16,6.316,-.349,'@hourGilt')+band(R,0,R,-.167,'@enamel')
    +band(6.252,-.414,6.254,-.482,'@featherblue')+band(6.192,-1.13,6.193,-1.215,'@flipper')
    +repeat(48,i=>{
      const a=i*7.5,pivot=p(6.291,a,-.789)
      if(g.depth(pivot)>g.depth(stage.p)-.272)return ''
      const mark=round(0,0,29.15,night,gold,3.61)+jewel(0,0,i%3?7.6:19.3,i%3?.029:1)
      return g.hung('lamp',pivot,()=>mark,.76,1.05)
    })
  const etch=disc(R,'@hourGilt',ink,.038)+disc(6.209,night)+disc(6.183,'@leafShadow',milk,.037)+disc(5.604,gold)+disc(5.548,deep)
    +disc(5.508,'@spar',azure,.031)+disc(5.317,'#20335c',milk,.023)+disc(4.658,'@india',gold,.06)
    +disc(4.372,'#315679',lightBlue,.03)+disc(4.216,'@step',night,.08)
    +repeat(120,i=>{
      const step=i%5!==0
      return tab(6.139,3*i,step?.194:.412,step?.247:.72,i%10?milk:azure)
        +(step?'':g.face([p(5.298,3*i),p(5.017,3*i-3.6),p(4.71,3*i),p(5.017,3*i+3.6)],i%10?'#2fa3a6':gold,night,.036*k))
    })
    +repeat(16,i=>{
      const a=22.5*i
      const leaf=[p(.976,a-9),p(2.941,a-8),p(4.127,a),p(2.941,a+8),p(.976,a+9)]
      return g.face(leaf,i%2?'#477098':'#3f6787',milk,.018*k,.623)
        +g.line([p(.856,a),p(3.86,a)],i%2?lightBlue:milk,.018*k,.841)
        +tab(4.593,a,.119,2.18,milk)
    })
    +disc(1.004,night,milk,.04)+disc(.83,'@polish',gold,.061)
    +repeat(8,i=>g.face([p(.775,i*45),p(.234,i*45-33),p(.238,i*45+33)],milk))
    +disc(.225,'@azurecoil',gold,.037)
  return {shape:loop(ring(R).map(g.screen)),art:casing+etch}
}
function pathToGate(g:Set){
  const pt=(x:number,z:number,y=0)=>world(x,y,z)
  const {from,to,halfWidth:w}=landingDeck
  const road=(x:number,u:number,color:string)=>g.face([pt(x,from),pt(u,from),pt(u,to),pt(x,to)],color)
  const shape=[pt(-w,from),pt(-w,to),pt(w,to),pt(w,from)]
  const beams=road(-w,w,'@step')+repeat(2,i=>{
    const s=i?-1:1
    return road(4.219*s,4.25*s,night)+road(4.218*s,4.126*s,gold)+road(3.99*s,3.847*s,'@featherblue')+road(1.298*s,1.326*s,lightBlue)
      +g.face([pt(s*w,from),pt(s*w,to),pt(s*w,to,-landingDeck.approachDepth),pt(s*w,from,-landingDeck.approachDepth)],'@india',gold,1.4)
  })
  const deck=repeat(6,i=>{
    const z=-12+i*2.04
    return g.line([pt(-4.211,z),pt(4.211,z)],night,4.35)+g.line([pt(-4.12,z+.057),pt(4.12,z+.057)],pearl,1.42)
      +g.face([pt(0,z+.16),pt(.886,z+.947),pt(0,z+1.773),pt(-.886,z+.947)],'@spar',gold,2.21)
  })
  return {art:beams+deck,shape:loop(shape.map(g.screen))}
}
export function landing(f:Frame,s:Race){
  const empty={floor:'',matte:'',spray:''}
  if(!departing(f.id)&&!(f.id==='arrival'&&f.t<=128))return empty
  const g=painters(s.frame),deck=foundation(f,g)
  const path=f.id==='arrival'?pathToGate(g):{shape:'',art:''}
  const players=[s.o,s.a]
  const shade=group('shadows',players.map(p=>silhouette(g,s,p,level)).join(''),'',.536)+players.map(p=>contact(g,p,level)).join('')
  // A union of two independently wound paths clips the single matte.
  const matte=mask('ground',deck.shape+path.shape,shade)
  const spray=f.id==='arrival'?stepLight({...s,w:f.t},g):''
  return {floor:path.art+deck.art,matte,spray}
}
