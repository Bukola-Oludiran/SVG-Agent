/** A printable guide to the support changes. Reproject the same body,
 * hands and key at seven exposures. No movie frames or crops are used. */
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {Resvg} from '@resvg/resvg-js'
import {doc,rect,group,stroke,round,oval,shove,mask,n} from './ink.mts'
import {chair} from './floor.mts'
import {layers} from './scene.mts'
import {still} from './recipe.mts'
const W=2480,H=1832,paper='#fffaf1',ink='#211c34',teal='#006b70',rust='#ac4428',slate='#514c60'
const tint='#dbceb5'
const text=(s:string,x:number,y:number,size:number,type:'label'|'face'|'body'='body',color=ink,align='start')=>{
  const family=type==='label'?'Menlo':type==='face'?'Georgia':'Arial'
  const weight=type==='label'?' font-weight="bold" letter-spacing="1.8"':''
  return `<text x="${n(x)}" y="${n(y)}" text-anchor="${align}" fill="${color}" font-size="${size}" font-family="${family}"${weight}>${s}</text>`
}
const index=(t:number)=>'FRAME '+String(t).padStart(3,'0')
const line=(x1:number,x2:number,y:number,color=ink,h=2)=>stroke(`M${x1} ${y}H${x2}`,color,h)
function namespace(svg:string,id:string){
  return svg.replaceAll('id="','id="'+id).replaceAll('url(#','url(#'+id).replaceAll('href="#','href="#'+id)
}
function bounds(art:string){
  const im=new Resvg(doc(art),{font:{loadSystemFonts:false}}).render()
  const data=im.pixels
  let xmin=1920,xmax=0,ymin=1080,ymax=0
  for(let j=0;j<1080;j++){
    for(let i=0;i<1920;i++){
      if(data[(j*1920+i)*4+3]!<5)continue
      xmin=Math.min(i,xmin);xmax=Math.max(i,xmax)
      ymin=Math.min(j,ymin);ymax=Math.max(j,ymax)
    }
  }
  return {w:xmax-xmin+1,h:ymax-ymin+1,x:(xmin+xmax)/2,b:ymax}
}
type SheetPose=[number,number,number,string,string]
const steps:SheetPose[]=[
  [40,8,6,'On the seat','Her chest starts forward.'],
  [64,-33,4,'Clear of the stool','Both boots carry her weight.'],
  [104,-3,5,'One planted boot','Her left boot swings forward.'],
  [120,21,6,'Through the toe','The right heel lifts.']
]
const hands:SheetPose[]=[
  [215,9,14,'Slide in the key','The palm stays on the ledge.'],
  [240,-163,2,'Behind the bow','Her thumb presses from behind.'],
  [260,12,6,'A quarter turn','The ratchet catches the sixth tooth.']
]
const poses:ReturnType<typeof still>[]=[]
function drawStep([t,azimuth,elevation,title,note]:SheetPose,i:number){
  const q=layers(t,{lens:'coda',pass:'color',quality:'detailed',study:true,azimuth,elevation})
  const f=q.frame,r=q.scene.support
  poses.push(still(t,{shot:'study',azimuth,elevation}))
  const src=q.defs+(i<2?group('seat',chair(f.view,t),f.transform):'')+q.actor
  const box=bounds(src)
  const k=Math.min(512/box.w,669/box.h,90/(100*f.scale))
  const cx=377+575*i,base=900
  const x=cx-k*box.x,y=base-k*box.b
  let shadows=oval(cx,base-6,box.w*k*.59,18,'#d4bda9',.25)
  for(const side of ['left','right'] as const){
    const u=r[side],foot=q.scene.stance.feet[side]
    for(const point of ['heel','toe'] as const){
      const [px,py]=f.view.pt(foot[point]),a=u[point]
      if(a>0)shadows+=oval(x+k*(f.px+f.scale*px),y+k*(f.py+f.scale*py),25+a*32,6+a*4,'#73566a',.2+.4*a)
    }
  }
  let art=shadows+shove(x,y,namespace(src,'step'+i+'-'),0,k)
  const indent=cx-238
  art+=text(index(t),indent,962,24,'label',rust)+text(title,indent,1026,50,'face')
    +text(note,indent,1077,29,'body',slate)
  const meter=[r.sit,r.left.weight,r.right.weight]
  let start=indent
  for(let j=0;j<meter.length;j++){
    const width=472*meter[j]!
    if(width>0)art+=rect(start,1113,width,12,['#c69052',teal,'#a34048'][j]!)
    start+=width
  }
  if(i)art+=stroke('M'+(cx-287.5)+' 922v205',tint,1.7)
  return group('step-'+t,art)
}
function drawHand([t,azimuth,elevation,title,note]:SheetPose,i:number){
  const q=layers(t,{lens:'socket',pass:'color',quality:'detailed',study:true,azimuth,elevation})
  poses.push(still(t,{shot:'grip',azimuth,elevation}))
  const src=q.defs+q.actor
  const x=87+i*778,w=750,h=357,top=1272
  const zoom=[.458,.424,.459][i]!
  const px=[0,-64,0][i]!,py=[-47,-69,-108][i]!
  const cut=`M${x} ${top}h${w}v${h}h-${w}Z`
  const art=mask('window'+i,cut,rect(x,top,w,h,'#f1e7d7')+shove(x+px,top+py,namespace(src,'palm'+i+'-'),0,zoom))
    +text(index(t),x,1671,22,'label',rust)
    +text(title,x,1735,50,'face')+text(note,x,1784,29,'body',slate)
  return group('hand-'+t,art)
}
let plate=rect(0,0,W,H,paper)
 +text('A SONG FOR SIX   /   THE FIRST TICK',88,71,25,'label',rust)
 +text('AMA    03',2392,71,25,'label',rust,'end')
 +text('Where the weight goes',82,160,83,'face')
 +text('SUPPORT',1494,151,23,'label',teal)
const labels=['Seat','Left boot','Right boot']
for(let j=0;j<3;j++){
  const x=[1697,1880,2130][j]!
  plate+=round(x,141,11,['#c69052',teal,'#a34048'][j]!)+text(labels[j]!,x+24,151,30,'body',slate)
}
plate+=line(88,2392,193,ink,3)
for(const [i,s] of steps.entries()){plate+=drawStep(s,i);global.gc?.()}
plate+=line(88,2392,1170,ink,2.7)+text('The working hand',85,1242,56,'face')
  +text('Three views show the entire key with the clock case removed.',2393,1231,30,'body',slate,'end')
for(const [i,s] of hands.entries()){plate+=drawHand(s,i);global.gc?.()}
const path=process.argv[2]
if(!path)throw Error('Use study.mts output-directory [width]')
const width=Number(process.argv[3]??3840)
if(!Number.isInteger(width)||width<600||width>7680)throw Error('Choose a width from 600 through 7680.')
mkdirSync(path,{recursive:true})
const printed=doc(plate,W,H)
const ids=[...printed.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
const ref=[...printed.matchAll(/url\(#([^)]+)\)/g)].map(m=>m[1])
if(ids.length!==new Set(ids).size||ref.some(s=>!ids.includes(s)))throw Error('Check plate references.')
const png=new Resvg(printed,{fitTo:{mode:'width',value:width}}).render().asPng()
for(const [file,data] of Object.entries({'Movement.svg':printed,'Movement.png':png,'Movement.json':JSON.stringify(poses,null,2)+'\n'})){
 if(existsSync(join(path,file)))throw Error('Use a fresh location for the movement sheet')
 writeFileSync(join(path,file),data,{flag:'wx'})
}
console.log(poses.length,'poses on one sheet',printed.length,'bytes in source')
