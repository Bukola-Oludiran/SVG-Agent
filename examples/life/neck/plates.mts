/** Compare contours on the very same pose, head, camera and paper.
 * Run with one argument, the output directory. */
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {shot,type Actor} from '../poses.mts'
import {stage} from '../../../src/construction/life/model.ts'
import {drawStage} from '../../../src/construction/life/drawing.ts'
import {editLifePose} from '../../../src/construction/life/adjust.ts'
import {lifePortrait} from '../../../src/construction/life/portrait.ts'
import {portraitGuide} from '../../../src/construction/life/portrait-guide.ts'
import {type P,type V,dist} from '../../../src/construction/space.ts'
import {label,text,body,key,rect,panel,sheet,raster,color} from './print.mts'
const out=process.argv[2]!
mkdirSync(join(out,'Poses'),{recursive:true})
const {rust,rule,dark}=color
function save(name:string,svg:string,w:number){
 if(/NaN|Infinity|undefined|<image|<filter/.test(svg))throw Error('Invalid plate '+name)
 const ids=[...svg.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
 if(ids.length!==new Set(ids).size)throw Error('Duplicate ID in '+name)
 writeFileSync(join(out,name+'.svg'),svg)
 writeFileSync(join(out,name+'.png'),raster(svg,w))
}
function study(actor:Actor,turn:V,azimuth:number,elevation:number,suffix='',pair=false){
 const base=shot(actor,22,0,{azimuth,elevation,pass:'ink',expression:actor==='oru'?'happy':'listen',
   scarf:'none',seat:'none',stroke:.67,gaze:[actor==='oru'?.18:-.18,.1]})
 const pose=editLifePose(base.pose,[{part:'neck',turn}])
 const job={...base,pose,neck:'fitted' as const}
 const v=stage(job)
 const a=lifePortrait(v)
 if(a.warnings.length||a.report.counts.clipped||dist(v.get('head'),a.seat.point(a.seat.mount))>1e-9)throw Error('Check skull seat')
 const after=drawStage(v,a)
 const overlay=`<g opacity=".215">${after}</g>`+portraitGuide(v,a)
 const p=v.symbol('neck')
 const center:P=[p[0]+(v.symbol('head')[0]-p[0])*.55,p[1]]
 const name=actor==='oru'?'Oru':'Ama'
 const width=pair?404:418,height=pair?434:436
 writeFileSync(join(out,'Poses',name+suffix+'.json'),JSON.stringify({...job,stroke:1,
   anchor:[center[0]/100,(center[1]-(pair?164:162)+height/4)/100],width,height,zoom:200},null,2)+'\n')
 let before=''
 if(pair){
   const classic=stage({...job,neck:'classic'})
   const b=lifePortrait(classic)
   if(JSON.stringify(b.seat)!==JSON.stringify(a.seat)||b.warnings.length||b.report.counts.clipped)throw Error('Unmatched head')
   before=drawStage(classic,b)
 }
 console.log(actor,turn,azimuth,elevation,suffix,center,a.report.counts)
 return {before,after,overlay,center,name}
}
const head=(w:number,s:string,c:string,t:string)=>label('A SONG FOR SIX    /    DRAWING STUDIES',70,59,23,rust)+
 label(c,w-70,59,23,rust,'end')+text(s,66,156,81)+body(t,w-70,149,29,color.slate,'end')+rect(70,197,w-140,3,dark)
if(process.argv[3]!=='views'){
 const w=2280,h=2016
 let art=head(w,'Where the head rests','NECK    07','Same head, shoulders and camera across each row.')
 for(const [k,s]of ['Previous neck','Under the drawing','Fitted neck'].entries()){
   const x=70+724*k
   art+=text(s,x,279,52)
   if(k>0)art+=rect(x-16,232,1.8,1625,rule)
 }
 const studies=[study('oru',[28,-18,-4],-43,2,'',true),study('ama',[-14,4,6],47,3,'',true)]
 for(const [r,{before,after,overlay,center,name}]of studies.entries()){
   const y=312+r*779
   for(const [k,artwork]of [before,overlay,after].entries()){
     const x=70+724*k
     art+=panel(artwork,'v'+r+k,x,y,692,743,center,202,164)
     art+=rect(x,y+743,692,1.8,rule)
   }
   art+=label(name.toUpperCase(),73,y+36,23,rust)
 }
 art+=rect(70,1876,2140,2.7,dark)+key(87,1942,27)+body('Trace the nape up to the skull. Follow the throat under the jaw.',w-66,1950,30,color.slate,'end')
 save('Neck-comparison',sheet(art,w,h,'Where the head rests · Oru and Ama'),w)
}
if(process.argv[3]!=='compare'){
 const w=2280,h=1980
 let art=head(w,'Around the skull','CONSTRUCTION    09','One pose for each character. Three views of the same turn.')
 const angles=[[-69,0],[-122,-6],[115,14]] as const
 for(const [k,s] of ['The jaw','The nape','The far side'].entries()){
   const x=70+724*k
   art+=text(s,x,279,52)
   if(k>0)art+=rect(x-16,232,1.8,1581,rule)
 }
 for(const [r,actor]of (['oru','ama'] as const).entries()){
   const y=318+r*759
   for(const [k,[az,el]]of angles.entries()){
     const x=70+724*k
     const a=study(actor,r?[-16,12,-7]:[18,-9,6],r?-az:az,el,'-'+(k+1))
     art+=panel(k===1?a.overlay:a.after,'a'+r+k,x,y,692,722,a.center,209,162)
     art+=rect(x,y+722,692,1.8,rule)
     if(k===0)art+=label(a.name.toUpperCase(),x+3,y+28,22,rust)
   }
 }
 art+=rect(70,1831,2140,2.7,dark)+key(87,1898,27)+body('The jaw hinge sits in front of the ear. The neck meets the skull farther back.',w-66,1906,29,color.slate,'end')
 save('Neck-construction',sheet(art,w,h,'Around the skull · Oru and Ama'),w)
}
