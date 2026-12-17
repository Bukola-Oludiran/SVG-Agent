// Nia, booth technician. All coordinates are in the 900 x 900 drawing.
import { inspectJoints, sleeveEdge } from '../../scripts/image-rig/joints.mjs'
import { drawing, prepare } from '../../scripts/image-rig/surfaces.mjs'
import { sha256 } from '../../scripts/image-rig/release.mjs'

const ink='#27192f', skin='#bd6345', shadow='#863d39', gold='#ffb22d', navy='#353459', cream='#fff1cb'
const round=x=>Math.round(x*100)/100
const fmt=a=>a.map(round).join(' ')
function at([x,y],angle) {
  const c=Math.cos(angle*Math.PI/180),s=Math.sin(angle*Math.PI/180)
  return (u,v)=>[round(x+c*u-s*v),round(y+s*u+c*v)]
}
const path=(d,fill,stroke=ink,width=6)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'" stroke-linejoin="round" stroke-linecap="round"/>'
const disc=(x,y,r,fill,stroke=ink,width=5)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'"/>'
const line=(d,color=ink,w=5)=>path(d,'none',color,w)
const move=(origin,angle,body)=>'<g transform="translate('+fmt(origin)+') rotate('+round(angle)+')">'+body+'</g>'
function poly(points){return 'M'+points.map(fmt).join('L')+'Z'}

export function technician(t,{kink=false}={}) {
  const n=900,rows=[],patches=[],strips=[]
  const layer=(id,body)=>rows.push({id,body})
  function repair(id,target,box,paths) {
    layer(target,'')
    patches.push({id,op:'replace',target,box,paths})
  }
  const stroke=(d,fill,width=6)=>({d,fill,stroke:ink,width})
  const joint=(id,front,under,map,from,to,samples=17)=>strips.push({
    id,front,under,points:Array.from({length:samples},(_,i)=>map(...from.map((v,k)=>v+(to[k]-v)*i/(samples-1))))})
  const head=[319+46*t,293-22*t],angle=7-15*t,face=at(head,angle)
  const shoulder=[274+14*t,570-13*t],a=72-33*t,upper=at(shoulder,a)
  const elbow=upper(195,0),b=-13-34*t,lower=at(elbow,b),wrist=lower(194,0)
  const finger=at(wrist,b)
  const nose=88+37*t
  layer('set',path('M0 0H900V900H0Z','#8edccc','none')+disc(429,443,377,'#b3efda','none')+
    path('M0 760L900 676V900H0Z','#73c6bc','none')+
    [0,1,2,3].map(i=>line('M'+(644+i*44)+' 144l15 -24','#e1faf1',11)).join(''))
  layer('hair-back',move(head,angle,
    path('M-46 -89 C-99 -174 -204 -176 -214 -114 C-289 -105 -281 -37 -251 -13 C-310 31 -255 104 -209 89 C-201 155 -130 153 -108 110 C-71 114 -23 66 -54 31Z','#402648')+
    path('M-103 -113Q-159 -157 -195 -120Q-152 -131 -137 -91Q-202 -106 -229 -66Q-183 -88 -141 -48Z','#75426a','none')+
    line('M-230 30Q-215 59 -182 47M-200 71Q-175 101 -148 72','#62395f',9)))
  const jawL=face(-32,85),jawR=face(38,83)
  repair('neck-extension','neck',[239,300,231,285],[
    stroke('M'+fmt(jawL)+'Q'+fmt([jawL[0]+12,446])+' 300 545L391 545Q'+fmt([jawR[0]-8,440])+' '+fmt(jawR)+'Z',skin),
    {fill:shadow,d:poly([jawL,jawR,face(23,140),face(-9,146)])}])
  layer('body',path('M125 921Q182 671 199 574Q221 511 298 495L394 494Q481 525 501 584L541 916Z',navy)+
    path('M204 649Q258 701 335 696L377 905H137Z','#262546','none')+
    path('M376 575L444 534Q487 551 495 610L461 736L408 694Z','#52638a','none')+
    path('M257 500L303 471Q342 513 393 473L444 515L390 583L353 540L296 566Z',gold)+
    line('M356 541L425 918','#181c36',8)+
    line('M417 599L474 577M182 833L339 817','#8ea5bd',5)+
    disc(401,781,8,gold)+disc(416,866,8,gold))
  const eyeX=nose-24, cheek=53+38*t
  const skinShape='M-126 9C-147 -123 -31 -176 65 -124Q125 -110 139 -46Q150 -18 138 21C155 82 122 134 51 137C-40 150 -116 97 -126 9Z'
  layer('jaw',move(head,angle,
    path(skinShape,skin)+
    path('M-116 -9Q-57 -47 -53 22Q-37 95 40 113Q79 124 116 102C90 152 -81 140 -116 54Z',shadow,'none')+
    path('M-96 -113C-28 -209 126 -159 142 -91Q105 -63 52 -82Q36 -40 -19 -36Q-33 11 -92 16L-114 52C-159 4 -165 -71 -96 -113Z','#402648')+
    path('M-123 -45Q-111 -113 -39 -127L-65 -98Q-12 -137 47 -117Q-32 -115 -64 -64Z','#75426a','none')+
    path('M-39 -44Q-7 -50 9 -66Q5 -42 -23 -36Z',ink,'none')+
    disc(-81,46,26,skin)+disc(-64,71,12,gold)+
    path('M9 70Q49 92 88 72Q74 111 31 99Z',ink)+path('M28 89Q52 81 72 92Q48 103 28 89Z','#ff8880','none')+
    line('M24 72Q48 84 73 75',cream,7)+
    path('M-11 51Q12 31 30 57Q13 71 -11 51Z','#df7851','none')+
    [0,1,2].map(i=>disc(cheek-61+i*9,38+(i%2)*7,2.4,shadow,'none')).join('')))
  layer('far-eye',move(head,angle,disc(eyeX+35,-6,29,cream)+disc(eyeX+47,-9,11,ink,'none')))
  layer('near-eye',move(head,angle,disc(eyeX-28,-5,41,cream)+disc(eyeX-7,-8,17,ink,'none')+
    disc(eyeX-3,-16,4,'#ffffff','none')+line('M'+(eyeX-69)+' -52q26 -22 53 -15',ink,9)))
  const bridge=face(nose,-31),tip=face(nose+35,20),base=face(nose-11,40)
  const nosePath='M'+fmt(bridge)+'Q'+fmt(face(nose+12,4))+' '+fmt(tip)+'Q'+fmt(face(nose+43,45))+' '+fmt(base)
  repair('nose-fill','nose-backing',[350,179,218,215],[{d:nosePath+'L'+fmt(face(nose-13,-17))+'Z',fill:skin}])
  layer('nose-line',line(nosePath,ink,6)+line('M'+fmt(face(nose-3,28))+'q5 -5 10 -1',shadow,4))
  layer('headset',move(head,angle,
    path('M-121 11C-138 -162 15 -200 92 -129C35 -211 -157 -188 -150 14Z',gold)+
    disc(-108,19,59,ink)+disc(-118,17,54,gold)+disc(-118,17,38,'#ef672c')+
    path('M-112 -10L-137 19H-121L-127 42L-99 10H-115Z',cream,'none')+
    line('M-94 62Q-76 119 -7 108',ink,9)+line('M-13 106l24 -3',ink,18)))
  // One continuous sleeve silhouette. The negative control preserves all three
  // landmarks but adds a second bend halfway down the upper sleeve.
  const extra=kink?[upper(52,-49),upper(98,-95),upper(122,-51)]:[]
  const sleeve='M'+fmt(upper(0,-52))+(kink?'L'+extra.map(fmt).join('L'):'')+
    'L'+fmt(upper(125,-46))+'Q'+fmt(upper(151,-45))+' '+fmt(lower(72,-46))+
    'L'+fmt(lower(189,-40))+'L'+fmt(lower(189,40))+
    'L'+fmt(lower(14,46))+'Q'+fmt(lower(-33,58))+' '+fmt(upper(158,48))+
    'L'+fmt(upper(0,52))+'C'+fmt(upper(-76,52))+' '+fmt(upper(-76,-52))+' '+fmt(upper(0,-52))+'Z'
  repair('shoulder-seat','seat',[189,478,192,194],[stroke(poly([upper(-40,-31),upper(23,-31),upper(23,31),upper(-40,31)]),gold)])
  layer('sleeve',path(sleeve,gold)+
    move(shoulder,a,line('M9 -28L120 -27','#ffdf80',11)+path('M12 10L40 10L40 52L12 52Z',navy))+
    move(elbow,b,line('M25 25L143 21','#e5772d',14)+line('M46 -41L58 -21M46 -41L39 -30',ink,4)))
  repair('wrist-extension','wrist',[430,442,324,358],[stroke(poly([finger(-42,-24),finger(38,-23),finger(38,21),finger(-42,25)]),skin)])
  layer('hand',move(wrist,b,
    path('M6 -19Q17 -35 39 -37L70 -51Q88 -54 91 -40Q93 -30 74 -22L63 -16L140 -16C168 -16 169 11 141 13L96 13Q104 24 88 35Q90 48 70 51Q39 54 21 33L6 23',skin)+
    line('M65 13H96M57 31L87 35M40 -17L63 -16',ink,5)+line('M115 -6h24','#ed9970',5)))
  repair('cuff-lip','cuff',[403,397,365,420],[
    stroke(poly([finger(-47,-45),finger(4,-42),finger(4,43),finger(-47,46)]),navy),
    stroke(poly([finger(-22,-43),finger(-10,-43),finger(-10,43),finger(-22,43)]),'#77dbcc',0.1)])
  joint('jaw','jaw','neck',face,[-19,104],[21,104])
  joint('collar','body','neck',(x,y)=>[x,y],[313,522],[371,522])
  joint('nose','nose-backing','far-eye',face,[nose-4,1],[nose+12,1])
  joint('shoulder','sleeve','seat',upper,[2,-20],[2,20],3)
  joint('cuff','cuff','wrist',finger,[-13,-16],[-13,16])
  joint('hand','hand','wrist',finger,[22,-12],[22,12])
  const manifest={size:n,geometry:sha256(drawing(n,rows)),parts:rows.map(g=>({id:g.id,geometry:sha256(g.body)}))}
  return { rows,manifest,patches,strips,shoulder,elbow,wrist,upper }
}

export function reach(t) {
  const {rows,manifest,patches,strips,shoulder,elbow,wrist,upper}=technician(t)
  const n=manifest.size
  const source=drawing(n,rows)
  const {svg,groups,history}=prepare(source,manifest,{geometry:manifest.geometry,patches})
  const contact=inspectJoints(n,groups,strips)
  const edge=sleeveEdge(n,groups,upper)
  const bent=technician(t,{kink:true})
  const kink=groups.map(g=>g.id==='sleeve'?bent.rows.find(row=>row.id===g.id):g)
  const control=sleeveEdge(n,kink,upper)
  const pivots=[shoulder,elbow,wrist]
  const matched=JSON.stringify(pivots)===JSON.stringify([bent.shoulder,bent.elbow,bent.wrist])
  return {source,svg,overlay:contact.overlay,kink:drawing(n,kink),history,patches,
    result:{t,pivots,contacts:contact.tests,edge,control,matched,
      pass:contact.pass&&edge.pass&&matched&&!control.pass&&history.every(h=>h.pass)}}
}
