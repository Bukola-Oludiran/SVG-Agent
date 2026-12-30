import {writeFileSync as write,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {Resvg} from '@resvg/resvg-js'
import {lifeSvg,drawStage,onPaper} from '../../src/construction/life/drawing.ts'
import {stage,type LifeInput} from '../../src/construction/life/model.ts'
import {marksSchema,overlay} from '../../src/construction/life/overlay.ts'
import {shot,sourceKey,keys,type Frame,type Actor,type Method,photos} from './poses.mts'
import observations from './measurements.json'
import results from './results.json'
import transfer from './transfer-results.json'

export const out=process.argv[2]!
export function save(name:string,svg:string,scale=1){
  const svgPath=join(out,name+'.svg')
  if(/NaN|Infinity|undefined|<image|<filter/.test(svg))throw Error('Invalid '+name)
  mkdirSync(join(svgPath,'..'),{recursive:true})
  write(svgPath,svg)
  const res=new Resvg(svg,{fitTo:{mode:'zoom',value:scale}})
  write(join(out,name+'.png'),res.render().asPng())
}
export function isolated(name:string,input:LifeInput){
  save(name,lifeSvg(input),1.63)
  write(join(out,name+'.json'),JSON.stringify(input,null,2)+'\n')
}
export const paper='#fffcf6',navy='#202237',slate='#505665',salt='#d7d0c4',red='#b84529',teal='#146f71'
export const escape=(v:string)=>v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export const rule=(x:number,y:number,w:number,h=0,c=salt,t=1.38)=>`<path d="M${x} ${y}l${w} ${h}" stroke="${c}" stroke-width="${t}"/>`
export const rect=(x:number,y:number,w:number,h:number,c:string)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`
export const label=(s:string,x:number,y:number,n=22,c=navy,f='Arial',weight=400,anchor='start',spacing=0)=>
  `<text x="${x}" y="${y}" fill="${c}" font-family="${f}" font-size="${n}" font-weight="${weight}" text-anchor="${anchor}" letter-spacing="${spacing}">${escape(s)}</text>`
export const small=(s:string,x:number,y:number,c=teal,sz=20,align='start')=>label(s,x,y,sz,c,'Menlo, monospace',700,align,1.84)
export const face=(s:string,x:number,y:number,n=65,c=navy)=>label(s,x,y,n,c,'Georgia, serif')
export const doc=(title:string,w:number,h:number,art:string)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" stroke-linejoin="round" stroke-linecap="round"><title>${escape(title)}</title>${rect(0,0,w,h,paper)}${art}</svg>`
export const place=(art:string,x:number,y:number,s=1)=>`<g transform="translate(${x} ${y}) scale(${s})">${art}</g>`
export const truth=(b:Frame,n:number)=>marksSchema.parse(observations[sourceKey(b,n) as keyof typeof observations])
export const value=(b:Frame,n:number,i:number)=>{
  const name=keys[n]!,pair=String(photos(name)[i])
  const row=(n<17?results:transfer).rows.find(r=>r.actor===b&&r.pose===name&&String(r.camera)===pair)
  if(!row)throw Error('No score')
  return row.values
}
export function view(input:LifeInput,x:number,y:number,w:number,h:number,marks?:{n:number,i:number,frame:Frame}){
  const v=stage({...input,width:w,height:h})
  const drawing=drawStage(v)
  const image=marks?`<g opacity=".195">${drawing}</g>`+overlay(v,truth(marks.frame,marks.n),marks.i):drawing
  return place(onPaper(v,image),x,y)
}
export type Pair={actor:Actor,pose:number,slot:number}
export const pairs:Pair[]=[{actor:'oru',pose:1,slot:2},{actor:'ama',pose:9,slot:4}]
export function comparison(reference=false){
  const W=2240,H=1310
  let art=small('A SONG FOR SIX     /     FIGURE STUDIES',72,63,red,22)
  art+=small(reference?'02    MEASURED JOINTS':'01    MATCHED VIEWS',2168,63,teal,22,'end')
  art+=face(reference?'Where the joints land':'Oru in stride, Ama at rest',69,159,78)
  if(reference){
    for(const [i,[c,s]] of [[red,'MakeHuman'],[teal,'SVG Agent']].entries()){
      const x=1611+307*i
      art+=rect(x,126,30,30,c!)+label(s!,x+48,151,31,navy)
    }
  }else{
    art+=label('Same camera, reach and costume',2167,123,32,slate,'Arial',400,'end')
    art+=label('Only the joint and contour rules change',2167,164,32,slate,'Arial',400,'end')
  }
  art+=rule(72,205,2096,0,navy,2.1)
  for(const [j,{actor,pose,slot}] of pairs.entries()){
    const x=j?1156:72
    const values=value(actor,pose,slot)
    art+=face(j?'Ama':'Oru',x,286,54)
    art+=small(j?'48° RIGHT   /   7° ABOVE':'32° LEFT   /   16° ABOVE',x+1012,280,slate,20,'end')
    if(j)art+=rule(1120,234,0,812)
    for(const [i,method] of (['prior','trained'] as Method[]).entries()){
      const trained=method==='trained',spec=shot(actor,pose,slot,{method})
      const x0=x+537*i
      art+=view(spec,x0-19,293,510,636,reference?{n:pose,i:slot,frame:actor}:undefined)
      const color=trained?teal:slate
      const err=trained?values.selected.edge:values.prior.edge
      art+=rule(x0,943,472,0,trained?teal:salt,trained?3:1.9)
      art+=small(trained?'AFTER':'BEFORE',x0+1,995,color,24)
      art+=label(err.toFixed(2)+'%',x0+472,997,39,color,'Georgia, serif',400,'end')
    }
    art+=label(j?'The top leg crosses the other. The lower foot stays planted.':'The back knee bends while the ankle stays in place.',x,1065,31,navy)
  }
  art+=rule(72,1107,2096,0,navy,1.67)
  art+=label('Each percentage is the mean edge error at 24 points on the forearms and shins, relative to standing height.',72,1170,32,slate)
  art+=small('MAKEHUMAN     /     SKILLOPT     /     SVG AGENT',72,1250,teal,21)
  art+=small('TWO EXAMPLES     /     LOWER IS BETTER',2167,1250,red,21,'end')
  return doc('A Song for Six · '+(reference?'Joint comparison':'Oru in stride, Ama at rest'),W,H,art)
}
