/** 120 drawings at twelve per second. Send a stream of rendered PNGs
 * to ffmpeg. Never save a directory full of intermediate frames. */
import {shot} from '../poses.mts'
import {stage} from '../../../src/construction/life/model.ts'
import {drawStage} from '../../../src/construction/life/drawing.ts'
import {editLifePose} from '../../../src/construction/life/adjust.ts'
import {lifePortrait} from '../../../src/construction/life/portrait.ts'
import {portraitGuide} from '../../../src/construction/life/portrait-guide.ts'
import {type P,type V,mix,clamp,dist} from '../../../src/construction/space.ts'
import {writeFileSync} from 'node:fs'
import {once} from 'node:events'
import {text,label,color,key,sheet,panel,rect,raster} from './print.mts'

const beats:V[][]=[
  [[-5,5,-2],[-8,7,3],[11,-8,6],[28,-18,-4],[33,-14,-2],[39,-3,1],[31,4,3],[6,-3,4],[2,-1,2]],
  [[5,-8,0],[6,-10,2],[-8,-3,6],[-25,6,2],[-19,15,6],[-18,-4,2],[-12,3,6],[4,-9,0],[6,-6,-2]]]
const timing=[[0,6,13,21,26,35,41,52,59],[0,5,12,19,27,34,40,52,59]]
function ease(a:number,b:number,t:number){
 const x=clamp((t-a)/(b-a))
 return x*x*(3-2*x)
}
function acting(performer:number,t:number):V{
 const poses=beats[performer]!,stops=timing[performer]!
 const k=stops.findIndex(s=>s>t)
 if(k<1)return poses.at(-1)!
 const a=poses[k-1]!,b=poses[k]!
 const amount=ease(stops[k-1]!,stops[k]!,t)
 return mix(a,b,amount)
}
const roles=['oru','ama']as const
export function exposure(frame:number){
 const row=Math.floor(frame/60),f=frame%60
 const actor=roles[row]!
 const source=shot(actor,22,0,{azimuth:row?48:-43,elevation:row?3:2,pass:'ink',expression:'listen',
   scarf:'none',seat:'none',stroke:.645})
 const turn=acting(row,f)
 const next=acting(row,Math.min(59,f+3))
 const look=(row?-1:1)*(.192+.094*Math.sin(.124*f))
 const eyes:[number,number]=[clamp(look+(next[0]-turn[0])*.019,-.58,.58),clamp((turn[1]-next[1])*.023,-.42,.42)]
 const chest:V=[turn[0]*.055,turn[1]*.069+.43*Math.sin(f*.237),turn[2]*.102]
 const pose=editLifePose(source.pose,[{part:'chest',turn:chest},{part:'neck',turn}])
 const v=stage({...source,pose,gaze:eyes})
 const close=(t:number)=>Math.exp(-(((f-t)/1.019)**2))
 const blink=Math.max(close(row?24:7),close(row?49:44))
 const strength=row?.21+.61*ease(20,37,f):.29+.43*ease(8,25,f)-.16*ease(31,48,f)
 const detail=lifePortrait(v,{emotion:'smile',strength,blink})
 if(detail.warnings.length||detail.report.counts.clipped)throw Error('Clipped portrait at frame '+frame)
 const a=drawStage(v,detail)
 const construction=portraitGuide(v,detail)
 const name=row?'Ama answers':'Oru looks up'
 const {dark,teal,slate,rule,rust}=color
 const base:P=v.symbol('neck')
 const center:P=[base[0]+(row?-6:6),base[1]]
 const travel=dist(pose.points.head!,source.pose.points.head!)
 const h=1080,w=1800
 const title=label('A SONG FOR SIX   /   DRAWING STUDIES',56,46,20,rust)+label('MOTION    08',w-56,46,20,rust,'end')+
   text(name,53,123,62)+text('Inside the turn',956,120,47)+rect(56,158,1688,2.5,dark)
 const caption=label((row?'02   AMA':'01   ORU')+'    /    TURN  '+Math.round(turn[0])+'°    NOD  '+Math.round(turn[1])+'°    TILT  '+Math.round(turn[2])+'°',56,1026,20,teal)
 const frameA=panel(a,'ink',56,173,811,780,center,226,164)
 const frameB=panel(`<g opacity=".23">${a}</g>`+construction,'study',933,173,811,780,center,226,164)
 const art=title+frameA+frameB+rect(899,181,1.5,756,rule)+rect(56,953,1688,2.25,dark)+
  rect(56,952,1688*f/59,3,teal)+caption+key(968,1019,25)+label(String(f+1).padStart(2,'0')+' / 60',1744,1026,18,slate,'end')
 const drawing=sheet(art,w,h,name+' · Head and neck')
 if(/NaN|Infinity|undefined|<image|<filter/.test(drawing))throw Error('Invalid frame '+frame)
 return {drawing,stats:{frame,actor,turn,head:v.get('head'),base:v.get('neck'),travel,blink,
   counts:detail.report.counts,registration:dist(detail.seat.point(detail.seat.mount),v.get('head'))}}
}
const [mode,...args]=process.argv.slice(2)
if(mode==='preview'){
 for(const f of args.map(Number)){
   const {drawing,stats}=exposure(f)
   console.log(JSON.stringify(stats))
   writeFileSync('proof/still-'+f+'.png',raster(drawing,1440))
 }
}
if(mode==='render'){
 for(let i=0;i<120;i++){
   const {drawing,stats}=exposure(i)
   const pixels=raster(drawing,1800)
   if(!process.stdout.write(pixels))await once(process.stdout,'drain')
   process.stderr.write(JSON.stringify(stats)+'\n')
 }
}
