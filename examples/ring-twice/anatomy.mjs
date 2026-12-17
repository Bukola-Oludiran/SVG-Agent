import { solveLimb } from '../../src/characters/limb.ts'
import { route, left, right, pawAt } from './guided/poses.mjs'
import { at, fade, paint as u, path as p, line as l, oval as o, ink, gold, dark, round as r } from './ink.mjs'

// x, y, clockwise lean. The near paw braces while weight moves across the desk.
const weight = [
 [242,0,0,0],[255,-18,2,-3],[261,-24,1,-4],[265,10,-3,-1],
 [268,54,-3,3],[270,93,-4,6],[273,112,-8,7],[276,116,-12,6],
 [282,104,-7,4],[290,42,0,1],[300,-4,1,-1],[306,0,0,0],
 [460,0,0,0],[464,-22,-24,-4],[470,-12,-31,-2],[481,0,-20,0],[494,0,0,0]
]
// Joint depths come from the pose plan. The far elbow comes forward as the
// arm unfolds. The bracing elbow stays on the viewer's side of the jacket.
const depth = [
 [242,106,-40],[248,110,-35],[254,70,-10],[259,50,-15],[263,61,-17],
 [267,86,-10],[269,89,-8],[270,84,-7],[271,52,-6],[273,22,-3],[276,53,-4],[281,80,-5],[289,98,-14],
 [300,106,-40],[460,106,-40],[466,95,-20],[479,95,-20],[491,106,-40]
]
const reach = right.map(([f,x,y,angle])=>[f,x+route([[242,42],[248,32],[254,7],[259,0],[263,0],[267,32],[270,0],[281,0],[299,42],[460,42],[467,25],[479,25],[490,42]],f)[0],y,angle])
const brace = left.map(([f,x,y,angle])=>[f,x+43,y,angle])
export const spec = near=>({
 socket:near?[255,577]:[698,576], lengths:[166,174], bend:-1,
 limits:[-162,0], camera:{center:[500,600],focal:2400}, tolerance:.25
})
export function posture(f) {
 const [x,y,rotation]=route(weight,f)
 return {pivot:[490,720],shift:[x,y],rotation}
}
export function frame(f,near){
 const torso=posture(f)
 const [x,y,angle]=route(near?brace:reach,f)
 const pose={frame:f,goal:[x,y],torso,depth:near?route([[242,-115,16],[259,-120,16],[265,-115,16],[273,-113,16],[277,-113,16],[306,-115,16],[460,-115,16],[470,-107,10],[497,-115,16]],f):route(depth,f)}
 const solved=solveLimb(spec(near),pose)
 return {...solved,pose,angle}
}

const distance=([x,y],[a,b])=>Math.hypot(a-x,b-y)
const bearing=([x,y],[a,b])=>Math.atan2(b-y,a-x)*180/Math.PI
const place=(start,end,art)=>at(...start,art,r(bearing(start,end)))
const point=p=>p.map(r)
// Construct tailored sleeve contours along the solved bones. The cuff turns
// with the forearm. The paw can turn separately about the same wrist.
function sleeve(a,b,c,near) {
 const h=r(distance(a,b)), w=r(distance(b,c))
 const upper='M-4 -64C'+r(h*.42)+' -69 '+r(h*.66)+' -59 '+h+' -54c70 4 70 109 0 110Q'+r(h*.5)+' 64 -5 66C-84 60 -85 -58 -4 -64Z'
 const edges='M-9 -54C'+r(w*.22)+' -59 '+r(w*.64)+' -54 '+w+' -44q23 41 0 88Q'+r(w*.54)+' 56 -5 54'
 const fold='C-73 54 -80 -43 -9 -54'
 const fore=edges+fold+'Z'
 const piping=at(w,0,p('M-61 -50Q-88 -8 -67 50L-50 49Q-66 0 -43 -48Z',gold)+
    l('M-71 -50Q-97 -7 -76 50',gold,4)+
    p('M-25 -46Q-47 -3 -28 46L0 43Q19 -3 0 -43Z','#0a2d3b')+o(-2,0,20,43,dark,5))
 const outer=place(a,b,p(upper,u('coat'),6)+
   p('M-19 -60Q'+r(h*.56)+' -42 '+r(h*.74)+' -57Q'+r(h*.48)+' -64 -19 -60Z','#22606a')+
   p('M-24 54Q'+r(h*.5)+' 25 '+r(h*.85)+' 50L'+h+' 53Q'+r(h*.45)+' 60 -5 63Z','#082939'))
 // Lose the overlap line as the inside of the elbow opens.
 const bend=Math.abs(bearing(a,b)-bearing(b,c))
 const overlap=near?1:Math.min(1,Math.max(0,(bend-26)/50))
 const bottom=place(b,c,p(fore,'#113e4c')+
    l(edges,ink,5)+fade(r(overlap),l('M-5 54'+fold,ink,5))+
    p('M-50 24Q-31 41 1 39Q'+r(w*.53)+' 41 '+w+' 30L'+w+' 41Q'+r(w*.55)+' 54 0 51Q-42 50 -50 24Z','#082b3a')+
    fade(r(overlap),p('M-48 -4Q-33 -44 21 -48Q-29 -59 -48 -4Z','#225461'))+
    p('M-22 -36Q9 -48 29 -36Q7 -44 -22 -36Z',dark)+
    l('M-9 -26Q9 -38 31 -31',dark,2.5)+piping)
 const cap=near?at(...a,p('M-53 -28Q-38 -73 19 -65L57 -41Q-2 -55 -53 -15Z',gold,4)+
  p('M-42 -32Q-22 -64 18 -59L34 -49Q-9 -55 -42 -26Z','#9b152a')+o(1,-58,10,5,gold,2)): ''
 return {outer:outer+cap,bottom}
}
export const exposure=f=>f>=242&&f<=306||f>=460&&f<=497?f:242
export function drawArm(f,near) {
 const {shoulder,elbow,wrist,angle,reachable}=frame(f,near)
 if(!reachable) throw Error('Unreachable wrist at '+f)
 const [a,b,c]=[shoulder,elbow,wrist].map(point)
 const {outer,bottom}=sleeve(a,b,c,near)
 const [x,y]=c
 const shadow=fade(r(Math.min(.6,Math.max(0,(y-645)/116))),o(x+42,761,108,10,'#440d1c'))
 return {outer,front:shadow+bottom+at(x,y,pawAt(f,near),angle)}
}
