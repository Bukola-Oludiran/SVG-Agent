import { face,group,move,line,path,oval,ink,skin,shade,round } from './design.mjs'
import { studio,consolePanel,mug,hand,cuff,receiver,sleeve } from './studio.mjs'

export const frames=144,fps=24,size=1000
export const casts=[
  {id:'establish',frame:0,x:500,y:500,scale:1},
  {id:'listen',frame:13,x:388,y:347,scale:1.52},
  {id:'pass',frame:51,x:500,y:500,scale:1}
]
export const beats=[
  [0,'front','rest'],[7,'front','glance'],[11,'front','alert'],
  [17,'early','alert'],[19,'quarter','alert'],[21,'late','alert'],[23,'profile','alert'],
  [32,'profile','half'],[33,'profile','shut'],[36,'profile','half'],[38,'profile','rest'],
  [41,'profile','round'],[44,'profile','offer'],[48,'profile','smile'],
  [51,'late','down'],[53,'quarter','down'],[73,'quarter','glance'],[78,'late','glance'],
  [80,'profile','rest'],[96,'profile','smile'],[114,'late','rest'],[116,'quarter','rest'],
  [120,'quarter','half'],[121,'quarter','shut'],[123,'quarter','half'],[125,'quarter','smile'],
  [133,'early','smile'],[135,'front','smile']
]
const points=(f,keys)=>{
  let [at,...prev]=keys[0]
  for(const [end,...next] of keys.slice(1)){
    if(f<=end){
      const t=(1-Math.cos(Math.PI*(f-at)/(end-at)))/2
      return prev.map((v,i)=>round(v+(next[i]-v)*t))
    }
    prev=next;at=end
  }
  return prev
}
export function action(f) {
  const cup=points(f,[[0,555,750],[69,555,750],[79,576,626],[85,613,586],[95,691,609],
    [101,684,615],[110,684,615],[115,700,605],[134,1050,552],[143,1120,540]])
  const giver=f>=64&&f<=106?cup:points(f,[[0,415,797],[50,415,797],[54,397,783],
    [60,486,728],[64,555,750],[106,684,615],[112,616,589],[124,425,759],[131,411,797],[143,415,797]])
  const taker=f>=97?[round(cup[0]+122),round(cup[1]+81)]:
    points(f,[[0,1090,758],[76,1090,758],[86,974,714],[92,854,707],
      [97,811.3,691.5]])

  const grip=f<62?'open':f<65?'release':f<106?'wrapped':f<111?'release':'open'
  const head=points(f,[[0,328,314,-3],[9,328,314,-3],[15,320,320,-5],[24,359,304,4],
    [31,350,309,0],[39,351,312,1],[48,356,300,-4],[58,345,337,8],[67,346,334,8],
    [80,357,313,0],[96,365,308,-3],[112,359,313,0],[121,349,330,6],
    [129,338,305,-5],[139,328,314,-2],[143,328,314,-2]])
  return {cup,giver,taker,grip,head}
}

export function createScene(parts) {
  const layers=[],groups=[],tree=[],tracks=[],poses=[]
  const fixed=(id,body)=>{groups.push({id,body});return id}
  function bank(id,drawings,keys){
    const names=Object.keys(drawings)
    const ranges=keys.map(([start,drawing],i)=>({start,end:keys[i+1]?.[0]??frames,drawing}))
    layers.push({id,drawings:names,ranges})
    return {id,parts:[fixed(id+'-base',drawings[names[0]])],drawings:names.map((name,i)=>
      ({id:name,...(i?{svg:drawings[name]}:{})}))}
  }
  function channel(target,property,values,pivot){
    const keys=values.map((value,i)=>({time:i/fps,value,ease:'linear'}))
      .filter((_,i)=>i===0||i===frames-1||values[i-1]!==values[i]||values[i]!==values[i+1])
    tracks.push({id:target+'-'+property,target,property,keys,...(pivot?{pivot:{kind:'point',space:'document',x:pivot[0],y:pivot[1]}}:{})})
  }
  const states=Array.from({length:frames},(_,f)=>action(f))
  const follow=(id,k)=>{
    channel(id,'x',states.map(s=>round(s[k][0]-states[0][k][0])))
    channel(id,'y',states.map(s=>round(states[0][k][1]-s[k][1])))
  }
  const start=states[0]
  const headSvg=(v,e,id)=>move(328,314,face(v,e,id))
  const faces={},turn=beats.map(([f,v,e])=>{
    const name=v+'-'+e
    faces[name]=headSvg(v,e,name)
    return [f,name]
  })
  const armDrawings={},arms=[],shapes={}
  states.forEach((s,f)=>{
    const {elbow,wrist,svg}=sleeve(s.giver)
    const key=s.giver.join(',')
    const id=shapes[key]??='bend-'+f
    if(id!==arms.at(-1)?.[1])arms.push([f,id])
    armDrawings[id]=svg.replace('id="seam"','id="'+id+'-seam"')
    poses.push({frame:f,...s,elbow,wrist})
  })
  const hands=Object.fromEntries(['open','release','wrapped','hook'].map(id=>[id,move(...start.giver,hand(id))]))
  const slot=states.flatMap((s,f)=>f===0||s.grip!==states[f-1].grip?[[f,s.grip]]:[])
  tree.push(fixed('room',studio()),fixed('neck',path('M297 352L393 354L380 556H299Z',skin)+
    path('M302 391L389 376L384 455L316 490Z',shade,'none')),
    fixed('uniform',move(0,16,parts.body)),{id:'head',children:[
      fixed('puff',move(328,314,parts['hair-back'])),bank('features',faces,turn),
      fixed('phones',move(295,314,parts.headset))]},
    fixed('desk',path('M0 832H1000V955H0Z','#654464','none')+line('M0 932H1000',ink,7)+line('M0 944H1000','#876180',7)),fixed('mug-shadow',oval(654,841,145,17,'#432c4b','none')),
    bank('sleeve',armDrawings,arms),fixed('drink',move(...start.cup,mug())),
    {id:'wrist',children:[bank('grip',hands,slot),fixed('cuff',move(...start.giver,cuff()))]},
    fixed('catcher',move(...start.taker,receiver())),fixed('console',consolePanel()))
  channel('mug-shadow','x',states.map(s=>round(s.cup[0]-555)))
  channel('mug-shadow','opacity',states.map(s=>Math.max(.1,round(1-(750-s.cup[1])/185))))
  follow('head','head')
  channel('head','rotation',states.map(s=>s.head[2]),[328,314])
  const ear={front:0,early:10,quarter:24,late:37,profile:51}
  channel('phones','x',states.map((_,f)=>ear[beats.findLast(([i])=>i<=f)[1]]))
  follow('drink','cup');follow('wrist','giver');follow('catcher','taker')
  return {groups,tree,poses,motion:{version:1,seed:102,presets:[],sequences:[],tracks},
    exposures:{version:1,frames,fps,layers},shot:{title:'Night Shift',width:size,height:size,frames,fps,background:'#222138'}}
}
