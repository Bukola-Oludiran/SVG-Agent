/** Build the paper studies and individual replayable inputs. */
import {Resvg} from '@resvg/resvg-js'
import {comparison,save,view,isolated,label,small,face,place,doc,rule,rect,navy,red,slate,salt,teal,value} from './paper.mts'
import {shot,keys,presets,photos,type Actor,type Frame,type Method} from './poses.mts'
import {stage} from '../../src/construction/life/model.ts'
import {drawStage} from '../../src/construction/life/drawing.ts'
import form from './form/scores.json'
import first from './results.json'
import extra from './transfer-results.json'

save('Before and after',comparison())
save('Measured joints',comparison(true))

const W=2240,span=2096,start=72
function header(id:string,title:string,sub:string[]){
  let s=small('A SONG FOR SIX     /     FIGURE STUDIES',72,63,red,22)
  s+=small(id,W-start,63,teal,22,'end')+face(title,69,159,78)
  sub.forEach((t,i)=>s+=label(t,W-start,sub.length===1?148:123+41*i,31,slate,'Arial',400,'end'))
  return s+rule(start,205,span,0,navy,2.1)
}
function foot(y:number,left:string,right:string){
  return rule(start,y,span,0,navy,1.72)+small(left,72,y+67,teal,21)+small(right,W-start,y+67,red,21,'end')
}
const cases:[Actor,number,number][]=[
  ['oru',18,4],['oru',34,2],['oru',40,2],['oru',1,5],
  ['ama',20,2],['ama',42,4],['ama',4,4],['ama',6,4]
]
const angles=(n:number,slot:number)=>{
  const [a,e]=photos(keys[n]!)[slot]!
  return Math.abs(a!)+'° '+(a!<0?'L':'R')+'   /   '+Math.abs(e!)+'° '+(e!<0?'BELOW':'ABOVE')
}
function gesture(){
  let art=header('03    GESTURE','Eight small moments',['Follow the line from the head to the feet.','Which foot carries the weight?'])
  for(const [i,[actor,n,slot]] of cases.entries()){
    const x=start+i%4*524,y=220+Math.floor(i/4)*774
    const title=presets[keys[n]!]!.name
    const spec=shot(actor,n,slot)
    isolated('Recipes/'+(actor==='oru'?'Oru':'Ama')+' - '+title,spec)
    art+=view(spec,x-8,y,520,600)
    art+=rule(x+21,y+605,465)+face(title,x+21,y+668,44)+small(angles(n,slot),x+21,y+712,teal,19.7)
  }
  art+=foot(1742,'ORU    /    AMA','UNCHANGED POSES     /     MEASURED CAMERAS')
  return doc('Natural poses · eight small moments',W,1852,art)
}
function turn(){
  let art=header('04    CAMERA','The same pose, five ways',['Read each row from left to right.','The camera moves around the figure.'])
  for(const [i,slot] of [0,1,2,4,6].entries()){
    const x=start+i*419.2
    art+=small(angles(1,slot),x+209.6,284,teal,21,'middle')
    if(i)art+=rule(x,246,0,1161)
    for(const [j,actor] of (['oru','ama'] as const).entries()){
      const y=293+j*579,n=j?9:1
      const spec=shot(actor,n,slot)
      art+=view(spec,x+1,y,417,490)
      const err=value(actor,n,slot).selected.edge
      art+=label(err.toFixed(2)+'%',x+210,y+534,32,slate,'Georgia, serif',400,'middle')
    }
  }
  art+=rule(72,863,span)
  art+=rule(72,1450,span,0,navy,2)
  art+=label('The numbers show the mean forearm and shin edge error as a percentage of standing height. Lower is better.',72,1515,30,slate)
  art+=small('ORU IN STRIDE     /     AMA AT TEA',72,1589,teal,21)+small('LEFT OR RIGHT     /     CAMERA ELEVATION',2168,1589,red,21,'end')
  return doc('The same pose, five ways',W,1640,art)
}
save('Natural poses',gesture())
save('Turn study',turn())

// Vertical extent of each rest mesh, before stature normalization.
// All four use the same scale. These are fitted body presets for the
// exercise, not a statement of the characters' canonical heights.
const heights={compact:1.4452037,ama:1.4709656,oru:1.5706625,tall:2.1670804}
const pct=(v:number)=>v.toFixed(2)+'%'
function bodies(){
  const floor=1182
  let art=header('05    PROPORTION','Four builds at one scale',['One gesture, camera and costume.','Oru’s reference height is 100%.'])
  const scores=form.summary.all.samples
  art+=rule(start,floor,span,0,navy,1.91)
  const frames=Object.keys(heights) as Frame[]
  for(const [i,b] of frames.entries()){
    const x=start+524*i+262
    const q=shot('ama',2,4,{},b)
    const body=drawStage(stage(q))
    const box=new Resvg('<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="2400" stroke-linejoin="round" stroke-linecap="round">'+body+'</svg>',{font:{loadSystemFonts:false}}).getBBox()!
    const scale=heights[b]*.511
    const top=floor-box.height*scale
    if(top<238||box.width*scale>502)throw Error('Body outside reserved space '+b+' '+top)
    art+=place(body,x-(box.x+box.width/2)*scale,floor-(box.y+box.height)*scale,scale)
    const relative=Math.round(heights[b]/heights.oru*100)
    art+=rule(x-232,top,90,0,teal,2.24)+small(relative+'%',x-231,top-17,teal,22)
    art+=face(b[0]!.toUpperCase()+b.slice(1),x-226,floor+79,52)
    art+=label(pct(scores.lengths[b])+'  →  '+pct(scores.selected[b]),x-226,floor+151,41,slate,'Menlo, monospace')
  }
  const summary=form.summary.all
  art+=rule(start,1384,span)
  art+=face('Body measurement error',start,1475,51)+label(pct(summary.lengths)+'  →  '+pct(summary.selected),2160,1475,54,teal,'Menlo, monospace',400,'end')
  art+=label('The first estimate uses length cues. The trained estimate also uses girth. They predict hip, waist, rib and limb size.',start,1543,31,slate)
  art+=label('The average covers 24 test builds. The length estimate was slightly closer for the compact and tall builds shown here.',start,1594,31,slate)
  art+=foot(1652,'AMA’S COSTUME     /     HAND ON HIP','MEAN ABSOLUTE PERCENTAGE ERROR     /     LOWER IS BETTER')
  return doc('Four builds at one scale',W,1764,art)
}
save('Body study',bodies())

type Metric='edge'|'joint'|'elbow'|'knee'
type Key='prior'|'basic'|'selected'
const rows=[...first.rows,...extra.rows]
const methods=[['prior','Previous rules',slate],['basic','Simple fit',slate],['selected','SkillOpt',teal]] as const
const table=(actor:string,metric:Metric)=>{
  const r=rows.filter(v=>!actor||v.actor===actor)
  const mean=(m:Key)=>r.reduce((s,v)=>s+v.values[m][metric],0)/r.length
  return {n:r.length,prior:mean('prior'),basic:mean('basic'),selected:mean('selected')}
}
function scores(){
  let art=header('06    RESULTS','Where the fit helps',['64 poses × 4 builds × 7 cameras','Error as a share of standing height'])
  const cols=[965,1399,1832]
  for(const [j,[key,t,col]] of methods.entries()){
    art+=small(t.toUpperCase(),cols[j]!,288,col,24,'middle')
  }
  art+=small('MEAN PROJECTED ERROR',start,288,slate,24)+rule(start,321,span)
  const metrics:[string,string,Metric][]=[
    ['Oru  /  448 views','oru','edge'],['Ama  /  448 views','ama','edge'],['Tall  /  448 views','tall','edge'],['Compact  /  448 views','compact','edge'],
    ['All builds  /  1,792 views','','edge'],['Knees only','','knee'],['Elbows only','','elbow']
  ]
  for(const [i,[t,b,metric]] of metrics.entries()){
    const v=table(b,metric),y=381+86*i+(i>4?48:0)
    const strong=i===4
    if(strong)art+=rect(start-12,y-59,span+24,84,'#e0eee8')
    art+=label(t,start+1,y,38,navy,'Georgia, serif',strong?700:400)
    for(const [j,[key,,col]] of methods.entries()){
      const x=cols[j]!
      const smallest=v[key]===Math.min(...methods.map(([m])=>v[m]))
      art+=label(pct(v[key]),x,y,37,smallest?teal:slate,'Menlo, monospace',strong||smallest?700:400,'middle')
    }
    if(i<4||i===5)art+=rule(start,y+24,span)
    if(strong)art+=small('JOINT CENTERS',start,y+80,red,17)
  }
  art+=rule(start,989,span,0,navy,2)
  art+=label('The first five rows use 24 points on the forearms and shins. The last two rows measure each joint center directly.',start,1051,31,slate)
  art+=label('These are repeated views of the same bodies. They measure pose geometry. Expression, clothing and acting are separate.',start,1100,31,slate)
  art+=face('One turn the fit missed',start,1223,58)
  art+=label('Oru turns her hips. The new rule puts both elbows too far inside the orange guide marks.',start,1285,31,navy)
  const n=27,slot=3
  for(const [j,[key,t]] of methods.entries()){
    const method:Method=key==='selected'?'trained':key
    const q=shot('oru',n,slot,{method})
    const x=start+j*707
    art+=view(q,x-8,1310,338,492)+view(q,x+311,1310,338,492,{n,i:slot,frame:'oru'})
    if(j)art+=rule(x-17,1317,0,573)
    art+=rule(x+18,1801,613)
    art+=label(t,x+18,1867,37,navy,'Georgia, serif')
    art+=label(pct(value('oru',n,slot)[key].edge),x+637,1866,37,j===0?teal:slate,'Menlo, monospace',700,'end')
  }
  art+=label('This view had the largest increase in edge error against the previous rules. Check the upper arms in a second view.',start,1966,31,slate)
  art+=foot(2025,'TEAL    /    PREDICTED       ORANGE    /    MEASURED','HIP TURN    /    17° RIGHT    /    21° ABOVE')
  return doc('What improved and where the fit missed',W,2137,art)
}
save('Results',scores())
