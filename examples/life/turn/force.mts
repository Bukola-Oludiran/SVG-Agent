/** Compare named Force guides with their corresponding color drawings. */
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {studyView} from '../../../src/construction/force/view.ts'
import {drawForce} from '../../../src/construction/force/drawing.ts'
import oru from '../../construction/workshop/oru-ready.json'
import ama from '../../construction/workshop/ama.json'
import {figureItem} from '../../../src/construction/pose.ts'
import {color,rect,label,body,panel,raster,sheet,text} from '../neck/print.mts'
const out=process.argv[2]
if(!out)throw Error('Choose a fresh folder')
mkdirSync(out,{recursive:true})
const {dark,slate,rust,teal}=color
const w=2516,h=2992,margin=66,wide=579,tall=617,dx=602
let art=label('A SONG FOR SIX    /    ONE TURN',margin,70,23,rust)+label('MODEL CHECK     04',w-margin,70,23,rust,'end')+
  text('Where the head rests',margin-3,161,79)+body('Follow the ear, the jaw hinge and the base of the skull.',w-margin,148,31,slate,'end')+
  rect(margin,197,w-2*margin,2.5,dark)
const cues=[['wait','right','Pause'],['lean','left','Lean'],['sit','right','Sit'],['listen','left','Listen']] as const
for(const [i,[, ,name]] of cues.entries())art+=text(name,margin+dx*i,270,46)
for(const [j,plan] of [oru,ama].entries()){
 const actor=figureItem.parse(plan.items[0])
 const y0=336+j*1308
 art+=label(j?'AMA':'ORU',margin,y0-16,23,j?teal:rust)
 art+=label('COLOR   /   CONSTRUCTION',w-margin,y0-16,21,teal,'end')
 for(const [i,[beat,side]] of cues.entries()){
   const v=studyView(actor,{beat,side}),[a,b]=v.joint('skull')
   const cx=v.mirror<0?660-a:a
   const x=margin+dx*i
   for(const [r,pass] of (['color','volume'] as const).entries()){
    const svg=drawForce(actor,{beat,side},{quality:'detailed',pass})
    const part=svg.slice(svg.indexOf('<g '),svg.lastIndexOf('</svg>'))
    const y=y0+r*(tall+8)
    art+=rect(x,y,wide,tall,r?'#f6f3ed':j?'#dcedeb':'#fae7d5')
      +panel(part,'view'+j+i+r,x,y,wide,tall,[cx,b-104],218,0)
   }
 }
}
art+=rect(margin,h-86,w-2*margin,2,dark)
art+=body('The red point marks the skull attachment. The open blue circle marks the jaw hinge.',margin,h-30,28)
art+=label('SVG AGENT   /   FORCE',w-margin,h-30,22,teal,'end')
const svg=sheet(art,w,h,'The neck in four poses')
const dest=join(out,'Junctions')
writeFileSync(dest+'.svg',svg)
writeFileSync(dest+'.png',raster(svg,w))
console.log('Saved',dest)
