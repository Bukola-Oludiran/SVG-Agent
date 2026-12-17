import {box,dot,oval,move,line,path,ink,navy,mint,cream,gold,coral,skin,shade,light,round,group} from './design.mjs'

const bolt='M8 -25L-17 3H-4L-9 22L17 -7H4Z'
export function studio(){
  let sky='<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#29204c"/><stop offset=".7" stop-color="#96609b"/><stop offset="1" stop-color="#fa9474"/></linearGradient></defs>'+
    box(0,0,1000,1000,0,'#222138','none')+box(50,45,900,617,66,'url(#sky)',ink,15)+
    dot(798,204,115,'#a46892','none')+dot(798,204,96,'#ffd486','none')+dot(835,166,88,'#55396f','none')
  for(let i=0;i<39;i++)sky+=dot(109+(i*373)%802,86+(i*79)%305,i%5===0?3:1.5,'#fbc5b3','none')
  for(let i=0;i<14;i++){
    const h=104+(i*173)%172
    let tower=box(0,0,73,h,2,'#493968','none')
    for(let j=0;j<12;j++)if((j+i)%3)tower+=box(10+j%3*19,11+Math.floor(j/3)*21,9,11,1,(j+i)%4?'#82618f':'#efac89','none')
    sky+=move(63+i*63,627-h,tower)
  }
  return sky+line('M580 47V627M60 595H940','#332849',18)+
    path('M59 146Q59 54 118 54H869L59 261Z','#ffffff','none').replace('fill=', 'opacity=".045" fill=')+
    box(35,592,930,128,25,'#4e4167',ink,10)+box(51,597,896,13,6,'#9e7793','none')+
    box(612,112,36,114,17,'#29243f',ink,5)+[0,1,2].map(i=>dot(630,135+34*i,9,[mint,'#525074','#525074'][i],'none')).join('')+
    box(39,649,920,198,13,'#252038','none')+
    [0,1,2,3,4,5,6].map(i=>box(702+i*42,645,23,108,6,'#54446c','none')).join('')+
    box(0,795,1000,205,0,'#654464',ink,8)+box(0,805,1000,8,0,'#a16579','none')+
    path('M0 807H413L273 955H0Z','#774e6b','none')+
    box(-15,932,1030,100,0,'#373152',ink,8)+line('M0 948H1000','#876180',7)
}

export function consolePanel(){
  return path('M-18 851L247 851Q269 851 280 873L342 993V1030H-18Z','#454568',ink,9)+
    path('M0 865L243 865L282 944H0Z','#222038','none')+
    Array.from({length:15},(_,i)=>box(14+i*15,929-[1,3,5,4,2,3,4][i%7]*10,8,[1,3,5,4,2,3,4][i%7]*10,2,i>11?coral:mint,'none')).join('')+
    [0,1,2,3,4].map(i=>box(12+i*57,962,42,24,6,i===3?gold:'#9689aa')).join('')+
    box(857,911,190,110,12,'#24213d',ink,7)+line('M879 935H997','#554468',7)+
    [0,1,2].map(i=>dot(894+42*i,966,13,i===1?coral:mint,'none')).join('')
}

export function mug(){
  return group('loop',line('M74 -42H28Q-2 -42 0 -12V14Q0 42 28 42H65',ink,30)+
    line('M74 -42H28Q-2 -42 0 -12V14Q0 42 28 42H65','#fff2c7',17))+
    group('ceramic',path('M46 -65L199 -65L186 64Q181 86 121 86Q55 86 55 64Z','#ef5c3e',ink,7)+
    path('M51 -42Q68 -37 86 -32L91 60Q97 77 152 79Q70 91 58 60Z','#b83740','none')+
    line('M178 -31L172 20','#ffa06e',8)+
    oval(122,-63,77,20,cream,ink,7)+oval(122,-58,63,11,'#512035','none')+
    line('M91 -57Q115 -64 138 -59','#985049',4)+
    dot(126,18,37,'#fff4cf',ink,5)+move(126,19,path(bolt,coral,ink,3)))
}

export function hand(name){
  const open=name==='open',release=name==='release',alternate=name==='hook'
  const outline=open?'M-90 -23L-58 -25Q-40 -44 -18 -41L9 -52Q27 -57 29 -43Q29 -35 11 -26L1 -23L39 -22Q56 -20 52 -7L43 1Q51 9 41 18Q46 28 29 35Q21 49 -4 47L-36 42L-62 25L-90 23Z':
   release?'M-90 -22L-50 -26Q-34 -51 -2 -54Q18 -58 19 -42L-2 -23L34 -21Q49 -16 37 -3Q45 10 33 17Q38 31 19 36Q8 52 -20 43L-59 24L-90 23Z':
   'M-90 -22L-58 -24Q-39 -40 -24 -43L1 -48Q23 -51 26 -34L21 -23Q35 -14 26 0Q36 15 22 22Q24 38 8 41Q-13 53 -45 33L-61 25L-90 24Z'
  // The back of the right hand faces the viewer. The curved tips turn
  // behind the post. Keep the thumb on the far edge of the handle.
  const creases=open?'M0 -22L-18 -15M43 1L8 2M41 18L4 17M29 35L1 31':
    release?'M-2 -23L-19 -14M37 -3L10 -3M33 17L7 15M19 36L1 31':
    alternate?'M21 -23Q2 -33 -23 -22M26 0Q18 -11 -7 -7M22 22Q11 10 -5 12M8 41Q2 31 -11 30':
    'M21 -23Q9 -27 -4 -22M26 0Q16 -6 0 -2M22 22Q15 14 -2 17M8 41L-9 34'
  return path(outline,skin)+path('M-78 8L-46 13Q-11 43 11 30Q-9 51 -46 29L-75 19Z',shade,'none')+
    line(creases,ink,4)+line('M-41 -21Q-24 -33 -12 -33',light,6)+
    (open||release?'':alternate?
      path('M-33 -26Q-10 -54 17 -50Q35 -50 33 -35Q26 -23 6 -25L-3 -20',skin,ink,5)+line('M2 -42L18 -42',light,5):
      path('M-36 -26Q-13 -56 14 -53Q30 -52 28 -40Q26 -31 7 -30L-4 -24',skin,ink,5)+line('M-9 -41L11 -46',light,5))
}

export function receiver(){
  return group('receiver-sleeve',path('M81 27L345 3V125L95 109Z','#235a65')+
    path('M89 26L155 21L169 116L102 113Z',mint)+line('M137 39L146 100','#378b8b',8))+
    group('support',path('M108 37L75 23L55 -20Q46 -35 32 -25L28 -8L18 0H-42Q-64 -8 -69 5Q-77 17 -59 24Q-60 39 -44 43Q-38 61 -13 62Q31 83 65 69L119 88Z','#8b4738')+
    line('M-58 24L-20 31M-43 43L-15 48','#4e2837',5)+
    line('M-43 9L0 13','#c37652',5))
}

const fmt=p=>p.map(round).join(' ')
export const shoulder=[270,558]
export function sleeve([x,y]){
  const wrist=[x-69,y+1],dx=wrist[0]-shoulder[0],dy=wrist[1]-shoulder[1],d=Math.hypot(dx,dy)
  const h=Math.sqrt(192**2-(d/2)**2)
  if(!Number.isFinite(h))throw Error('Out of reach')
  const elbow=[shoulder[0]+dx/2-dy*h/d,shoulder[1]+dy/2+dx*h/d].map(round)
  const axis=(p,q)=>Math.atan2(q[1]-p[1],q[0]-p[0])*180/Math.PI
  const a=axis(shoulder,elbow),b=axis(elbow,wrist)
  const arm='M'+fmt(shoulder)+'L'+fmt(elbow)+'Q'+fmt([wrist[0]-64,wrist[1]+(elbow[1]-wrist[1])*.31])+' '+fmt(wrist)
  const svg=group('seam',line(arm,ink,103).replace('linecap="round"','linecap="butt"')+
    dot(...shoulder,48.5,gold,ink,6)+line(arm,gold,91).replace('linecap="round"','linecap="butt"')+
    move(...shoulder,line('M-9 -25L103 -25','#ffdf80',10)+box(22,15,35,29,3,navy),a)+
    move(...elbow,line('M-4 26L83 26','#e5772d',12)+line('M55 -25L64 -8M55 -25L48 -17',ink,4),b))
  return {elbow,wrist,svg}
}
export const cuff=()=>box(-119,-54,62,108,6,navy,6)+box(-85,-51,13,102,1,mint,'none')
