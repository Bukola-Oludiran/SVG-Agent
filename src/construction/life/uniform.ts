/** A continuous collar-to-wrist garment. All sleeve, shoulder and
 * torso geometry shares one depth pass. */
import {type P,add,sub,dot,mul,cross,perpendicular,clamp,mix} from '../space'
import {safe,sides,type LifeSide} from './cues'
import {group,type Pen,pair} from './ink'
import {normals,projectSurface,type Projection} from './contour'
import {tailor} from './tailor'
import {torso,emblem,type Suit} from './torso'
import {forearm} from './sleeve'
import {cloth} from './drape'
import {lifeSurface} from './surface'
import {drivers} from './bind'

import {clipped,type ReadArms} from './overlap'

function patch(g:Pen,q:Projection,side:LifeSide){
  const {v}=g
  const arm=v.limb(side,'Arm')
  const rot=lifeSurface(v).motion[drivers.indexOf('upperarm01'+(side==='left'?'.L':'.R'))]!
  const axis=safe(sub(arm.b,arm.a))
  const outward=add(mul(rot.x,arm.sign),rot.z,.17)
  const normal=perpendicular(axis,outward)
  const facing=v.depth(normal)
  if(facing<.18||v.ama)return ''
  const rad=v.measure.bicep+.048
  const point=add(mix(arm.a,arm.b,.283),normal,rad)
  if(!q.visible(point,.09))return ''
  const center=v.pt(point),across=v.pt(cross(normal,axis)),down=v.pt(axis)
  const r=clamp(rad*.623,.115,.164)/16
  const matrix=[...across,...down].map(p=>+(p*r).toFixed(5)).join(' ')
  return group('arm-badge',emblem(g,[0,0],16),`transform="matrix(${matrix} ${pair(center)})"`)
}

export type Needlework={body?:string,left?:string,right?:string}
export function uniform(g:Pen,s:Suit,extra:Needlework={},readArms?:ReadArms){
  const {v,c,path,brush,line}=g
  const shell=tailor(v,s)
  const a=v.ama
  const q=projectSurface(v,shell)
  const field=(key:keyof typeof shell.bind[number])=>q.field(shell.bind.map(p=>p[key]))
  const fill=(d:string,paint:string)=>path(d,paint,0,undefined,' fill-rule="evenodd"')
  const edge=q.path()
  const main=a?c.dark:c.coat
  const boundary=path(edge,'none',2.06)
  let art=fill(edge,main)
  if(c.mask)return group('jacket',art)
  const arm=field('join'),low=field('lower'),side=field('side')
  readArms?.(q,i=>arm[i]!>0)
  const glove=(i:number)=>arm[i]!>0&&low[i]!>shell.lip
  const sleeve=(i:number)=>arm[i]!>0&&low[i]!<=shell.lip
  if(a)art+=fill(q.path(sleeve),c.cream)
  for(const k of [1,-1])art+=fill(q.path(i=>glove(i)&&side[i]!*k>0),a?c.skin:c.glove)
  const nn=normals(shell,2)
  const lamp=safe(add(add(mul(v.x,-.65),v.y,.802),v.eye,.545))
  const tone=q.field(nn.map(p=>dot(p,lamp)))
  if(c.flat){
    const dark=(i:number)=>tone[i]!<.076
    art+=fill(q.path(i=>dark(i)&&(a?arm[i]!<=0:!glove(i)),10,1.85),a?c.dark2:c.low)
    if(a)art+=fill(q.path(i=>dark(i)&&sleeve(i),9,1.7),c.trim)
    for(const k of [1,-1])art+=fill(q.path(i=>dark(i)&&glove(i)&&side[i]!*k>0,9,1.7),a?c.skinLow:c.sole)
    art+=fill(q.path(i=>tone[i]!>.87&&(a?arm[i]!<=0:!glove(i)),12,1.7),a?c.panel:c.trim)
    if(a)art+=fill(q.path(i=>tone[i]!>.791&&sleeve(i),12,1.7),c.ivory)
  }
  function paint(paths:P[][],weight:number,paint=c.ink,press=0){
    return paths.map(p=>press?brush(p,weight,paint,press,press):line(p,weight,paint)).join('')
  }
  const sn=field('sin'),cs=field('cos'),up=field('t'),y=field('level')
  const diff=(i:number,j:number)=>Math.abs(q.depth[i]!-q.depth[j]!)
  const torsoMask=q.path(i=>arm[i]!<=0)
  let bodice=torso(g,s,true)+(extra.body??'')
  if(!a){
    const seam=(t:number,front=true)=>q.lines((i,j)=>arm[i]!<=0&&arm[j]!<=0&&
      (cs[i]!>0)===front&&(sn[i]!<t)!==(sn[j]!<t)&&diff(i,j)<.061,9,2.9)
    const soft=c.flat?c.low:c.ink
    bodice+=paint(seam(0),1.84)+paint(seam(-.058),1.1,soft,.282)
    bodice+=paint(seam(0,false),1.414,soft,.212)
    for(const n of [-.836,.836]){
      bodice+=paint(seam(n),1.173,soft,.206)+paint(seam(n,false),1.028,soft,.174)
    }
    for(const level of [-.39,.15,.595,1.04]){
      // Place studs on the visible panel, not a screen-space line.
      let best=.024,at:P|undefined
      for(const i of q.occupied){
        if(cs[i]!<.8||arm[i]!>0)continue
        const value=(sn[i]!-.173)**2+(y[i]!-level)**2
        if(value<best){best=value;at=q.xy(i)}
      }
      if(at&&best<.002){
        bodice+=g.dot(at,2.493,c.brass,1.113,2.824,v.tilt(v.chest.y))
        if(c.flat)bodice+=g.dot([at[0]-.62,at[1]-.73],.83,c.cream)
      }
    }
  }
  art+=clipped('bodice',torsoMask,bodice)
  for(const who of sides){
    const k=who==='left'?1:-1
    const limb=cloth(v,v.limb(who,'Arm'))
    const own=(i:number)=>arm[i]!>0&&side[i]!*k>0
    const mask=q.path(own)
    const fin=forearm(g,limb)
    const fold=(l:number)=>q.lines((i,j)=>own(i)&&own(j)&&diff(i,j)<.05&&
       (up[i]!<l)!==(up[j]!<l)&&low[i]!<0,7,2.37)
    let trim=patch(g,q,who)
    const seam=c.flat?(a?c.low:c.trim):c.ink
    if(limb.upper.d>28){
      trim+=paint(fold(.83),1.686,c.ink,.16)
      trim+=paint(fold(.774),1.192,seam,.033)
    }
    trim+=fin.details+(extra[who]??'')
    art+=clipped(who+'-sleeve',mask,trim)
  }
  // A set-in seam follows the shoulder slope. The deeper pen stroke
  // only appears where the sleeve actually passes over another part.
  const seam=q.lines((i,j)=>(arm[i]!>0)!==(arm[j]!>0)&&diff(i,j)<.067,8,2.31)
  art+=paint(seam,a?1.56:1.293,a||!c.flat?c.ink:c.low,.2)
  const rims=q.lines((i,j)=>diff(i,j)>.073,5,1.573)
  art+=paint(rims,1.966,c.ink,.398)
  return group('jacket',art+boundary)
}
