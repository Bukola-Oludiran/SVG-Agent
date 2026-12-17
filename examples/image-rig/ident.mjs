// The acting choices belong to this example. The binder accepts any registered study.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { eyeParts } from '../../scripts/image-rig/surfaces.mjs'

const ink='#250c12'
const path=(d,fill='none',stroke=ink,w=9)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+
  '" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"/>'

function eyes(parts,tag,dx,dy,lift,close=0) {
  return parts.map(p=>{
    const id=tag+'-'+p.id
    const open=p.open.map((v,i)=>i%2?v-lift:v)
    const pose=eyeParts({...p,id,open},close,[dx,dy])
    return pose.map(({id,body})=>'<g id="'+tag+'-'+id+'">'+body+'</g>').join('')
  }).join('')
}

// The lower contour stays under the shell. Only the two cubic tongues and
// their highlights stretch. Quantities are in the original avatar's pixels.
function fire(paths,f) {
  const wave=(f-13)*Math.PI/7
  const thrust=[-0.14,-0.2,0.14,0.68,1,0.94,0.81,0.58,0.34,0.12,-0.03,-0.1][f-13]??0
  const sway=24*Math.sin(wave)+38*thrust
  const height=104*thrust+14*Math.sin(wave*1.4)
  const curl=(d,k)=>{
    let i=0
    return d.replace(/(-?\d+) (-?\d+)/g,(_,x,y)=>{
      x=Number(x);y=Number(y)
      const u=Math.max(0,(454-y)/250)
      const blade=Math.max(0,Math.min(1,(x-549)/110))
      const side=1-blade
      const bend=u*(blade*sway+side*(-47*thrust+16*Math.cos(wave)))
      const up=u*(height*(0.55+0.45*blade)+side*18*Math.sin(wave-1))
      const ripple=7*u*Math.sin(wave*1.7+i++*.23+k)
      return Math.round(x+bend+ripple)+' '+Math.round(y-up+ripple*.6)
    })
  }
  return paths.map((p,i)=>path(curl(p.d,i),p.fill,p.stroke??'none',p.width??1)).join('')
}

function grin(t) {
  const right=606+38*t, y=859-6*t
  const top='M'+(451-4*t)+' 887 C505 '+(865+36*t)+' 566 '+(890-4*t)+' '+right+' '+y
  const bottom=' Q'+(597+17*t)+' '+(871+67*t)+' '+(451-4*t)+' 887 Z'
  const hook='M'+(right-13)+' '+(y-7)+' Q'+(right+8)+' '+(y-7)+' '+(right+5)+' '+(y+16)
  if(t<.19)return path(top)+path(hook,'none',ink,7)
  const flash=t>.44?path('M483 '+(878+8*t)+' Q567 '+(898+2*t)+' '+(right-7)+' '+(y+6)+
    ' Q'+(571+24*t)+' '+(897+16*t)+' 483 '+(878+8*t)+'Z','#fff2ce','none'): ''
  return path(top+bottom,ink,ink,7)+flash+path(hook,'none',ink,7)
}

export function ident(repair,geometry) {
  const layers=[]
  function bank(id,parts,drawings,keys) {
    const names=Object.keys(drawings)
    const ranges=keys.map(([start,drawing],i)=>({start,end:keys[i+1]?.[0]??48,drawing}))
    layers.push({id,drawings:names,ranges})
    return {id,parts,drawings:names.map(id=>({id,svg:drawings[id]}))}
  }
  const pair=repair.patches.filter(p=>p.op==='eye')
  if(pair.length!==2)throw Error('Expected both eye recipes')
  const poses={
    'side':undefined,
    'dip':[3,2,-6], 'find':[32,-10,16], 'rise':[91,-34,54],
    'high':[125,-58,89], 'watch':[115,-53,82],
    'flinch':[115,-53,82,.22], 'down':[115,-53,82,.65], 'closed':[115,-53,82,1],
    'crack':[115,-53,82,.77], 'half':[115,-53,82,.4], 'almost':[115,-53,82,.1],
    'across':[94,-34,58], 'center':[74,-18,35], 'knowing':[64,-6,4], 'sly':[64,0,-6]
  }
  const drawings=Object.fromEntries(Object.entries(poses).map(([tag,args])=>[tag,args&&eyes(pair,tag,...args)]))
  const face=bank('eyes',pair.flatMap(p=>[p.white,p.pupil,p.lid]),drawings,[
    [0,'side'],[8,'dip'],[9,'find'],[10,'rise'],[11,'high'],[12,'watch'],
    [19,'flinch'],[20,'down'],[21,'closed'],[23,'crack'],[24,'half'],[25,'almost'],[26,'watch'],
    [31,'across'],[32,'center'],[33,'knowing'],[34,'sly']])
  const mouth=bank('smile-bank',['mouth'],{neutral:undefined,tuck:grin(.06),crook:grin(.22),
    turn:grin(.39),show:grin(.61),flash:grin(.86),wide:grin(1.12),smirk:grin(1)},
    [[0,'neutral'],[26,'tuck'],[28,'crook'],[29,'turn'],[30,'show'],[31,'flash'],[32,'wide'],[34,'smirk']])
  const paths=repair.patches.find(p=>p.id==='flame-contour').paths
  const flames={pilot:undefined},beats=[[0,'pilot']]
  for(let f=13;f<48;f++){
    flames['fire-'+f]=fire(paths,f)
    beats.push([f,'fire-'+f])
  }
  const blaze=bank('blaze',['flame'],flames,beats)
  const pins=[['left-antenna',500,482],['right-antenna',734,494],['blaze',633,510]]
    .map(([target,x,y])=>({target,point:[x,y],base:'case'}))
  const tracks=[]
  function track(target,property,values,point) {
    const pivot=point?{kind:'point',space:'document',x:point[0],y:point[1]}:undefined
    tracks.push({id:target+'-'+property,target,property,pivot,
      keys:values.map(([f,value])=>({time:f/24,value,ease:'sine.inOut'}))})
  }
  track('left-antenna','rotation',[[0,0],[14,0],[15,3],[17,-18],[21,9],[24,-4],[26,0]],pins[0].point)
  track('right-antenna','rotation',[[0,0],[15,0],[16,-3],[19,18],[22,-7],[25,2],[26,0]],pins[1].point)
  track('ember','x',[[0,0],[14,0],[19,53],[26,12],[33,-10],[41,10],[47,2]])
  track('ember','y',[[0,0],[14,0],[20,89],[28,-12],[34,12],[41,-6],[47,8]])
  track('ember','rotation',[[0,0],[14,0],[20,27],[29,-11],[37,8],[47,-3]],[854,248])
  return {version:1,geometry,
    brief:'Poorly Supervised TV · Hot signal\n\nSilent square ident at 24 fps. Hold 0–7. Glance up 8–12. The fire surges on 13–20. The rods react two frames late. Blink 19–25, then give the viewer a crooked grin. Hold through 47 while the flame plays. Lock the case, dials, screen, shadow and camera. For the pickup move only the blink four frames later.',
    shot:{title:'Hot signal',width:1254,height:1254,fps:24,frames:48,background:'#24eacf'},
    tree:['background','shadow',{id:'television',children:[
      {id:'heat',children:[blaze,'ember']},{id:'receiver',children:['left-antenna','right-antenna']},
      {id:'cabinet',children:['case','screen',face,mouth,'upper-knob','lower-knob']}]}],
    pins,motion:{version:1,seed:101,tracks,sequences:[],presets:[]},exposures:{version:1,frames:48,fps:24,layers}}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const read=name=>JSON.parse(readFileSync(join(process.argv[2],name)))
  console.log(JSON.stringify(ident(read('plan.json'),read('coverage.json').repaired)))
}
