/** Read each row left to right. Angles are camera azimuths, independent
 * of the changing performance in the film. No film pixels are reused. */
import {writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {lifeBust} from '../../../src/construction/life/bust.ts'
import {study} from './performance.mts'
import type {Aim} from '../../../src/construction/life/model.ts'
import type {Actor} from '../poses.mts'
import {color,rect,label,body,panel,raster,sheet,text} from '../neck/print.mts'
const dir=process.argv[2]
if(!dir)throw Error('Choose an output directory')
const out=dir
mkdirSync(join(out,'Evidence'),{recursive:true})
const {dark,slate,rust,teal,paper}=color
const names=['oru','ama'] as const
const passes:[Aim['pass'],string][]=[['structure','Construction'],['form','Form'],['silhouette','Silhouette'],['lines','Lines'],
  ['ink','Ink'],['shadows','Shadows'],['flat','Flat color'],['color','Detailed color']]
function make(proof:boolean){
  const w=2680,h=3192,margin=72,wide=622,tall=598,dx=638,dy=689
  const title=proof?'One head, eight finishes':'Oru &amp; Ama'
  let art=label('A SONG FOR SIX    /    ONE TURN',margin,70,23,rust)+
    label(proof?'MODEL CHECK     02':'CHARACTER TURNAROUND     01',w-margin,70,23,rust,'end')+
    text(title,margin-2,174,84)+
    body(proof?'Each actor holds one pose as the rendering pass changes.':'A full rotation in 45° steps. Read each row from left to right.',w-margin,157,32,slate,'end')+
    rect(margin,212,w-2*margin,3,dark)
  for(const [j,actor] of names.entries()){
    const ama=actor==='ama',ink=ama?teal:rust
    const y=235+1421*j
    art+=text(ama?'Ama':'Oru',margin,y+58,57)
    art+=label(proof?(ama?'CAMERA −32°':'CAMERA 32°'):'DETAILED COLOR',w-margin,y+51,23,ink,'end')
    for(let i=0;i<8;i++){
      const col=i%4,row=Math.floor(i/4),x=margin+dx*col,Y=y+85+dy*row
      const a=proof?(ama?-32:32):45*i
      const [pass,caption]=proof?passes[i]!:['color' as const,a+'°']
      const p=study(actor as Actor,a,pass,'detailed',{elevation:5,gaze:[0,.035],mouth:ama?.213:.129})
      const q=lifeBust(p)
      const factor=ama?2.902:2.681
      const art0=q.place(0,tall*(ama?.415:.455),factor/q.seat.height)
      const bg=proof&&pass!=='color'&&pass!=='flat'?'#f5f2ec':ama?'#e3eeed':'#f9e8d8'
      art+=rect(x,Y,wide,tall,bg)+panel(art0,'p'+actor+i,x,Y,wide,tall,[0,0],wide,0)
      art+=rect(x,Y+tall,wide,55,paper)+label(caption.toUpperCase(),x+6,Y+tall+42,24,ink)
    }
  }
  art+=rect(margin,h-98,w-2*margin,2,dark)
  art+=body(proof?'The construction lines follow the skull, jaw hinge, neck and base of the ear.':'Both portraits use the same expression and camera height in all eight views.',margin,h-42,27)
  art+=label('SVG AGENT    /    PHASE 1',w-margin,h-42,20,teal,'end')
  const content=sheet(art,w,h,title)
  const stem=join(out,proof?'Evidence/Passes':'Turnaround')
  if(/NaN|undefined|<image|<filter/.test(content))throw Error('Invalid sheet')
  const png=raster(content,w)
  writeFileSync(stem+'.svg',content)
  writeFileSync(stem+'.png',png)
  console.log('Saved',stem)
}
make(false)
make(true)
