/** Render the same construction as the offline player. Every pass is an
 * SVG built from the solved frame. FFmpeg only packages PNG exposures. */
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Resvg} from '@resvg/resvg-js'
import {figureItem} from '../../src/construction/pose.ts'
import {example} from '../../src/construction/index.ts'
import {benchMotion,timing,listenMotion,listening} from '../../src/construction/force/timing.ts'
import {studyView,type Study,type StudyView} from '../../src/construction/force/view.ts'
import {studyArt} from '../../src/construction/force/drawing.ts'
import {colors,type Pass} from '../../src/construction/force/pen.ts'
import comparison from './comparison.json'
import {handFrame} from '../../src/construction/volume-read.ts'
import {perch} from '../../src/construction/force/pip.ts'
import {dist,distance2,type V,dot,sub,norm,clamp,rad} from '../../src/construction/space.ts'
const folder=resolve(process.argv[2]!)
if(existsSync(folder))throw Error('Use a new output directory.')
mkdirSync(folder,{recursive:true})
const save=(file:string,obj:Uint8Array|string)=>writeFileSync(resolve(folder,file),obj,{flag:'wx'})
const cast={oru:figureItem.parse(example('oru-ready').plan.items[0]),ama:figureItem.parse(example('ama').plan.items[0])}
const shot=benchMotion(cast.oru)
function frame(f:number){
  const {request,view}=shot(f)
  return studyView(cast.oru,request,{...view,pass:'color'})
}
const quiet=(key:keyof typeof cast,beat:'listen'|'sit'|'wait',view:StudyView={})=>
  studyView(cast[key],{beat},{pass:'color',...view})
const fontFiles=['Arial','Arial Bold','Georgia','Georgia Italic','Courier New','Courier New Bold']
 .map(f=>'/System/Library/Fonts/Supplemental/'+f+'.ttf').filter(existsSync)
const font={loadSystemFonts:!fontFiles.length,fontFiles,defaultFontFamily:'Arial'}
const render=(svg:string,width?:number)=>new Resvg(svg,{font,...(width?{fitTo:{mode:'width',value:width}}:{})}).render().asPng()
const paper='#fffdf8',black='#1d2338',rust='#b14127',teal='#065f61',muted='#585e62',line='#d8d5c8'
const svg=(w:number,h:number,art:string,bg=paper)=>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" stroke-linejoin="round" stroke-linecap="round"><rect width="100%" height="100%" fill="${bg}"/>${art}</svg>`
const rule=(x:number,y:number,x2:number,y2:number,color=line,w=1)=>
  `<path d="M${x} ${y}L${x2} ${y2}" fill="none" stroke="${color}" stroke-width="${w}"/>`
const label=(x:number,y:number,t:string,size=18,color=black,family='Arial',bold=false,anchor='start',space=0)=>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${family}" font-size="${size}" letter-spacing="${space}" fill="${color}" font-weight="${bold?700:400}">${t}</text>`
const note=(x:number,y:number,t:string,c=teal,anchor='start')=>label(x,y,t,16,c,'Arial',true,anchor,2.38)
const count=(i:number)=>i.toString().padStart(3,'0')
const at=(body:string,x:number,y:number,k=1)=>`<g transform="translate(${x} ${y}) scale(${k})">${body}</g>`
const art=(v:Study,pass:Pass)=>studyArt({...v,pass,view:{...v.view,pass},c:colors(pass,v.ama)})
const savePrint=(name:string,d:string,width:number)=>{
  save(name+'.svg',d)
  save(name+'.png',render(d,width))
}
function joints(){
  const {reference,control}=comparison
  const solve=(actor:typeof cast.oru)=>{
    const {request,view}=listenMotion(actor)(61)
    return studyView(actor,request,{...view,azimuth:48,pass:'color'})
  }
  const a=solve(cast.oru),b=solve({...cast.oru,segments:reference})
  const w=1980,h=1150
  const pct=(n:number)=>(100*n).toFixed(1)+'%'
  const elbow=(v:Study)=>v.space.point(v.j.rightElbow!)
  const d=(dist(elbow(a),elbow(b))/a.s.scale).toFixed(2)
  let g=note(64,53,'A SONG FOR SIX     /     POSE STUDY',rust)+
     label(61,132,'Where the elbow goes',68,black,'Georgia')+
     note(w-62,117,'ORU    /    LISTEN    /    48°    /    F 061',teal,'end')+rule(64,163,w-64,163,black,2)
  const panel=(i:number,x:number,y:number,k:number,content:string)=>{
    const left=64+i*624
    return `<clipPath id="focus${i}"><rect x="${left}" y="190" width="604" height="724"/></clipPath>`+
      `<g clip-path="url(#focus${i})">${at(content,left+302-x*k,552-y*k,k)}</g>`+
      rule(left,914,left+604,914,black,1.7)
  }
  const stick=(v:Study,ref:boolean)=>{
    const [[sx,sy],[ex,ey],[wx,wy]]=[v.joint('rightShoulder'),v.joint('rightElbow'),v.joint('rightWrist')] as const
    const color=ref?teal:rust
    const path='M'+sx+' '+sy+' L'+ex+' '+ey+' L'+wx+' '+wy
    return `<path d="${path}" fill="none" stroke="${color}" stroke-width="1.67"${ref?'':' stroke-dasharray="3 2"'}/>`+
      `<circle cx="${ex}" cy="${ey}" r="3.9" fill="${ref?color:paper}" stroke="${color}" stroke-width="1.34"/>`+
      `<circle cx="${sx}" cy="${sy}" r="2" fill="${color}"/>`
  }
  const [x,y]=a.joint('rightWrist')
  const overlay=`<g opacity=".24">${art(b,'ink')}</g>`+stick(a,false)+stick(b,true)+
    `<circle cx="${x}" cy="${y}" r="3.25" fill="white" stroke="${black}" stroke-width="1.54"/>`
  g+=panel(0,311,235,2.24,art(a,'color'))+panel(1,241,272,4.14,overlay)+panel(2,311,235,2.24,art(b,'color'))
  const legend=(i:number,tag:string,title:string,body:string,color:string)=>{
    const u=64+i*624
    return note(u,961,tag,color)+label(u-2,1023,title,44,black,'Georgia')+label(u,1077,body,24,muted)
  }
  g+=legend(0,'01    /    ORIGINAL','Oru’s proportions','The forearm is '+pct(control.forearmShare)+' of the arm.',rust)+
    legend(1,'02    /    JOINTS IN 3D','Same wrist target','The elbow moved '+d+' head lengths in space.',black)+
    legend(2,'03    /    MPFB','Reference proportions','The forearm is '+pct(reference.forearmShare)+' of the arm.',teal)
  savePrint('Where the elbow goes',svg(w,h,g),w)
}
function print(){
  const w=1960,h=1160
  let text=note(65,51,'A SONG FOR SIX     /     ORU AND PIP',rust)+
    label(62,121,'The weight of a hand',64,black,'Georgia')+
    note(w-67,116,'GESTURE STUDY     /     24 FPS',teal,'end')+
    rule(66,155,w-66,155,black,1.86)
  const rows=[
    [0,'Touch','The feet still carry Oru.'],
    [44,'Lean','The hand takes part of the weight.'],
    [89,'After takeoff','Pip rises. Oru pushes back.'],
  ] as const
  for(const [i,[f,title,copy]] of rows.entries()){
    const x=62+i*621,v=frame(f)
    if(i)text+=rule(x-13,201,x-13,1094)
    text+=at(art(v,'color'),x-9,165,.938)
    text+=label(x+32,1044,title,40,black,'Georgia')+note(x+552,1042,'F '+count(f),rust,'end')+
      label(x+33,1088,copy,23,muted)
  }
  savePrint('The Weight of a Hand',svg(w,h,text),2940)
  const front=quiet('oru','wait'),hear=quiet('oru','listen',{azimuth:38}),sit=quiet('ama','sit',{pip:true,azimuth:42})
  const rows2=[
    [front,'Wait','One high hip. One loose knee.'],
    [hear,'Listen','The hand cups the ear.'],
    [sit,'Answer','The stool supports the pelvis.'],
  ] as const
  let a=note(65,51,'A SONG FOR SIX     /     ORU AND AMA',rust)+
    label(62,121,'A sound in the workshop',62,black,'Georgia')+
    note(w-67,116,'ACTING STUDY     /     INK',teal,'end')+
    rule(66,155,w-66,155,black,1.86)
  for(const [i,[v,title,copy]] of rows2.entries()){
    const x=62+i*621
    if(i)a+=rule(x-13,201,x-13,1094)
    a+=at(art(v,'ink'),x-10,167,.939)
    a+=label(x+32,1044,title,40,black,'Georgia')+note(x+552,1042,v.ama?'AMA':'ORU',teal,'end')+
      label(x+33,1088,copy,23,muted)
  }
  savePrint('A Sound in the Workshop',svg(w,h,a,'#ffffff'),2940)
}
function pair(v:Study,f:number){
  const w=1520,h=1080
  const cue=f<12?'First touch':f<59?'Lean':f<66?'Takeoff':f<88?'Push back':'Settle'
  let g=note(68,56,'01     /     GESTURE',teal)+note(w/2+64,56,'02     /     ORU AND PIP',teal)+
    rule(66,82,w-66,82,black,1.43)+rule(w/2,116,w/2,958)
  g+=at(art(v,'flow'),50,96,1)+at(art(v,'color'),810,96,1)
  const ratio=f/(timing.frames-1),end=w-300,x=337+ratio*(end-337)
  g+=label(68,1024,cue,33,black,'Georgia')+rule(337,1013,end,1013,line,3)+rule(337,1013,x,1013,teal,4)
  for(const key of [0,44,63,84,107]){
    const u=337+(end-337)*key/(timing.frames-1)
    g+=rule(u,1006,u,1020,black,1.4)
  }
  g+=`<circle cx="${x}" cy="1013" r="8" fill="${rust}"/>`+
    label(w-67,1020,'F '+count(f)+' / 107',20,teal,'Courier New',true,'end',.84)
  return svg(w,h,g,'#ffffff')
}
function proof(){
  const frames=[0,11,24,35,44,55,62,63,64,71,76,83,90,96,107]
  let g=''
  for(const [i,f] of frames.entries()){
    const x=i%5*330,y=Math.floor(i/5)*462
    g+=at(art(frame(f),'color'),x,y,.5)+label(x+18,y+35,count(f),18,muted,'Courier New')
  }
  savePrint('Exposure sheet',svg(1650,1386,g,'white'),1980)
  // No opacity blending in the final drawings. These stacked passes
  // are a separate inspection aid for hold, load and separation.
  let onions=''
  for(const [i,keys] of [[0,24,44],[62,63,64],[65,70,78]].entries()){
    let over=''
    for(const f of keys)over+='<g opacity=".42" style="mix-blend-mode:multiply">'+art(frame(f),'flow')+'</g>'
    onions+=at(over,660*i,0)+label(i*660+330,938,keys.map(count).join('   /   '),24,teal,'Courier New',true,'middle')
  }
  savePrint('Contact overlays',svg(1980,988,onions,'white'),1980)
}
const listeningCast=([cast.oru,cast.ama]).map(s=>({s,hear:listenMotion(s)}))
function response(f:number){
  const poses=listeningCast.map(({s,hear})=>{
    const {request,view}=hear(f)
    return studyView(s,request,{...view,pass:'ink',azimuth:38})
  })
  const cue=f<10?'Wait':f<25?'Notice':f<55?'Reach':f<80?'Listen':'Answer'
  const w=1376,h=1080
  let g=note(65,57,'01     /     ORU',teal)+note(742,57,'02     /     AMA',teal)+
    rule(64,82,w-64,82,black,1.43)+rule(w/2,116,w/2,958)
  g+=at(art(poses[0]!,'ink'),11,84,1)+at(art(poses[1]!,'ink'),705,84,1)
  g+=label(68,1024,cue,33,black,'Georgia')+
    label(w-66,1020,'F '+count(f)+' / 107',20,teal,'Courier New',true,'end',.84)
  const ratio=f/(listening.frames-1),end=w-280,x=288+ratio*(end-288)
  g+=rule(288,1013,end,1013,line,3)+rule(288,1013,x,1013,teal,4)
  for(const key of [0,15,39,61,99]){
    const u=288+(end-288)*key/(listening.frames-1)
    g+=rule(u,1006,u,1020,black,1.4)
  }
  g+=`<circle cx="${x}" cy="1013" r="8" fill="${rust}"/>`
  return {page:svg(w,h,g,'white'),poses}
}
function listeningTake(){
  mkdirSync(resolve(folder,'listening'))
  const zero=response(0).poses
  const rows=[]
  for(let f=0;f<listening.frames;f++){
    const {page,poses}=response(f)
    for(const [i,v] of poses.entries()){
      const joints=['rightHeel','leftHeel','rightBall','leftBall']
      const drift=Math.max(...joints.map(k=>distance2(zero[i]!.joint(k),v.joint(k))))
      const {tip,joint}=v.pose.limbs[v.side].arm
      const hand=handFrame(v.s,v.pose,v.side)
      const a=norm(sub(hand.point([0,1,0]),tip)),b=norm(sub(tip,joint))
      const angle=Math.acos(clamp(dot(a,b),-1,1))/rad
      const support=(v.r.support.margin??0)/v.s.scale
      if(v.r.error>1e-6||drift>1e-6||angle>47||support<0)throw Error('Review listening frame '+f)
      rows.push({actor:v.s.id,frame:f,drift,angle,support,tip:v.space.point(tip),elbow:v.space.point(joint)})
    }
    save('listening/'+count(f)+'.png',render(page))
  }
  const check={fps:listening.fps,frames:listening.frames,unit:'Drift in pixels at 660 x 880. Angle in degrees. Support in head lengths.',
    maxDrift:Math.max(...rows.map(q=>q.drift)),maxAngle:Math.max(...rows.map(q=>q.angle)),
    minSupport:Math.min(...rows.map(q=>q.support))}
  save('Listening report.json',JSON.stringify({...check,rows},null,2)+'\n')
  console.log(check)
  encode('listening','A Sound in the Workshop.mp4')
}
function motion(){
  const dirs=['paired','clean']
  for(const d of dirs)mkdirSync(resolve(folder,d))
  const rows:{frame:number;drift:number;heelPixels:number;benchPixels:number;gap:number;
    feetOnly:number|null;withProp:number|null;clearance:number;lift:boolean}[]=[]
  const zero=frame(0)
  const marks=(v:Study)=>['rightWrist','leftHeel','rightHeel','rightBall','leftBall'].map(k=>v.space.point(v.j[k]!))
  const start=marks(zero)
  for(let f=0;f<timing.frames;f++){
    const v=frame(f),r=v.r
    const b=r.support.bearing
    if(!b?.aligned||r.error>1e-5)throw Error('Lost contact on '+f)
    const drift=Math.max(...marks(v).map((m:V,i)=>dist(m,start[i]!)))
    const heelPixels=Math.max(...['leftHeel','rightHeel','leftBall','rightBall'].map(k=>distance2(zero.joint(k),v.joint(k))))
    const benchPixels=distance2(zero.hand!,v.hand!)
    const pip=v.view.pip
    const palm=v.space.point(perch(v))
    const up=pip&&typeof pip==='object'&&pip.at
    const gap=up?up[1]-palm[1]:0
    if(drift>1e-6||benchPixels>1e-6||heelPixels>1e-6||f>timing.lift&&gap<=0||
      f===timing.lift&&(!up||dist(palm,up)>1e-6))throw Error('Review exposure '+f)
    const drawing=art(v,'color')
    const page=svg(660,880,drawing,'white')
    const geometry='<svg xmlns="http://www.w3.org/2000/svg" width="660" height="880">'+drawing+'</svg>'
    const bBox=new Resvg(geometry,{font:{loadSystemFonts:false}}).getBBox()!
    const clearance=Math.min(bBox.x,bBox.y,660-bBox.x-bBox.width,880-bBox.y-bBox.height)
    if(clearance<4)throw Error('Art approaches the paper edge on '+f)
    rows.push({frame:f,drift,heelPixels,benchPixels,gap,feetOnly:b.without,withProp:r.support.margin,clearance,lift:!!up})
    save('paired/'+count(f)+'.png',render(pair(v,f)))
    save('clean/'+count(f)+'.png',render(page,1080))
    if(f%24===0)console.log('Exposure',f)
  }
  const check={actor:'Oru',fps:timing.fps,frames:timing.frames,release:timing.lift,
    unit:'World distances use figure scale. Screen distances use a 660 x 880 view.',
    drift:Math.max(...rows.map(r=>r.drift)),benchPixels:Math.max(...rows.map(r=>r.benchPixels)),
    heelPixels:Math.max(...rows.map(r=>r.heelPixels)),clearance:Math.min(...rows.map(r=>r.clearance)),
    minGap:Math.min(...rows.slice(timing.lift+1).map(r=>r.gap))}
  console.log(check)
  save('Contact report.json',JSON.stringify({...check,rows},null,2)+'\n')
  for(const [i,d] of dirs.entries()){
    const output=i===0?'The Weight of a Hand.mp4':'Clean take.mp4'
    encode(d,output)
  }
}
function encode(d:string,output:string){
    const cmd=spawnSync('ffmpeg',['-v','error','-nostdin','-n','-framerate',String(timing.fps),'-start_number','0',
     '-i',resolve(folder,d,'%03d.png'),'-an','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709',
     '-c:v','libx264','-preset','medium','-crf','14','-pix_fmt','yuv420p','-color_primaries','bt709',
     '-colorspace','bt709','-color_trc','bt709','-movflags','+faststart',resolve(folder,output)],{stdio:'inherit'})
    if(cmd.error||cmd.status!==0)throw cmd.error??Error('Could not encode '+output)
}
const preview=process.argv.includes('--preview')
if(!process.argv.includes('--motion-only')){
 print()
 proof()
 joints()
}
if(preview){
  save('Pair.png',render(pair(frame(44),44)))
  save('Listen.png',render(response(39).page))
}else{
  if(!process.argv.includes('--listen-only'))motion()
  listeningTake()
}
