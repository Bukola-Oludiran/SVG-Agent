/** Rebuild the two profile studies from the same meshes used for ink.
 * First run render.mts. Then plates.mts <render folder> <sheet folder>. */
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {Resvg} from '@resvg/resvg-js'
import {constructionSchema,camera,headSurface,earModel,oralModel} from '../../../src/construction'
import {type P,type V,lerp,sample,tau} from '../../../src/construction/space'
const input=resolve(process.argv[2]||'out/face-study')
const out=resolve(process.argv[3]||input)
mkdirSync(out,{recursive:true})
const paper='#fffdf8',ink='#211e2b',quiet='#4a5160',bronze='#ac411f',blue='#176e7d',red='#c04c34',gold='#b15d1f',faint='#d6d1c5'
const font='Arial',book='Georgia',mono='Menlo'
const fmt=(x:number)=>String(Number(x.toFixed(3)))
const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;')
const type=(x:number,y:number,str:string,size=23,fill=ink,weight=400,family=font,anchor='start',spacing=0)=>`<text x="${x}" y="${y}" fill="${fill}" font-family="${family}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" letter-spacing="${spacing}">${escape(str)}</text>`
const small=(x:number,y:number,s:string,c=blue,anchor='start')=>type(x,y,s,19,c,600,mono,anchor,1.4)
const line=(pts:P[],stroke=quiet,size=1.5,fill='none',alpha=1,dash='',shut=false)=>`<path d="M${pts.map(q=>q.map(fmt).join(' ')).join('L')}${shut?'Z':''}" fill="${fill}" stroke="${stroke}" stroke-width="${size}" opacity="${alpha}"${dash?' stroke-dasharray="'+dash+'"':''}/>`
const bar=(a:number,y:number,b:number,c=faint,w=1.5)=>line([[a,y],[b,y]],c,w)
const dot=([x,y]:P,c=red,r=5,bg=paper)=>`<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${r}" fill="${c}" stroke="${bg}" stroke-width="1.7"/>`
const box=(x:number,y:number,w:number,h:number,c=paper)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`
let turn=0
function view(id:string,x:number,y:number,w:number,h:number,center:V,density:number,bg=paper,filter?:RegExp){
 const plan=constructionSchema.parse(JSON.parse(readFileSync(join(input,id+'.json'),'utf8')))
 const cam=camera(plan.camera),size=plan.size,k=cam.view.span*density/size
 const page=(q:V):P=>{const [a,b]=cam.plot(q);return [(1+a)*size/2,(1-b)*size/2]}
 const [u,v]=page(center)
 const left=u-w/(2*k),top=v-h/(2*k)
 const pt=(q:V):P=>{const [a,b]=page(q);return [x+(a-left)*k,y+(b-top)*k]}
 const src=readFileSync(join(input,id+'.svg'),'utf8')
 const body=src.slice(src.indexOf('<g '),src.lastIndexOf('</svg>'))
    .replace(/<path [^>]+\/>/g,p=>!filter||filter.test(p.slice(0,p.indexOf(' d="')))?p:'')
    .replace(/ id="/g,' id="v'+turn+++'-').replaceAll('#ffffff',bg).replaceAll('#fffdf7',bg)
 const svg=box(x,y,w,h,bg)+`<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${[left,top,w/k,h/k].map(fmt).join(' ')}" overflow="hidden">${body}</svg>`
 const face=plan.items[0]!
 if(face.type!=='head'||!face.planes)throw Error('Expected a head study with volume controls.')
 const f=headSurface(face).planes!
 return {svg,pt,face,f,m:oralModel(f,face),ear:earModel(f,face.planes,-1)}
}
function save(id:string,title:string,body:string,width=1800,height=1312){
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${escape(title)}" stroke-linecap="round" stroke-linejoin="round"><title>${escape(title)}</title>${box(0,0,width,height)}${body}</svg>`
 if(/NaN|Infinity|<image|<filter|<script/.test(svg))throw Error('Only vector geometry on these sheets.')
 const ids=Array.from(svg.matchAll(/ id="([^"]+)"/g),m=>m[1])
 if(new Set(ids).size!==ids.length)throw Error('Duplicate identifier.')
 writeFileSync(join(out,id+'.svg'),svg)
 const png=new Resvg(svg,{fitTo:{mode:'width',value:Math.round(width*1.6)}}).render().asPng()
 writeFileSync(join(out,id+'.png'),png)
 console.log(id,svg.length,png.length)
}
const header=(n:string,title:string,tip1:string,tip2:string)=>small(64,51,'A SONG FOR SIX    /    ORU     ·     FORM STUDIES',bronze)
   +type(64,134,title,66,ink,400,book,'start',-1.35)
   +type(878,93,tip1,24,quiet)+type(878,129,tip2,24,quiet)
   +small(1736,51,'PLATE  '+n,bronze,'end')+bar(64,172,1736,ink,2.2)
const footer=(a:string)=>bar(64,1235,1736,ink,1.7)+type(64,1281,a,21,quiet)+small(1736,1280,'SVG AGENT    /    3D → INK',blue,'end')
const projection=(cx:number,cy:number,ox:number,oy:number,s:number,mode:'front'|'side'|'plan')=>([x,y,z]:V):P=>[
  cx+((mode==='side'?z:x)-ox)*s,cy+((mode==='plan'?z:-y)-oy)*s]
const curve=(project:(q:V)=>P,fn:(t:number)=>V,n=80)=>sample(n,t=>project(fn(t)))
const tileWidth=402
const call=(q:P,x:number,y:number,label:string,c:string,anchor='start')=>{
 const sign=anchor==='start'?1:-1
 return line([q,[x-sign*30,y-7],[x-sign*8,y-7]],c,1.68)+dot(q,c,4.3)+type(x,y,label,21,c,600,font,anchor)
}

function mouthSheet(){
 let b=header('01','The mouth in profile','The lips wrap around a rounded mass below the nose.','The upper and lower lips have different depths.')
 const hero=view('36',64,252,563,536,[.003,-.155,.282],937)
 const {f,m}=hero
 b+=small(64,218,'01   /   THE SMILE AT 36°')+hero.svg
 b+=small(711,218,'02   /   FRONT')+small(1320,218,'03   /   SIDE')
 const sc=1790
 const front=projection(993,493,0,.315,sc,'front')
 const side=projection(1488,493,.35,.315,sc,'side')
 const radius=Math.max(.134,m.width*1.22)
 const low=f.fold-.007,hi=-.218
 const oval=curve(front,t=>{
    const a=t*tau
    return [radius*Math.sin(a),lerp(low,hi,.5+.5*Math.cos(a)),0]
 })
 b+=line(oval,blue,2.3,'#e1efec',1,'',true)
 const ovalY=(u:number,v:number)=>lerp(low,hi,.5+.5*v*Math.sqrt(Math.max(0,1-u*u)))
 for(const d of [-.72,-.37,0,.37,.72]){
    b+=line(curve(front,t=>[d*radius,ovalY(d,2*t-1),0]),blue,d?1.2:2.1,'none',.45)
    b+=line(curve(front,t=>[radius*(2*t-1),ovalY(2*t-1,d),0]),blue,1.35,'none',.6)
 }
 const depth=curve(side,t=>{const y=lerp(-.45,-.19,t);return [0,y,f.outline(y)]},152)
 const seat=curve(side,t=>{const y=lerp(-.433,-.22,t);return [0,y,f.bed(0,y)]},118)
 const back=curve(side,t=>[0,lerp(-.22,-.433,t),.302-.053*Math.sin(t*Math.PI)])
 b+=line([...seat,...back],blue,2,'#e1efec',1,'',true)
 for(const [y,col] of [[-.22,quiet],[f.upper,red],[f.lower,gold],[f.fold,blue]] as const){
    const a=front([0,y,0]),p=side([0,y,f.outline(y)])
    b+=line([[750,a[1]],p],col,1.55,'none',.52,'7 8')
 }
 const ribbon=(hi:boolean,project:typeof front)=>{
   const outside=hi?.81:.73
   const color=hi?red:gold
   const fill=hi?'#f2a28b':'#f6c681'
   if(project===front){
     const lip=[...curve(front,t=>m.lip(t,hi,0)),...curve(front,t=>m.lip(1-t,hi,outside))]
     b+=line(lip,color,2.3,fill,1,'',true)
     for(const t of [.13,.26,.36,.5,.64,.74,.87])
        b+=line(curve(front,v=>m.lip(t,hi,v*outside)),color,1.65,'none',.78)
     b+=line(curve(front,t=>m.lip(t,hi,m.crest(hi))),color,2.4)
     return
   }
   const roll=curve(side,v=>m.lip(.5,hi,v))
   const tissue=curve(side,t=>{
      const y=m.lip(.5,hi,1-t)[1]
      return [0,y,f.bed(0,y)]
   })
   b+=line([...roll,...tissue],color,2.1,fill,1,'',true)
 }
 for(const top of [true,false]){ribbon(top,front);ribbon(top,side)}
 const opening=[...curve(front,t=>m.inside(t,1)),...curve(front,t=>m.inside(1-t,-1))]
 b+=line(opening,ink,3,ink,1,'',true)
 for(const arch of [m.dental,m.lowerDental]){
   const row=[...curve(front,t=>arch(t,0)),...curve(front,t=>arch(1-t,1))]
   b+=line(row,ink,1.98,paper,1,'',true)
 }
 b+=line(depth,ink,3.6)
 const pupil=[m.lip(.5,true,m.crest(true)),m.lip(.5,false,m.crest(false))]
 for(const [i,c] of [red,gold].entries()){
   const p=pupil[i]!
   b+=dot(front(p),c,6.4)+dot(side(p),c,6.4)
 }
 b+=call(front(m.inside(0,0)),756,595,'Corner',ink,'end')
 b+=call(front([0,-.22,0]),1090,286,'Nose base',quiet)
 b+=call(side([0,f.fold,f.outline(f.fold)]),1609,701,'Chin fold',blue)
 b+=call(side(pupil[0]!),1627,395,'Upper lip',red)
 b+=call(side(pupil[1]!),1627,590,'Lower lip',gold)
 b+=type(991,757,'Both lips meet at each corner.',22,quiet,400,font,'middle')
 b+=type(1498,757,'The upper lip sits farther forward.',22,quiet,400,font,'middle')
 b+=bar(64,816,1736)+small(64,862,'04   /   FROM ABOVE')+small(493,862,'05   /   THE SAME MOUTH AS THE HEAD TURNS')
 const plan=projection(265,1039,0,.352,1550,'plan')
 const support=curve(plan,t=>{const x=lerp(-.125,.125,t);return [x,f.seam,f.bed(x,f.seam)]})
 b+=line([...support,[452,917],[78,917]],'none',0,'#e1efec',1,'',true)+line(support,blue,2.7)
 for(const hi of [true,false])b+=line(curve(plan,t=>m.lip(t,hi,m.crest(hi))),hi?red:gold,4.8)
 b+=line(curve(plan,t=>m.inside(t,0)),ink,2.24,'none',.8,'5 5')
 b+=line([[265,901],[265,1152]],quiet,1.3,'none',.7,'5 6')
 for(const d of [0,1])b+=dot(plan(m.inside(d,0)),ink,5)
 b+=type(265,1196,'Dental arch',23,ink,600,font,'middle')
 const angles=[
   ['level-L0','Front  ·  0°'],['level-R36','Turn  ·  36°'],['level-R53','Turn  ·  53°'],
 ]
 for(const [i,[id,label]] of angles.entries()){
    const x=493+422*i
    const q=view(id!,x,891,tileWidth,256,[0,-.304,.355],1180)
    b+=q.svg+type(x+tileWidth/2,1196,label!,23,ink,600,font,'middle')
 }
 b+=footer('Read across the dashed lines. Each pair of colored dots marks one lip crest in two views.')
 save('01 Mouth','Oru · Mouth construction in front, side and top views',b)
}
mouthSheet()

function earSheet(){
 let b=header('02','The ear on the skull','Set a tilted cup behind the jaw. The rim curls over a shallow bowl.','Use the side view for depth and the front view for flare.')
 const hero=view('base-R90',64,257,568,520,[0,.002,-.045],508)
 const {ear:e,pt}=hero
 b+=small(64,218,'01   /   POSITION')+hero.svg
 const center:V=[e.origin[0],.067,-.086]
 const circle=curve(pt,t=>[center[0],center[1]+.281*Math.cos(t*tau),center[2]+.301*Math.sin(t*tau)])
 b+=line(circle,blue,1.6,'none',.76)+line([pt([0,.345,center[2]]),pt([0,-.22,center[2]])],blue,1.6)
 for(const [y,s] of [[.07,'Brow'],[-.22,'Nose base']] as const){
    const h=pt([0,y,0])[1]
    b+=line([[102,h],[610,h]],blue,1.59,'none',.9,'7 6')+type(y<0?380:139,h-12,s,19,blue,600)
 }
 b+=line([pt(e.top),pt(e.bottom)],red,2.5)+dot(pt(e.top),red)+dot(pt(e.bottom),red)
 b+=small(718,218,'02   /   SIDE')+small(1321,218,'03   /   FRONT')
 const sc=1700
 const profile=projection(967,481,e.origin[2],-e.origin[1],sc,'side')
 const front=projection(1436,481,e.origin[0],-e.origin[1],sc,'front')
 const v0=.546
 const shape=(project:typeof profile,frontView:boolean)=>{
    const rows=sample(122,t=>.5+.5*Math.cos(t*Math.PI))
    const guide=(v:number,pos:boolean):V=>{
       const {inside,outside,y}=e.section(v)
       return frontView?[pos?-outside:-inside,y,e.origin[2]]:e.at(v,pos?1:-1)
    }
    const outer=[...rows.map(v=>project(guide(v,false))),...rows.map(v=>project(guide(1-v,true)))]
    b+=line(outer,blue,3.2,'#e1efec',1,'',true)
    // Cross sections lie between the two rails. The back and inside
    // returns are visible through the construction, unlike in the ink.
    for(const v of [.10,.22,.38,.546,.695,.80,.9,.96]){
       b+=line(curve(project,t=>e.around(v,t)),blue,1.44,'none',.60)
    }
    for(const d of [-.82,-.49,.01,.53,.85]){
       b+=line(rows.map(v=>project(e.at(v,d))),blue,1.39,'none',.68)
    }
    const coil=sample(90,t=>{
      const r=lerp(.823,4.085,t)
      const u=Math.cos(r),v=.506+.396*Math.sin(r)
      return project(e.at(v,.79*u))
    })
    b+=line(coil,red,5.5)
    const bowl=curve(project,t=>e.at(.481+.136*Math.sin(t*tau),.101+.341*Math.cos(t*tau)))
    b+=line(bowl,blue,2.4,'#71b4b4',.69,'',true)
    b+=line([project(e.top),project(e.bottom)],red,2,'none',.9,'5 7')
 }
 shape(profile,false)
 shape(front,true)
 for(const [pos,color] of [[e.top,red],[e.at(v0,.059),blue],[e.lobe,gold],[e.bottom,red]] as const){
    const p=profile(pos),q=front(pos)
    b+=line([p,q],color,1.6,'none',.65,'7 8')
    b+=dot(p,color,6.1)+dot(q,color,6.1)
 }
 b+=call(profile(e.at(.826,-.486)),787,322,'Rim',red,'end')
 b+=call(profile(e.at(.478,.022)),777,523,'Bowl',blue,'end')
 b+=call(profile(e.lobe),802,671,'Lobe',gold,'end')
 const mid=e.section(.72)
 b+=call(front([-mid.outside,mid.y,e.origin[2]]),1276,353,'Flare',blue,'end')
 b+=type(971,757,'A broad top narrows into the lobe.',22,quiet,400,font,'middle')
 b+=type(1450,757,'The rim turns out from the skull.',22,quiet,400,font,'middle')
 b+=bar(64,816,1736)+small(64,862,'04   /   SECTION')+small(493,862,'05   /   THE OUTER EAR AS THE HEAD TURNS')
 const cut=projection(258,1022,e.origin[0]-.01,e.origin[2],1720,'plan')
 const shapeCut=curve(cut,t=>e.around(v0,t),176)
 b+=line(shapeCut,blue,2.8,'#e1efec',1,'',true)
 const ridge=curve(cut,t=>e.at(v0,-.964+.53*t))
 b+=line(ridge,red,5.1)
 const bowl=cut(e.at(v0,.059))
 b+=dot(bowl,blue,6)
 b+=call(bowl,118,1058,'Bowl',blue,'end')
 b+=call(cut(e.at(v0,-.82)),106,932,'Rim',red,'end')
 b+=type(271,1196,'Cut across the bowl',23,ink,600,font,'middle')
 const turn=[['base-R90','Side  ·  90°'],['base-R36','Turn  ·  36°'],['base-R135','Behind  ·  135°']]
 for(const [i,[id,label]] of turn.entries()){
    const x=493+422*i
    const q=view(id!,x,888,tileWidth,268,[e.origin[0]-.02,e.origin[1]-.016,e.origin[2]],944,paper,id==='base-R135'?/-right-(?:ear|concha|helix|antihelix|tragus)/:undefined)
    b+=q.svg+type(x+tileWidth/2,1196,label!,23,ink,600,font,'middle')
 }
 b+=footer('The top and the lobe share their heights across views. The blue section shows how far the bowl recedes.')
 save('02 Ear','Oru · Ear placement, side and front elevations and horizontal section',b)
}
earSheet()

function comparison(){
 let b=small(64,53,'A SONG FOR SIX    /    ORU     ·     REVISION',bronze)
    +type(64,132,'The smile at 36°',66,ink,400,book,'start',-1.37)
    +type(846,92,'Follow the line of the teeth from the near corner.',24,quiet)
    +type(846,128,'The far half shortens as it turns around the face.',24,quiet)
    +bar(64,170,1736,ink,2)
 const cards=[
    ['before','01    EARLIER DRAWING','The dark wedge pulls the grin down.'],
    ['locked','02    SAME SETTINGS','The lips share two corners on a curved arch.'],
    ['36','03    FINAL EXPRESSION','A shorter smile with a little more lift.'],
 ] as const
 for(const [i,[name,title,line1]] of cards.entries()){
    const x=64+i*570,w=532
    b+=small(x,216,title,i===2?bronze:blue)
    b+=view(name,x,238,w,535,[-.037,-.049,-.011],474).svg
    b+=bar(x,790,x+w)
    b+=view(name,x,803,w,226,[-.006,-.306,.338],1710).svg
    b+=type(x+w*.5,1076,line1,22,quiet,400,font,'middle')
 }
 b+=bar(64,1111,1736,ink,1.8)
 b+=type(64,1154,'Same angle, scale and gaze throughout. Only the last column changes the mouth controls.',21,quiet)
 b+=small(1736,1154,'SVG AGENT    /    LINE ART',blue,'end')
 save('03 Oru at 36 degrees','Oru at 36 degrees. Three drawings with the same camera and a close view of the smile.',b,1800,1187)
}
comparison()
