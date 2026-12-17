import {g,tr,at,fade,paint as u,path as p,line as l,oval as o,dot as d,box as b,times,grad,spark,ink,cream,gold,wine,navy,dark,round as r} from './ink.mjs'
export const colors=grad('brass',['#883807','#ffd464','#ae500c','#f2a126','#99410d','#ffce68','#9c4311'])+
 grad('brassB',['#f9a12d','#ec8913','#ad4d0e','#813710'],72)+grad('spindle',['#99480b','#ffcd40','#ff9d2a','#fff08a','#853210'])+
 grad('coral',['#ff8665','#f56157','#d6384a'],61)
const pearl='#fff3b4',edge='#6c182d',tea='#5d240e'
export function bell(id,paint){
 const stand=p('M-113 -3L-104 -26Q-101 -36 -83 -36H83Q101 -36 104 -26L113 -3Q116 6 0 7Q-116 6 -113 -3Z',paint,5)+
  p('M-110 -1Q-102 -30 -92 -30L-87 -30Q-95 -17 -98 0ZM71 -28Q93 -28 96 -18L101 0H80Z','#280e25')+
  fade(.4,p('M-79 -26L-61 -27L-69 1H-88ZM-48 -26H-24L-24 3H-55Z','#ffd295'))+
  l('M-98 -26Q-19 -32 81 -27Q96 -27 101 -11','#f49675',2)+l('M-60 -20L-64 -4',cream,4)+
  o(0,-33,89,6,'#23111b',2)
 const metal=p('M-92 -45Q-91 -118 -17 -118H17Q91 -118 92 -45Z',u('brass'),5)+
  p('M-67 -48Q-66 -112 4 -116Q60 -110 68 -48Z',u('brassB'))+
  p('M-56 -101Q-45 -114 -3 -114Q39 -114 60 -100Q25 -86 -19 -97Z','#ffb73c')+
  l('M-83 -63Q-76 -94 -52 -100M60 -99Q82 -87 83 -56',pearl,4)+
  p('M-53 -76Q-40 -109 -8 -104Q-19 -96 -30 -70Q-57 -58 -53 -76Z',pearl)+
  p('M39 -96Q55 -87 60 -56L47 -56Q48 -74 39 -96Z','#713010')+
  l('M-70 -56Q0 -47 71 -56','#f8b538',2)+
  p('M-96 -49Q-96 -56 -84 -54Q0 -48 84 -54Q96 -55 96 -49L99 -39Q0 -29 -99 -39Z',u('brass'),4)+
  l('M-92 -50Q0 -45 91 -50',pearl,2)+l('M-55 -44H-33',pearl,6)+
  b(-18,-126,36,10,u('spindle'),4,3)+g(id+'shine',spark(-47,-94,21,'#fffce2'))
 const plunger=b(-8,-148,16,36,u('spindle'),3,3)+p('M-30 -149Q-34 -162 -18 -162H18Q34 -162 30 -149Q28 -142 0 -143Q-28 -142 -30 -149Z',u('brass'),4)+
  o(0,-156,28,6,'#ed9e2b')+l('M-25 -154Q-24 -159 -11 -159H17',pearl,3)
 return g(id+'button',plunger)+g(id+'gong',metal)+stand
}
export function waves(big){
 return [-1,1].map(s=>tr('scale('+s+' 1)',l('M111 -103Q129 -87 126 -68M131 -124Q159 -100 155 -60',big?'#ffdb8c':'#fff6c6',big?4:6))).join('')
}
const xy=a=>a.map(r).join(' ')
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)
function bez(a,b,c,d,t){
 const e=mix(a,b,t),f=mix(b,c,t),h=mix(c,d,t)
 return mix(mix(e,f,t),mix(f,h,t),t)
}
function smooth(points){
 return points.slice(1,-1).map((q,i)=>'Q'+xy(q)+' '+xy(mix(q,points[i+2],.5))).join('')+'L'+xy(points.at(-1))
}
// The tip is planted on the button. The two cubics share a tangent at the knuckle.
export function tentacle(x,y,curve,raise){
 const X=x+158,Y=y-100+raise*24
 const pos=t=>t<.43?bez([x,y-18],[x+7+curve,y-116],[X-58,Y+15],[X,Y],t/.43):
   bez([X,Y],[X+151,Y-39],[X+83-curve,-20+raise*90],[x+578,125-raise*190],(t-.43)/.57)
 function sample(t,k=0){
   const [a,b]=pos(t),[i,j]=pos(t+.001),angle=Math.atan2(j-b,i-a),width=18+56*t**1.35
   return [a-Math.sin(angle)*width*k,b+Math.cos(angle)*width*k,angle*57.29578,width]
 }
 const trace=(k,start=0,end=1)=>Array.from({length:23},(_,i)=>sample(start+(end-start)*i/22,k).slice(0,2))
 const A=trace(-1),B=trace(1).reverse(),C=trace(.43,.14).reverse()
 return p('M'+xy(A[0])+smooth(A)+'L'+xy(B[0])+smooth(B)+'C'+(x+17)+' '+(y+6)+' '+(x-17)+' '+(y+6)+' '+xy(A[0])+'Z',u('coral'),5,edge)+
 p('M'+xy(C[0])+smooth(C)+'Q'+(x+17)+' '+(y-44)+' '+xy(B[18])+smooth(B.slice(0,19).reverse())+'Z','#cf4147')+
 l('M'+xy(C[0])+smooth(C),edge,3)+
 times(10,i=>{const [a,b,angle,w]=sample(.21+i*.073,.86)
  return at(r(a),r(b),o(0,0,r(w*.5),r(w*.25),'#ff996d',2.8,edge)+o(0,1,r(w*.29),r(w*.115),'#a52b38')+l('M-7 -3Q-2 -6 6 -5','#ffd19f',1.9),r(angle))})+
 [ [.07,.29],[.34,.45],[.53,.77],[.81,.91] ].map(([s,e],i)=>{const P=trace(-.74,s,e);return l('M'+xy(P[0])+smooth(P),'#ffad80',i+4)}).join('')
}
// Far arm. Use an elbow and a tapered sleeve. Fingers lead the swat.
export function swipe(tipX,tipY,lean,tilt,front){
 const [x,y]=[tipX-118,tipY-6],a=702+lean,h=612
 const elbowX=r((x+a)*.5-15),elbowY=r((y+h)*.5+Math.max(28,150-(x-a)*.44))
 const curve='M'+a+' '+h+'Q'+r((a+elbowX)*.5)+' '+(elbowY-16)+' '+elbowX+' '+elbowY+'Q'+(elbowX+48)+' '+(elbowY+12)+' '+x+' '+y
 const hand=p('M-27 -42Q6 -46 30 -40L65 -60Q85 -64 83 -43Q124 -60 124 -34Q121 -24 110 -19Q143 -4 116 12Q133 43 92 42Q91 67 52 54L22 39L-27 42Z','#523442',5)+
  l('M83 -43L57 -31M110 -19L72 -10M116 12L78 11M92 42L68 33',ink,4)+l('M65 -50L55 -43','#ba8271',4)+
  p('M-43 -72Q-15 -77 16 -65Q-2 -3 22 61Q-16 77 -47 73Q-65 0 -43 -72Z',navy,5)+
  p('M-25 -71L-11 -70Q-23 -8 -8 68L-22 70Q-41 0 -25 -71Z',gold)
 return front?at(x,y,hand,tilt):l(curve,ink,147)+l(curve,navy,137)
}
