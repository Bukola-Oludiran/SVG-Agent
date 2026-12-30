import {add,mix} from '../space'
import {type Link,links,sides} from './cues'
import {type Pen,group,steps} from './ink'
import {suit} from './torso'
import {renderHead} from './head'
import {portraitGuide} from './portrait-guide'
import {bodyStudy,socketGuide} from './form'
import {type Stage} from './model'

/** The measuring surface lives in a separate pass. No clothes, shoe
 * soles or cuff allowance count as measured limb edges. */
export function measured(v:Stage,key:Link){
  const q=v.limbs[key]
  return (s:number,t:number)=>v.pt(add(mix(q.b,q.c,t),q.section.normal,q.radii(s,t)*s))
}
export function bones(g:Pen){
  const {v,area,line,dot:disc}=g,{pt,skull,chest,pelvis,shoulders}=v
  const hue='#185b75',rim='#547485',dull='#a3b8bc',warm='#c64930',cool='#e0edeb'
  const jacket=suit(v)
  const neck=v.job.neck==='fitted'
  let art=line([pt(pelvis),v.symbol('waist'),v.symbol('spine'),v.symbol('chest'),v.symbol('neck'),...neck?[]:[pt(skull)]],2.3,hue)
  const fitted=v.job.shoulders==='fitted'
  if(fitted)art=bodyStudy(g,true)+art
  for(const r of [jacket.hipRow,jacket.waist,jacket.bust,...(fitted?[]:[jacket.sleeve])]){
    art+=line([...r.full(),r.project(0)],1,dull)+line(r.arc(),1.86,rim)
    art+=disc(r.project(0),2.99,hue)
  }
  art+=line([pt(pelvis),pt(add(pelvis,v.hip.z,.744))],1.88,hue)
  art+=line([pt(shoulders),pt(add(shoulders,chest.z,.671))],1.88,hue)
  const face=renderHead(g)
  art+=group('constructed-head',face.art,'opacity=".34"')
  for(const tag of fitted?['Hip']:['Shoulder','Hip'])art+=line([v.symbol('left'+tag),v.symbol('right'+tag)],1.888,hue)
  for(const s of sides){
    const t=v.limb(s,'Arm'),u=v.limb(s,'Leg')
    for(const [i,n] of ['Thumb','Index','Middle','Ring','Pinky'].entries()){
      art+=line([pt(t.c),v.symbol(s+n),...['1','2','3'].map(x=>v.symbol(s+'F'+(i+1)+x))],1.72,rim)
    }
    art+=line([pt(u.c),v.symbol(s+'Little'),v.symbol(s+'Toe'),v.symbol(s+'Big'),pt(u.c)],1.688,hue,.551)
  }
  for(const key of links.slice().sort((a,b)=>v.depth(v.limbs[a].b)-v.depth(v.limbs[b].b))){
    const {a,b,c}=v.limbs[key],edge=measured(v,key)
    const pts=[...steps(14,t=>edge(1,t)),...steps(14,t=>edge(-1,1-t))]
    art+=group('section',area(pts,cool,1.42,.628,hue),'opacity=".86"')
    art+=line([pt(a),pt(b),pt(c)],1.927,hue,0)
    for(const t of [.25,.5,.75]){
      const [o,p]=[edge(-1,t),edge(1,t)]
      art+=line([o,p],1.186,hue)+disc(o,2.68,hue)+disc(p,2.68,hue)
    }
    art+=disc(pt(a),5,'#fff',2,5,0,hue)+disc(pt(c),4.66,'#fff',2,4.66,0,hue)
    art+=disc(pt(b),7,warm,1.72,7,0,'#fff')
  }
  return group('construction',art+(fitted?socketGuide(g):'')+portraitGuide(v,face))
}
