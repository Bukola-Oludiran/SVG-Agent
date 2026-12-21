import {resolve} from 'node:path'
import {figureView} from './figure-view.mts'
import {banner,footer,writePlate,bar,small,type,blue,red,quiet,bronze,rule,line,dotAt,frame,ink,paper,type Frame} from '../direction/atlas.mts'
import {type V,sample,mix,close,rad} from '../../../src/construction/space'
import {type PelvicBasin} from '../../../src/construction'
const dir=resolve(process.argv[2]||'out/figure'),out=resolve(process.argv[3]||dir)
const cool='#d4ece9',bone='#f1e1cb',edge='#507984'
let b=banner('10','Construct the pelvis','Wrap the inlet inside the flared wings. Mark both hip sockets.',
 'Turn the entire basin before attaching the thighs.').replace('A SONG FOR SIX    /    ORU','SVG AGENT    /    FIGURE DRAWING')
function basin(p:PelvicBasin,v:Frame,top=false){
  const {at}=v
  const draw=(vertices:V[],fill:string,c=blue,w=1.88)=>line(vertices.map(at),c,w,fill,'',true)
  let g=''
  if(!top)g+=draw(p.plate,bone,bronze,1.8)
  for(const h of [p.left,p.right]){
     const brim=sample(48,h.wing)
     const a=h.brace
     const inside=sample(18,t=>p.inlet((h===p.left?1:-1)*(.17+.277*t)))
     g+=draw([...brim,...inside.reverse(),h.socket],cool)
     for(const t of [.211,.487,.765]){
        g+=v.curve(u=>mix(h.wing(t),h.socket,u),edge,1.17,'4 4')
     }
     if(!top){
       const lower=[...a.slice(0,2),...sample(25,h.seat),...h.channel.slice().reverse()]
       g+=draw(lower,'#eee5d6',edge,1.8)
       g+=draw(h.opening,paper,edge,1.54)
       g+=line([h.asis,h.socket].map(at),blue,1.98)
       g+=line(h.channel.map(at),edge,1.7)
     }
  }
  if(top){
     g+=draw(p.plate,bone,bronze,1.8)
     const ring=sample(66,p.inlet)
     for(const [h,sign] of [[p.left,1],[p.right,-1]] as const){
         g+=draw([h.asis,...sample(22,h.wing),...sample(28,t=>p.inlet(sign*(.448-.356*t)))],cool,edge)
     }
     g+=draw(ring,paper,blue,3.45)
     g+=line([at(p.inlet(.25)),at(p.inlet(.75))],red,2)
     g+=line([at(p.inlet(0)),at(p.inlet(.5))],edge,1.43,'none','6 6')
     for(const t of [0,.25,.5,.75])g+=dotAt(at(p.inlet(t)),t===0||t===.5?blue:red,4.8)
  }else{
     g+=v.curve(p.inlet,edge,1.84,'5 5')
     g+=line(p.arch.map(at),red,3.96)
  }
  for(const h of [p.left,p.right]){
    g+=v.curve(h.wing,ink,2.41)
    g+=dotAt(at(h.asis),bronze,4.32)
    if(!top){
       g+=dotAt(at(h.crest),blue,4.46)
       g+=dotAt(at(h.socket),blue,7)
    }
  }
  return g
}
b+=small(64,226,'01   /   FRONT')+small(651,226,'02   /   ALONG THE INLET')+small(1200,226,'03   /   HIP TO KNEE')
for(const [i,name] of (['male','female'] as const).entries()){
  const s=figureView(dir,name+'-angle'),p=s.pose.pelvic!,m=s.pose.measures
  const y=469+465*i
  b+=small(64,y-176,i?'FEMALE':'MALE',bronze)
  const f=frame(333,y+4,390,0,-3,[0,0,0]),a=f.at(p.apex)
  b+=basin(p,f)
  const arc=sample(40,t=>{
     const angle=m.pubicArch*rad*(t-.5)
     return [a[0]+48*Math.sin(angle),a[1]+48*Math.cos(angle)] as [number,number]
  })
  b+=line(arc,red,1.97)+dotAt(a,red,4.7)
  b+=type(333,y+212,'Arch   '+m.pubicArch+'°',23,red,600,undefined,'middle')
  const top=frame(889,y,390,0,Math.atan2(.5085,.411*m.pelvicHeight)*180/Math.PI-3,[0,.093,0])
  b+=basin(p,top,true)
  const v=s.window(1242,y-181,448,369,[.048,-.231,0],258,.934)
  b+=v.svg
  const joint=(side:'left'|'right')=>{
      const h=p[side],shaft=s.j[side+'Trochanter']!,knee=s.j[side+'Knee']!
      const end=mix(shaft,knee,.454)
      const color=side==='left'?edge:red
      const path=[h.socket,shaft,end]
      const trace=side==='left'?'7 5':''
      return v.path(h.lip,color,1.91)+v.path(path,color,2.65,trace)+v.mark(h.socket,color,6.37)+v.mark(shaft,color,5.02)
  }
  b+=v.path(close([p.left.crest,p.left.asis,p.front,p.right.asis,p.right.crest]),blue,1.7,'5 5')
  b+=v.path(p.rim,blue,2.1)+v.curve(p.inlet,blue,1.76)+v.path([p.right.socket,p.front,p.left.socket],edge,1.74)+v.path([p.left.asis,p.left.socket],edge,1.74)+v.path([p.right.asis,p.right.socket],edge,1.74)+v.path(p.arch,red,2.52)
  b+=joint('left')+joint('right')
}
b+=rule([601,206],[601,1171])+rule([1176,206],[1176,1171])+bar(64,718,1736)
b+=type(64,1196,'Blue dots locate the hip joints.',22,quiet)+type(651,1196,'The sacrum forms the rear edge.',22,quiet)+type(1200,1196,'The shaft steps out of the socket.',22,quiet)
b+=footer('The angles belong to these two drawn examples. Change the arch, inlet, depth and width separately to suit the character.')
writePlate(out,'10 Construct the pelvis','Basin, inlet, pubic arch and moving thigh',b)
