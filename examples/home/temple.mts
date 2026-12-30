import {earModel} from '../../src/construction/auricle.ts'
import type {oru} from './cast.mts'
import {type Pt, ink,gloss,at,n,clip,smooth,fill,line,weight,offset,spot,ribbon,spline,mix,mask,span,star,alpha,group,fx,trans} from './pen.mts'
export function auricle(r:ReturnType<typeof oru>){
 const m=earModel(r.form,r.style.planes!,-1)
 const p=(v:number,u:number,lift=0)=>r.project(m.at(v,u,true,lift))
 const front=p(.45,1),canal=r.project(m.canal)
 const lobe=p(.105,.47)
 const shadow=[offset(front,3,7),offset(lobe,12,3),offset(lobe,23,21)]
 const skin=(v:number,u:number)=>{const b=p(v,u);return offset(b,9*u,-3*Math.sin(v*3.14))}
 const outside=[[.36,.96],[.68,1],[.86,.85],[.965,.54],[.99,0],[.93,-.8],[.70,-1],[.49,-1],[.15,-.74],[.02,-.16],[.06,.7],[.22,.98],[.39,.85]].map(([v,u])=>skin(v,u))
 const helix=[skin(.56,.75),skin(.76,.66),skin(.888,-.07),skin(.761,-.6),skin(.477,-.57)]
 const fork=[skin(.844,-.08),skin(.71,.24),skin(.61,.18),skin(.44,-.22),skin(.36,.26)]
 const shell=fill(spline(outside)+'Z','url(#earshade)')+line(spline(outside.slice(0,-2)),2.6)+weight(outside.slice(-4),2.3,'#a9443b')
 const hollow='M'+at(helix[0])+spline(helix,1,'L')+'Q'+at(skin(.67,-.54))+' '+at(skin(.61,.29))+'Q'+at(skin(.46,-.59))+' '+at(skin(.32,.25))+'Q'+at(skin(.23,.67))+' '+at(skin(.19,.1))+'Q'+at(skin(.135,.94))+' '+at(skin(.4,.61))+'Q'+at(skin(.54,.22))+' '+at(helix[0])+'Z'
 const art=fx(weight(shadow,7,'#6d2339'))+shell+fill(hollow,'#6f263d')+weight(helix.slice(0,4),2.6,'#512032')+fx(weight(outside.slice(1,7),4.78,'#ffd67b')+weight([skin(.3,-.46),skin(.43,-.63),skin(.67,-.72)],1.92,'#e88549')+weight(fork,2.53,'#d46140'))
 return {art,front,canal,lobe}
}
