/** Key the two lids on a convex brass socket. Use the same aperture to
 * limit the cornea, both glints and the reflection of the landing. */
import {group,n,path,stroke,oval,linear,radial,rotate,wheel,gold,shove,pin,round,arc,rim,milk,ink,night,deep,pearl,
  azure,lightBlue,mask,seat,star,beat,soft,pulse,repeat,stream} from './paper.mts'
import {eye} from '../../../src/construction/keeper/leviathan.ts'
import type {Whale} from './hull.mts'
export const eyeDefs=()=>radial('cornea',[[0,'#271d37'],[.42,'#101635'],[.748,'#19294d'],[1,'#4c4464']])
 +radial('irisG',[[0,'#260d34'],[.52,'#713249'],[.654,'#e05229'],[.81,'#ffb01f'],[.884,'#fff786'],[.923,'#ffcf48'],[1,'#cf413a']])
 +linear('wetGlass',[[0,'#74eeff',.74],[.41,'#1854bc',.31],[.519,'#06254a',0],[.785,'#c09dd4',.3],[1,'#ffc05c',.7]])
 +linear('lid',[[0,'#58bfc2'],[.18,'#2c6481'],[.738,'#243d67'],[.84,'#15395f'],[1,'#123052']])
export function lidAt(t:number,look?:Whale['look']){
 const k=beat(t),size=look?.size??k([1,0],[346,.026],[350,0],[373,.016],[374,0],[779,0],[798,.031],[802,0],[812,.188],[818,.123],
   [826,.699],[836,1],[846,.91],[858,.955],[891,.878],[909,.978],[934,.92],[958,1],[1003,.883],[1021,.716],[1025,.08],[1029,.572],[1042,.923],[1080,.78])
 const x=look?.x??k([790,-12],[812,-6],[838,-5],[843,-3],[849,9.72],[858,8.92],[874,6.72],[886,5.32],[950,.56],[1007,7.26],[1031,3.18],[1070,-4.18])
 const y=look?.y??k([790,1],[838,-4],[843,-3.5],[849,4.108],[861,4.006],[920,1],[1008,4.1],[1045,-1.475])
 const top='M-47 -2C-24 '+n(14-51*size)+' 9 '+n(26-76*size)+' 48 -2'
 const low='M-47 -2C-24 '+n(14+28*size)+' 9 '+n(26+12*size)+' 48 -2'
 const field=top+'C9 '+n(26+12*size)+' -24 '+n(14+28*size)+' -47 -2Z'
 return {size,x,y,field,top,low}
}
function reflection(t:number){
 const shine=soft(t,831,849,866,889)
 const glint=shove(-1.36,.89,oval(0,0,14.71,13.76,'@bluebeam',.83)
   +path('M-13 3Q-.7 -5 13 2 Q10 11 0 11 Q-11 10 -13 3Z','#ffcc81',undefined,0,.994)
   +path('M-12 1Q-4 -7 12 .47Q0 -3 -12 2Z',lightBlue)
   +round(1,-1,4.574,'@yellowbeam')+round(.758,-1.3,2.24,milk))
 const rail=path('M-14 8Q-6 4 11 7L10 8Q-4 6 -13 9Z','#885262',night,.4)
   +stroke('M-14 8Q-6 4 11 7',milk,.53)
 // The pear-shaped dress and the bun distinguish them even here.
 const a=shove(-5.46,.619,
   path('M-3 6L-3.47 2Q-3 -2 -1.16 -2.27L-1 -3H1.4L1.56 -2Q3 -2 3.54 2.4L3 5.42Z',night,lightBlue,.233)
   +round(.18,-4.38,1.94,night,lightBlue,.263)+stroke('M-1.58 -5.35Q0 -4.78 2 -5.31',azure,.41)
   +stroke('M-2.77 3.92Q0 3.48 3.22 3.76',azure,.429))
 const b=shove(2.22,.137,path('M-2.36 6L-2.12 .88L-2.74 -2L-1 -2.43L-1 -4H1L1 -2.44L2.81 -1L2.28 5.89Z',night,lightBlue,.18)
   +round(0,-4.738,1.932,night,lightBlue,.22)+round(.111,-6.67,1.305,night,lightBlue,.21)
   +stroke('M-2.46 -1.5L-3.68 3M2.69 -.6L4.3 3.26',night,.918)+stroke('M-2.2 .16L2.27 .31','#ff6969',.71))
 return group('in-the-eye',glint+a+b+rail,'',shine*.981)
}
export function openEye(w:Whale){
 const {t,v}=w,{x,y,field,top,low,size}=lidAt(t,w.look),k=beat(t),r=stream(216)
 const q=k([791,1.08],[821,1.01],[832,.776],[844,1.08],[861,.935],[885,.981],[1000,.903],[1040,1])
 const socket=path('M-83 -15Q-51 -7 -33 -23C-5 -48 28 -39 54 -3 Q22 45 -24 30Q-53 22 -83 -15Z','@india',gold,1.57)
  +path('M-73 -10 C-42 -3 -16 -53 32 -23L49 -2Q15 39 -23 24Z','@lid')
  +stroke('M-63 -4C-31 -6 5 -52 40 -11',lightBlue,1.2,.61)
  +stroke('M-26 25Q13 42 50 0',azure,1.46,.67)
 const iris=shove(x,y,round(0,0,34.55,'@irisG',ink,2.35)
  +repeat(60,i=>rotate(i*6,stroke('M0 -31.2L-.42 '+n(-18-10*r()),i%5?'#bf2a28':milk,i%5?.576:1.21,.64)))
  +rim(30.3,pearl,.892)+rim(23.4,'#ed6b26',.712)+rim(20.3,'#ffca4d',.96)+wheel(24,20,6,k([812,0],[844,32],[870,49]),gold,ink,.567)
  +round(0,0,18.6*q,night,ink,1.338)+round(0,0,15.53*q,'@cornea',ink,.583)
  +reflection(t)
  +stroke(arc(28.5,108,244),'#fff39c',1.96,.812)+stroke(arc(21,154,209),milk,.86,.92)
  +oval(-11.6,-15.7,8.9,6.9,pearl,.943)+round(-1.36,-9.08,1.82,pearl)+round(14.33,7.6,2.619,milk)
  +star(15.33,7.1,10.68,pearl,.876))
 const ball=round(0,0,55,'@cornea')+iris+oval(0,0,57,35,'@wetGlass',.821)
  +path('M-53 -16Q-2 -17 14 0Q27 6 48 7L33 -26L-7 -44Z','#b9ffff',undefined,0,.202)
  +oval(-13.1,-15.08,5.56,3.69,'#f5ffff',.987)+stroke('M-31 -12Q-23 -23 -8 -22',pearl,1.56,.86)
  +star(-9.16,-11.8,13.2,pearl,pulse(t,836,8,24))
 const aperture=size>.0001?mask('great-eye',field,ball):''
 const crease=stroke(low,night,3.57)+stroke(top,night,7.17)+stroke(top,gold,3.683)+stroke(top,milk,.936)
   +path('M-49 -5 L-42 -1L-39 5 Q-56 3 -69 -8Z',gold,deep,1.1)
   +pin(-51,-1,3.174,true)+pin(49,-1,2.994,true)
 return seat(v,eye,socket+aperture+crease,'eye')
}
