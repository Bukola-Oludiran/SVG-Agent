/** A mahogany and lapis weight-driven case. Static joinery, swinging
 * pendulum and rotating train are separate exposure layers. */
import {type Camera,type V,X,Y,Z,add,mul,pt,n,world,plane,
  group,shove,rotate,round,oval,rect,path,stroke,repeat,rim,loop,
  ink,bronze,plum,sun,mask,linear,radial} from './ink.mts'
import {gold,edge,black,leaf,pin,jewel,marine,leafMark,wheel} from './metal.mts'
import {onDial,face,right} from './dial.mts'
import {type Drive} from '../../../src/construction/winding/spring.ts'
import {type Acting,perch} from './score.mts'
export const cabinetDefs=()=>linear('cavity',[[0,'#140f28'],[.5,'#38223d'],[.82,'#16182d'],[1,'#46253c']],.69,.84)
  +linear('trim',[[0,'#b96843'],[.166,'#832f3a'],[.285,'#603047'],[.58,'#23213d'],[.894,'#17162d'],[1,'#59273d']],.08,1)
  +linear('deck',[[0,'#ffda79'],[.558,'#c27244'],[1,'#833043']],.29,.93)
  +linear('walnut',[[0,'#833141'],[.239,'#b65741'],[.38,'#763342'],[.632,'#442340'],[1,'#61253c']],1,.106)
  +radial('window',[[0,'#366389'],[.412,'#233761'],[1,'#171831']],.39,.72,.606)
const zCase=-55
const base=onDial(0,0,zCase)
const at=(x:number,y:number,d=0)=>onDial(x,y,d+zCase)
export const footprint=[at(-161,703.7,-12),at(161,703.7,-12),at(161,703.7,-147),at(-161,703.7,-147)]
const windowPath='M-96 512V276Q-89 235 -49 230H49Q87 235 96 276V512Q96 567 47 583H-47Q-96 567 -96 512Z'
const body='M-154 677V613Q-143 600 -143 581L-148 195 Q-175 168 -175 111V-13 C-175 -226 175 -226 175 -13 V111 Q175 168 148 194L143 581 Q143 600 154 613V677Z'
function stile(x:number,width:number){
  const metal='@brass-post'
  return shove(x,0,rect(-.5*width,194,width,409,'@column',ink,1.259,width*.417)
    +repeat(6,i=>stroke('M'+pt((i*.12-.3)*width,258)+'v283',i%2?'#9d5a51':ink,.728,.787))
    +rect(-.41*width,219,.107*width,352,metal,ink,.64,2.456)
    +repeat(2,i=>shove(0,i?600:183,
      path('M-20 0 H20L17 22H14L12 63H-12L-14 22H-17Z',metal,ink,1.29)
      +rect(-19,12,38,7.2,gold,ink,.839,2.48)+rect(-15,38,30,9.66,edge,ink,.818,1.54)
      +rect(-14,49,28,6.78,marine,ink,.85,2)+jewel(0,26,6.79),i?180:0,width/31)))
}
function molding(y:number,w:number,h:number,fill:string){
  return rect(-w/2,y,w,h,fill,ink,1.417,Math.min(4.3,h*.37))
    +stroke('M'+pt(-w/2+3,y+2.012)+'h'+n(w-6),sun,.773,.717)
}
function scroll(sign:number){
  return shove(0,0,path('M100 161C104 176 116 177 127 164Q143 139 156 126L144 194Q119 201 94 201Q72 192 44 197C66 181 95 191 100 161Z',black,ink,1.062)
    +stroke('M146 156Q132 180 116 186Q92 193 67 188 M110 186C126 176 111 167 105 178 C100 187 112 189 112 180',sun,1.26)
    +leafMark(133,176,29,12,leaf),0,sign,1,1)
}
function caseFront(){
  const wood=path(body,'@case',ink,2.2)
    +path('M-135 178Q-148 114 -115 61H115Q143 105 135 178V637H-135Z','@trim',bronze,1.78)
    +rect(-109,206,218,405,'@case',ink,2,44)
    +path(windowPath,'@cavity',ink,10.3)+stroke(windowPath,gold,6.481)+stroke(windowPath,plum,2.136)
    +path('M-83 502V283Q-81 253 -45 248H45Q81 253 83 283V502Q86 561 44 566H-44Q-86 561 -83 502Z','@window',ink,2.891)
  const columns=stile(-128,32)+stile(128,32)+molding(191,316,11.66,edge)
    +molding(200,304,14,marine)+molding(211,306,5.32,gold)
    +molding(604,314,13.44,edge)+molding(618,324,20.6,black)
    +molding(633,336,6.95,gold)+molding(642,341,22.58,'@trim')+molding(661,354,9.48,edge)
    +molding(669,343,10,gold)+molding(676,354,18.02,'@case')+molding(691,363,11.47,edge)
  const tread=repeat(9,i=>shove((i-4)*30,652,i===4?jewel(0,0,9.64):leafMark(0,0,90,10,leaf)))
    +repeat(2,i=>pin(i?151:-151,652,5.73))
  const caps=repeat(2,i=>shove(i?163:-163,112,
    rect(-12,-140,24,155,'@column',ink,1,9)+rect(-15,-10,30,18,edge,ink,1,3)+jewel(0,0,6.788)
    +stroke('M-3 -121V-19',sun,1.134,.84)))
  return wood+columns+scroll(1)+scroll(-1)+tread+caps
}
export function cabinet(v:Camera){
  let box=''
  const steps=[[160,-13,142],[148,193,141],[147,606,140],[157,619,149],[169,643,154],[177,662,160],[172,680,160],[181,694,166],[181,703.7,166]]
  for(let i=1;i<steps.length;i++){
    const [x,y,z]=steps[i-1]!,[w,h,d]=steps[i]!
    box+=world(v,[at(-x!,y!,-z!),at(-x!,y!),at(-w!,h!),at(-w!,h!,-d!)],
      ['','@cheek','@cheek',edge,'@walnut',black,edge,'@cheek',bronze][i]!,ink,1.4)
  }
  const shadow=plane(v,at(-145,211,-9),mul(face,1),Y,
    rect(-120,0,100,383,'@column',ink,1.376,26)
    +rect(-107,12,75,359,'@cheek','#ac6453',.99,20)
    +repeat(3,i=>pin(-75,45+140*i,7.711)))
  const finial=shove(0,-165,path('M-46 19Q-44 -9 -25 -4 Q-6 -2 0 -17 Q6 -2 25 -4 Q44 -9 46 19Z',gold,ink,1.7)
    +jewel(0,-4,10.17))
  return group('cabinet',box+shadow+plane(v,base,right,Y,caseFront()+finial))
}
function train(q:Drive){
  const drive=q.drum,b=q.beat
  const rods=repeat(9,i=>rect(-79+19.11*i,227,4.741,308,'@brass-post',ink,.76))
  const gears=shove(-43,301,wheel(38,34,5,-drive-b*9,edge,ink,.89))
    +shove(23,277,wheel(36,32,6,drive*34/32+b*9*34/32,gold,ink,1))
    +shove(47,340,wheel(32,29,5,-b*9*34/29-drive*34/29,edge,ink,.845))
    +shove(-10,370,wheel(35.6,31,6,b*9*34/31+drive*34/31,marine,ink,.875))
    +shove(-46,423,wheel(31,28,5,-b*9*34/28-drive*34/28,edge,ink,.8))
  const pull=126*drive/270
  const weights=repeat(2,i=>shove(i?65:-65,468-(i?pull*.72:pull),
    rect(-1.3,-221,2.6,220,gold,bronze,.56)+rect(-10,0,20,61,'@brass-post',ink,1.34,6)
    +rect(-11,7,22,8.2,gold,ink,1.071,1.6)+rect(-11,46,22,6.57,gold,ink,1.074,1.3)))
  return rods+gears+weights
}
export function pendulum(v:Camera,q:Drive){
  const arms=rect(-4.268,0,8.536,281,'@brass-post',ink,1.056)
    +rect(-1.23,12,2.461,224,'@lapis',ink,.56)
    +repeat(2,i=>rect(i?7.68:-9.68,17,2,244,edge,ink,.665))
  const bob=round(0,0,41.24,edge,ink,1.35)+rim(38.54,gold,4.3)+round(0,0,35,'@marine',ink,1)
    +rim(31.85,sun,.738)+repeat(12,i=>rotate(i*30,leafMark(0,-18,0,i%3?9:12.75,leaf,.684)))
    +round(0,0,28.92,'@bloom',undefined,0,.659*q.lit)+jewel(0,0,14.5,q.lit)
  const arc=shove(0,249,arms+shove(0,263,bob)+pin(0,0,13.5,true),10*q.swing)
  const window=mask('cabinet-window',windowPath,train(q)+arc+path(windowPath,'@crystal')
     +path('M-94 349 L6 228 H76 L-94 423Z M-94 446L94 250V265L-94 466Z','#d4fefe',undefined,0,.069))
  return plane(v,base,right,Y,window,'swing')
}
/** The palm rest has a horizontal load-bearing top and two brackets.
 * The contact shadow follows the heel and the separated fingers. */
export function ledge(v:Camera,scene:Pick<Acting,'grip'|'t'> & {brace?:{load:number}}){
  const edgeZ=-.24,y=perch[1]
  const position=(x:number,z:number,h=0):V=>[x,y+h,z]
  const curve:V[]=[position(1.634,-1.285),position(3.916,-1.285),position(3.933,edgeZ),position(1.922,edgeZ)]
  for(let i=1;i<=17;i++){
    const a=i/17*Math.PI*.5
    curve.push(position(1.922-.288*Math.sin(a),edgeZ-.327+.327*Math.cos(a)))
  }
  // The visible wall runs between screen-space tangencies. Starting
  // on a fixed corner gives the far side a sawtooth on a reverse cut.
  const xs=curve.map(p=>v.pt(p)[0])
  const start=xs.indexOf(Math.max(...xs)),end=xs.indexOf(Math.min(...xs))
  const wall:V[]=[]
  for(let i=start;i!==end;i=(i+1)%curve.length)wall.push(curve[i]!)
  wall.push(curve[end]!)
  const deck=(a:number,b:number,color:string)=>{
    return world(v,[...wall.map(p=>add(p,Y,a)),...wall.map(p=>add(p,Y,b)).reverse()],color,ink,.685)
  }
  const knee=path('M0 0 H168 V116H131 C137 61 109 65 73 52 C26 38 56 25 0 15Z','@trim',ink,1.576)
    +stroke('M14 10Q54 19 52 34Q57 44 94 47 Q143 52 140 98',sun,2.431)
    +stroke('M75 39 C96 45 111 28 93 23 C79 21 80 34 91 33',bronze,3.11)
    +leafMark(68,32,53,15)+jewel(146,43,9.6)
  const brackets=plane(v,position(1.88,-.997,-.163),X,Y,knee)+plane(v,position(1.796,-.49,-.159),X,Y,knee)
  // Project each pad onto the top face. Tighten the occlusion as
  // the pad lands. The heel and the thumb do not share a contact.
  const {grip,brace}=scene
  const {hand}=grip.left
  const pressure=brace?.load??0
  const shadeAt=(p:V,w:number,h:number,a:number)=>plane(v,position(p[0],p[2],.0001),X,mul(Z,-1),
    oval(0,0,w,h,'@shadow',a))
  let bed=shadeAt([3.433,y,-.476],74,46,.869)+shadeAt([3.481,y,-.436],41,22,.79)
  if(scene.t>132)for(const [j,s] of [hand.heel,...hand.digits.map(d=>d.pad)].entries()){
    const p=s.rows.flat().map(grip.at).reduce((a,b)=>a[1]<b[1]?a:b)
    const z=Math.max(0,p[1]-y),a=Math.exp(-13*z)
    if(a<.001)continue
    bed+=shadeAt(add(p,X,j===0?.026:-.075),j===0?24:18,j===0?18:11,.51*a)
      +shadeAt(p,(j===0?8:5)+1.7*pressure,(j===0?7:3.44)+1.15*pressure,(.74+.22*pressure)*a)
  }
  const shade=mask('top-contact',loop(curve.map(v.pt)),bed)
  const truss=shove(0,0,path('M-27 -2 L-23 -21 H24 L27 -2Z',edge,ink,.827)
    +rect(-31,-4,62,5.74,gold,ink,.754,1.21)+pin(0,-5.68,3.14))
  const foot=plane(v,position(3.528,-.346),X,Y,truss)
  return group('palm-rest',brackets+deck(-.264,-.205,edge)+deck(-.205,-.071,'@trim')+deck(-.071,0,gold)
    +world(v,curve,'@deck',ink,.76)+shade+foot
    +plane(v,position(1.925,edgeZ,-.134),X,Y,repeat(9,i=>pin(21*i,0,2.91,i===3,32*i))))
}
