import {resolve} from 'node:path'
import {figureView,type Study,type View} from './figure-view.mts'
import {banner,footer,writePlate,bar,small,type,blue,red,quiet,bronze,rule,line} from '../direction/atlas.mts'
import {type V,sample,dist} from '../../../src/construction/space'
import {ribCage,torsoModel} from '../../../src/construction'
const dir=resolve(process.argv[2]||'out/figure'),out=resolve(process.argv[3]||dir)
const pale='#80a5a6'
const title=banner('09','Two adult figures','Keep the height, stance, head and camera the same.',
 'Compare the shoulder tips, the rib cage and the pelvic crests.').replace('A SONG FOR SIX    /    ORU','SVG AGENT    /    FIGURE DRAWING')
let b=title
function frame(s:Study,v:View){
 const {pose,j}=s
 const cage=ribCage(pose)
 const pelvis=pose.pelvic!
 let g=''
 g+=v.curve(u=>cage.at(0,u),pale,1.54)
 for(const t of [-.25,.25])g+=v.curve(k=>cage.at(k,t),blue,1.97)
 for(const t of [.432,.818])g+=v.curve(u=>cage.at(t,u),pale,1.28,'5 5')
 g+=v.curve(u=>cage.at(1,u),blue,1.61)
 g+=v.path(pelvis.rim,blue,1.71)+v.curve(t=>pelvis.inlet(t),pale,1.5,'4 4')
 for(const k of [pelvis.left,pelvis.right]){
   g+=v.path([k.asis,k.socket,pelvis.front],pale,1.61)
   g+=v.mark(k.socket,blue,4.38)
 }
 const arms=[j.rightAcromion!,j.leftAcromion!],hips=[pelvis.right.crest,pelvis.left.crest]
 const ratio=dist(arms[0]!,arms[1]!)/dist(hips[0]!,hips[1]!)
 for(const controls of [arms,hips]){
    g+=v.path(controls,red,2.68)
    for(const q of controls)g+=v.mark(q,red,5.5)
 }
 return g+type(v.x+v.w/2,697,'Shoulders  /  crests     '+ratio.toFixed(2),21,red,600,undefined,'middle')
}
function side(s:Study,v:View){
 const cage=ribCage(s.pose),skin=torsoModel(s.pose)
 let g=''
 g+=v.path(cage.keel,blue,2.1)+v.path(cage.breastbone,blue,2.1)
 for(const t of [0,.48,1])g+=v.curve(u=>cage.at(t,u),t===.48?pale:blue,1.9)
 const tail=s.pose.pelvic!
 g+=v.path([tail.front,tail.promontory,tail.tip],blue,1.86)
 g+=v.curve(t=>tail.right.wing(t),blue,1.79)+v.path(tail.right.lip,red,1.91)
 g+=v.path([tail.right.crest,tail.right.socket,tail.front],pale,1.59)
 g+=v.mark(tail.right.socket,red,5)
 const front=(layer:'skin'|'muscle'|'base')=>sample(60,u=>{
    const t=.586+u*.403
    let best:V=skin.at(t,0,1,layer)
    for(let i=1;i<41;i++){
        const q=skin.at(t,-.2*i/40,1,layer)
        if(q[2]>best[2])best=q
    }
    return v.at(best)
 })
 const a=front('base'),c=front('muscle'),d=front('skin')
 g+='<g opacity=".48">'+line([...a,...d.slice().reverse()],red,1,'#efbda4','',true)+'</g>'
 return g+line(a,bronze,1.6,'none','4 4')+line(c,bronze,1.92)+line(d,red,2.84)
}
for(const [i,key] of (['male','female'] as const).entries()){
   const turn=figureView(dir,key+'-angle'),t=figureView(dir,key+'-front'),p=figureView(dir,key+'-side')
   const x=64+418*i,u=925+i*414
   b+=small(x,219,(i?'02   /   FEMALE':'01   /   MALE')+'     ·     32°',bronze)
   const full=turn.window(x,243,410,902,[.199,0,0],103.3)
   b+=full.svg
   const top=t.window(u,247,398,415,[0,1.311,0],121,.9)
   const lower=p.window(u,777,398,398,[0,1.143,.045],118,.92)
   b+=top.svg+frame(t,top)+lower.svg+side(p,lower)
}
b+=small(925,219,'03   /   FRONT      ·      SPANS BETWEEN BONE LANDMARKS')
b+=small(925,749,'04   /   SIDE      ·      THE CHEST OVER THE RIB CAGE')
b+=rule([902,200],[902,1205])+bar(925,718,1736)
b+=type(64,1198,'Each figure uses the same 7.72-head scale.',22,quiet)
b+=type(925,1208,'The red edge shows the surface of the chest.',22,quiet)
b+=footer('These are two designs. Shoulder span, rib depth, pelvis, muscle and soft tissue can all change independently.')
writePlate(out,'09 Two adult figures','Two editable adult figures in the same pose',b)
