// The pad, curls, chin, microphone and bridge all change overlap on the turn.
// Coordinates are relative to the same skull pivot as the side model.
import { path,line,oval,dot,move,group,ink,skin,shade,light,hair,gold,cream,coral } from '../night-shift/design.mjs'

const curl='#75426a'
function cushion(side,turn){
  const near=side<0
  const w=turn?(near?41:15):26
  const x=turn?(near?-129:135):side*142
  return move(x,10,oval(0,0,w+10,56,ink)+oval(side*5,0,w,50,gold)+
    oval(side*10,0,w*.69,39,coral)+line('M'+side*12+' -27q'+side*7+' 6 '+side*7+' 17','#ffc775',4)+
    (turn&&near?path('M1 -21L-16 4H-5L-10 22L14 -5H2L9 -21Z',cream,'none'):''))
}

export function portrait(view,mood,id){
  if(!['front','early'].includes(view)||!['rest','glance','alert','smile'].includes(mood))
    throw Error('Missing approved angle or expression '+id)
  const turn=view==='early',alert=mood==='alert',smile=mood==='smile'
  const look=alert||mood==='glance'
  const puff=move(turn?-108:-41,turn?-51:-65,
    path('M-115 78Q-167 60 -145 16Q-175 -31 -126 -52Q-122 -106 -70 -97Q-40 -138 7 -107Q68 -132 87 -87Q135 -80 127 -36Q167 -8 144 35Q152 91 101 94Q77 129 33 102L-47 118Q-99 133 -115 78Z',hair)+
    path('M-132 -22Q-128 -44 -103 -41Q-108 -86 -66 -81Q-45 -111 -14 -94Q-41 -92 -43 -68Q-85 -81 -90 -25Z',curl,'none')+
    line('M-136 30Q-125 50 -105 40M77 -68Q108 -59 108 -39',curl,10))
  const jaw=turn?'M-123 -11C-118 -162 108 -193 137 -43C160 79 97 136 17 136Q-124 133 -123 -11Z':
    'M-133 -15C-132 -181 132 -181 133 -15C136 75 85 136 0 136C-85 136 -136 75 -133 -15Z'
  const skull=path(jaw,skin)+path(turn?'M-124 -12Q-88 113 60 127Q-125 158 -124 -12Z':
    'M-130 -13Q-108 109 0 118Q96 115 127 19Q102 134 0 134Q-127 133 -130 -13Z',shade,'none')+line(jaw,ink,6)
  const fringe=turn?'M-132 -12C-158 -122 -36 -202 80 -139Q131 -118 144 -75Q102 -65 65 -92Q5 -73 -78 -74L-114 -7Z':
    'M-136 -5C-159 -98 -73 -161 2 -152Q109 -162 136 -69L127 -4Q116 -64 68 -98Q33 -73 -53 -84Q-91 -86 -112 -54L-128 -4Z'
  const crown=path(fringe,hair)+move(turn?22:0,0,path('M-112 -78Q-87 -130 -28 -132L-53 -116Q-7 -139 47 -117Q-4 -119 -29 -100Q-78 -109 -112 -78Z',curl,'none'))+
    line('M-146 -14C-142 -209 120 -212 146 -20',ink,25)+line('M-146 -14C-142 -209 120 -212 146 -20',gold,13)+
    line('M-112 -103Q-81 -139 -41 -146','#ffda78',5)
  function eye(side){
    const far=turn&&side===1
    const x=turn?(far?76:-31):side*54
    const dx=look?(far?16:20):turn?10:0
    const y=alert?-5:0
    const r=far?34:40
    return move(x,-4,group(id+(side<0?'-left-eye':'-right-eye'),
      oval(0,0,r,far?38:41,cream)+dot(dx,y,far?14:16,ink,'none')+dot(dx+4,y-6,4,'#ffffff','none'))+
      move(0,alert?-63:-53,line(side<0?'M-28 3Q-10 -14 23 -4':'M-23 -4Q10 -14 28 3',ink,8))+
      move(side*23,55,oval(0,0,18,8,light,'none')+[-10,0,10].map(k=>dot(k,k?-10:-6,2.5,shade,'none')).join('')))
  }
  const nose=turn?move(33,0,path('M-3 -16Q-2 4 19 17Q30 32 -12 32L-14 9Z',skin,'none')+
    line('M-3 -16Q-2 4 19 17Q30 32 -12 32')+line('M0 26q5 -5 10 0',shade,3)):
    move(0,5,path('M-16 23Q-11 7 0 9Q13 8 17 24Z',light,'none')+line('M-17 21Q-20 31 -8 29Q0 36 8 29Q20 31 17 21',ink,4.5))
  const mouth=move(turn?22:0,70,alert?oval(0,0,10,13,ink):smile?
    path('M-37 -7Q0 7 37 -7Q29 23 0 23Q-30 22 -37 -7Z',ink)+line('M-26 -1Q1 7 26 -1',cream,7)+
    path('M-16 16Q0 7 16 16Q0 24 -16 16Z','#ff8880','none'):
    line(look?'M-25 3Q10 9 33 -5':'M-31 -3Q0 12 31 -3',ink,6))
  const boom=line('M-143 44Q-129 102 -60 97',ink,8)+move(-51,96,line('M-11 1L11 -1',ink,18))
  return puff+(turn?cushion(1,true):'')+skull+crown+
    [-1,1].map(s=>move(s*(turn?(s<0?105:116):127),45,oval(0,0,15,22,skin)+dot(0,23,10,gold))).join('')+
    eye(1)+eye(-1)+nose+mouth+cushion(-1,turn)+(turn?'':cushion(1,false))+boom
}
