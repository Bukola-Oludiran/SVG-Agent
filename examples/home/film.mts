import fs from 'node:fs'
import path from 'node:path'
import {buildShot} from '../../scripts/shot-handoff.mts'
import {parseFilm} from '../../src/film/core.ts'
import {filmRows} from '../../src/motion/acting/sheets.ts'
import {type XY,offset,from,times,aim,chart,ramp,rotate} from '../../src/motion/acting/score.ts'
import {type Pose,shot,rough,G,P,O,glove,neck,noseOn,eyesAt} from './block.mts'
import {at,n,group,trans,line,fill,spot,alpha,ink,gloss,gold} from './pen.mts'
import {defs} from './palette.mts'
import {faceDrawing} from './portrait.mts'
import {puff,ribbons,crown} from './hair.mts'
import {pendant,rivet} from './copper.mts'
import {coat,mantle,sleeve,gloveArt} from './tailor.mts'
import {hull,skull,claws} from './kingfisher.mts'
import {escapement,pilotLight} from './escapement.mts'
import {rudder,folded,flightWing} from './wing.mts'
const tidy=(s:string)=>s.replace(/(-?\d{1,4}\.\d{2})(?!\d)/g,k=>String(+Number(k).toFixed(1)))

const zero:XY=[0,0]
const rod=(d:number)=>line('M0 0H'+d,10,'#170f25')+line('M0 0H'+d,6.3,'url(#gilt)')+line('M1 -1.8H'+(d-1),1.6,'#ffdf87')
export function source(rows:Pose[],finish=true){
 const {move,spin,channel,expose,build}=filmRows(rows,24)
 const marks: {frame:number,draw:string,[key:string]:string|number|[string,number,number]}[]=[]
 const seen=new Map<string,string>(),expressions=[]
 for(const r of rows){
   const token=JSON.stringify(r.e)
   let id=seen.get(token)
   if(id===undefined){
      id='read-'+String(seen.size+1).padStart(3,'0')
      const f=faceDrawing(r.e,id,finish)
      expressions.push(group(id,f.face,'',seen.size?' opacity="0"':''))
      seen.set(token,id)
   }
   const onFace=(a:XY)=>times(rotate(from(a,r.skull),-r.e.roll),1/O)
   marks.push({frame:r.f,draw:id,nose:['oru-head',...onFace(r.nose)],eye:['oru-head',...onFace(r.eye)],
      far:['oru-head',...onFace(r.far)],lip:['oru-head',...onFace(r.lip)],chin:['oru-head',...onFace(r.chin)],
      ear:['compass',0,0],wrist:['hand',0,0],seam0:['hand',154.48,-93],seam1:['hand',213.52,-93],
      foot0:['pip-shin-0',0,0],foot1:['pip-shin-1',0,0],beak:['pip-head',...noseOn],
      pipEye:['pip-shutter',0,0],spark:['heart',0,0],crown:['crest',45,-66],tip:['silk-ends',-283,73],
      knee0:['leg0',27,0],knee1:['leg1',27,0],axle0:['strut0',49,0],axle1:['strut1',49,0],
      kneePin0:['strut0',0,0],kneePin1:['strut1',0,0],hip0:['pip-chest',-18,-53],hip1:['pip-chest',30,-53],
      lower:['pad',184,-47],upper:['pad',184,-93],side:['pad',259,-93]})
 }
 expose('read',(_,i)=>marks[i].draw)
 const portrait=group('read',expressions.join(''))
 function level(id:string,key:(r:Pose)=>string,print:(r:Pose)=>string){
   const pages=new Map<string,string>(),drawings:string[]=[]
   expose(id,r=>{
      const v=key(r)
      if(!pages.has(v)){
         const name=id+'-'+(pages.size+1)
         drawings.push(group(name,print(r),'',pages.size?' opacity="0"':''))
         pages.set(v,name)
      }
      return pages.get(v)!
   })
   return group(id,drawings.join(''))
 }
 const detail=rows[0].e.detail
 const silk=group('stream',group('silk-ends',level('silk-drawings',r=>[r.silk,r.wind,r.tip].join('/'),r=>ribbons(r.silk,r.tip,r.wind))),trans([-226,-124]))
 const knot=group('tie',group('chignon',level('hair-drawings',r=>[Math.round(r.e.yaw/2),Math.round(r.bun)].join('/'),r=>puff(r.e,r.bun))),trans([-183,-178]))
 const head=group('oru-head',silk+knot+level('locks',r=>[Math.round(r.e.yaw),Math.round(r.e.pitch)].join('/'),r=>crown(r.e))+portrait+group('compass',pendant()))
 const oru=group('oru',group('clothes',coat()+mantle())+head,'scale('+O+')')
 move('oru',r=>r.shoulder)
 move('oru-head',r=>[0,r.e.lift])
 spin('oru-head',zero,r=>r.e.roll)
 spin('silk-ends',times([-226,-124],O),r=>r.silk)
 spin('chignon',times([-183,-178],O),r=>r.bun)
 move('compass',r=>r.pendantJoint,O)
 spin('compass',zero,r=>r.pendant)
 const perch=group('arm',group('return-sleeve',sleeve())+group('hand-rig',gloveArt(),'scale('+G+')'))
 move('arm',r=>r.wrist)
 spin('arm',zero,r=>r.rotG)
 channel('foot-shadow','opacity',r=>ramp(r.time,18,24))
 channel('pad','scaleY',r=>r.compress,times(glove,G),true)
 spin('thumb',times([79,-63],G),r=>r.thumb)
 for(const [i,x,y] of [[0,173,-30],[1,156,2],[2,131,32]]){
    spin('digit-'+i,times([x-45,y+9],G),r=>r.curl*(.56+.28*i))
 }
 let legs=''
 for(const i of [0,1]){
   const x=i?24:-24
   legs+=group('pip-shin-'+i,claws(i),trans([x,0],0,.85,1))
     +group('leg'+i,rod(27))+group('strut'+i,rod(49)+rivet(zero,6.18))
   move('leg'+i,r=>r.legs[i].anchor,P)
   spin('leg'+i,zero,r=>r.legs[i].a)
   move('strut'+i,r=>r.legs[i].knee,P)
   spin('strut'+i,zero,r=>r.legs[i].b)
 }
 const fan=(id:string,near:boolean)=>level(id,r=>r.spread===-1?'rest':r.spread+'/'+r.flightPhase,r=>r.spread===-1?'':flightWing(r.spread,near,r.flightPhase,detail).art)
 const backWing=group('secondary',fan('far-wing',false),trans([0,-136],0,.91))
 const foreWing=group('primary',fan('near-wing',true),trans([22,-132]))
 const tail=group('pip-tail',level('plumes',r=>r.sections?[r.fan,r.swivel].join('/'):String(r.fan),r=>rudder(r.fan,detail,r.sections,r.swivel)),trans([89,-88]))
 const smallWing=group('pip-wing',folded(detail),trans([22,-132]))
 const headP=group('pip-head',skull(detail,rows[0].intensity),trans(neck))
 const tick=(r:Pose)=>chart(r.pipCell,[[0,0],[36,52],[69,159],[104,211]])
 const barrel=rows[0].sections?group('heart',level('drum',r=>String(r.pipCell),
    r=>escapement(r.depth,r.volume,tick(r),r.sections!,detail))+pilotLight(),trans([-48,-95])):undefined
 const body=group('pip-chest',backWing+tail+hull(detail,barrel)+headP+foreWing+smallWing)
 const pip=group('pip',legs+body,'scale('+P+')')
 move('pip',r=>r.base)
 spin('pip',zero,r=>r.rotG)
 move('pip-chest',r=>r.torso,P)
 spin('pip-chest',zero,r=>r.roll)
 const spinP=(target:string,pivot:XY,read:(r:Pose)=>number)=>spin(target,times(pivot,P),read)
 spinP('pip-head',neck,r=>r.nod)
 spinP('lower-bill',offset(neck,[-54,-5]),r=>-r.bill)
 spinP('pip-wing',[22,-132],r=>r.wing)
 spinP('pip-tail',[89,-88],r=>r.tail)
 spinP('crest',offset(neck,[18,-58]),r=>r.crest)

 channel('pip-wing','visible',r=>r.spread===-1?1:0)
 const eyelids=['pip-alert','pip-half','pip-dream']
 expose('pip-shutter',r=>eyelids[r.eyelid],eyelids)
 if(!rows[0].sections)spinP('watch-spring',[-48,-95],tick)
 spinP('hull-wheel',[18,-69],r=>-1.17*tick(r))
 spinP('hull-ratchet',[-6,-116],r=>.945*tick(r))
 spinP('heart-spark',[-48,-95],r=>.49*tick(r))
 channel('heartfire','opacity',r=>r.light)
 const art='<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080" overflow="visible" stroke-linejoin="round" stroke-linecap="round"><defs>'+defs+'</defs>'+oru+perch+pip+'</svg>'
 return {art,marks,...build(620)}
}
export function exposeFilm(rows:Pose[],title:string,finish=true){
 const {art,marks,sheet,motion}=source(rows,finish)
 const settings={...shot,frames:rows.length,title}
 const film=buildShot(art,motion,settings,sheet)
 film.shots[0].camera=rows.flatMap((r,i)=>{
   if(i&&r.camera.every((c,k)=>c===rows[i-1].camera[k]))return []
   const [x,y,scale]=r.camera
   return [{frame:i,x:960+x,y:540+y,scale,ease:'hold'}]
 })
 return {film:parseFilm(film),marks,sheet,motion,settings,art}
}
export function writeFilm(dest:string,rows:Pose[],name:string,verbose=false,finish=true){
 fs.mkdirSync(dest,{recursive:true})
 const {film,marks,sheet,motion,settings,art}=exposeFilm(rows,name,finish)
 const write=(file:string,value:unknown)=>fs.writeFileSync(path.join(dest,file),typeof value==='string'?value:JSON.stringify(value),{flag:'wx'})
 write('film.json',film)
 write('marks.json',marks)
 write('poses.json',rows)
 if(verbose){
   write('project.json',film.projects.study)
   fs.mkdirSync(path.join(dest,'source'),{recursive:true})
   for(const [k,v] of Object.entries({'art.svg':art,'exposures.json':sheet,'motion.json':motion,'shot.json':settings}))write('source/'+k,v)
 }
 console.log(name,rows.length,film.projects.study.motion.tracks.length,'tracks',sheet.layers.map(l=>l.drawings.length).join('/'),'drawings',art.length,'SVG bytes')
}
