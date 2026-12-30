/** Enamel, lathe work and the watchmaker's marks. */
import {type Camera,type V,type P,add,mul,pt,xy,n,ink,bronze,plum,sun,milk,
  linear,radial,glow,stroke,path,round,rim,arc,polar,repeat,rotate,shove,star,
  range,poly,world,plane,rad} from './ink.mts'
import {dot} from '../../../src/construction/space.ts'
export const gold='@gold',edge='@edge',fire='@fire',black='@polish',marine='@marine',leaf='@leaf'
export const metals=()=>
  linear('gold',[[0,'#fff7ca'],[.078,'#ffd660'],[.282,'#f58a35'],[.416,'#e07432'],[.435,'#f4a142'],
    [.543,'#ffca5a'],[.617,'#ffed9e'],[.643,'#fff4be'],[.695,'#ffd057'],[.846,'#d1632c'],[1,'#862940']],.44,.96)
  +linear('edge',[[0,'#ffeca3'],[.19,'#d98642'],[.31,'#a74a34'],[.5,'#613046'],[.625,'#a64634'],[.78,'#f4a348'],[1,'#733041']],.15,1)
  +linear('leaf',[[0,'#fffdda'],[.39,'#ffde74'],[.64,'#f59c40'],[1,'#e16b35']],.36,.96)
  +linear('fire',[[0,'#ffb248'],[.18,'#ff8241'],[.61,'#dd3b38'],[1,'#751a3a']],.21,1)
  +linear('polish',[[0,'#372744'],[.19,'#272240'],[.52,'#111531'],[1,'#331d39']],.25,1)
  +linear('marine',[[0,'#549b9f'],[.231,'#275882'],[.275,'#317a8b'],[.6,'#184465'],[.897,'#14213e'],[1,'#344069']],.28,.89)
  +linear('glass',[[0,'#64ecdf'],[.251,'#17aeab'],[.529,'#167097'],[.574,'#194577'],[1,'#162351']],.3,.97)
  +linear('lapis',[[0,'#1b294e'],[.39,'#188b9b'],[.58,'#58dfcf'],[.62,'#1f91a6'],[1,'#13294d']],.52,.9)
  +linear('case',[[0,'#17203e'],[.13,'#274066'],[.36,'#1c2947'],[.781,'#171c3d'],[1,'#382442']],.916,.322)
  +linear('cheek',[[0,'#36233f'],[.32,'#442747'],[.65,'#292140'],[1,'#1e1c3b']],.03,.96)
  +linear('column',[[0,'#131730'],[.06,'#362a52'],[.147,'#496387'],[.196,'#663c57'],[.224,'#80596d'],
    [.27,'#48304d'],[.48,'#322541'],[.81,'#15162f'],[.94,'#31203b'],[1,'#67404f']],1,0)
  +linear('brass-post',[[0,'#923e39'],[.118,'#eb913e'],[.17,'#ffe294'],[.26,'#c96931'],[.43,'#8d3938'],[.89,'#4a1e34'],[.953,'#bb5933'],[1,'#ffd267']],1,0)
  +radial('gem',[[0,'#ceffef'],[.224,'#63efda'],[.593,'#16b8bf'],[.695,'#1c719b'],[1,'#162149']],.377,.325,.659)
  +radial('well',[[0,'#10122b'],[.685,'#161531'],[.876,'#2a1b30'],[1,'#753037']])
  +glow('bloom','#ffb43b')+glow('ice','#4cffe7')+glow('white','#fff4a1')+glow('shade','#160e29')
export function pin(x:number,y:number,r:number,bright=false,angle=45){
  const q=round(0,0,1,edge,ink,.178)+round(0,-.024,.809,bright?'@gem':gold,bronze,.076)
    +stroke(arc(.73,-88,4),milk,.103)+(!bright?stroke('M-.636 0 L.631 0',plum,.153):round(-.23,-.26,.17,'#efffff'))
  return shove(x,y,q,angle,r)
}
export function jewel(x:number,y:number,r:number,a=0){
  return shove(x,y,round(0,0,1,ink)+round(0,0,.93,gold,bronze,.079)+round(0,0,.756,'@gem',ink,.061)
    +stroke(arc(.683,-77,-3),'#e1fff8',.111)+round(.42,.391,.111,'#87fbee')
    +round(0,0,2.65,'@ice',undefined,0,.4*a)+star(-.318,-.352,.49,milk,.59+.41*a),0,r)
}
/** Draw the visible half of the wall between two circular sections.
 * The cap and the wall share the same projected tangent. */
export function drum(v:Camera,front:V,x:V,y:V,z:V,r:number,depth:number,cap:string,tint=edge,w=.64,flute=0){
  const c=mul(z,-depth/100),base=add(front,c)
  const tangent=Math.atan2(dot(v.eye,x),dot(v.eye,y))/rad-90
  const point=(o:V,a:number,k=r)=>add(add(o,x,k*Math.sin(a*rad)/100),y,k*Math.cos(a*rad)/100)
  const rim=(o:V)=>range(81,i=>point(o,tangent+i*2.25))
  let s=world(v,[...rim(front),...rim(base).reverse()],tint,ink,w)
  // The grooves belong to the cylinder. Do not attach them to a
  // tangent that moves when the observer walks round the machine.
  for(let i=0;i<2*flute;i++){
    const a=i*180/flute
    if(Math.sin((a-tangent)*rad)<=0)continue
    s+=stroke('M'+xy(v.pt(point(base,a)))+'L'+xy(v.pt(point(front,a))),i%2?'#432338':sun,w*.57,.64)
  }
  return s+plane(v,front,x,y,cap)
}
export function wheel(r:number,count:number,spokes:number,d:number,fill=gold,s=ink,lw=.54,profile?:P[]){
  const h=360/count,root=r-Math.min(r*.139,r*3.2/count),hole=root*.83,mid=r*.246
  const pts:P[]=[]
  for(let i=0;i<count;i++){
    const a=i*h
    if(profile){
      const c=Math.cos(a*rad),s=Math.sin(a*rad)
      for(const [x,y] of profile)pts.push([c*x-s*y,s*x+c*y])
    }else pts.push(polar(root,a),polar(root,a+.148*h),polar(r,a+.242*h),polar(r,a+.658*h),polar(root,a+.757*h))
  }
  let art=poly(pts,fill,s,lw).replace('Z"','Z M0 -'+n(hole)+' A'+pt(hole,hole)+' 0 1 0 0 '+n(hole)+' A'+pt(hole,hole)+' 0 1 0 0 '+n(-hole)+'Z" fill-rule="evenodd"')
  art+=rim((root+hole)*.5,bronze,lw*.84,.72)+stroke(arc(root-.35,-74,49),milk,lw*.88,.8)
  if(spokes){
    art+=repeat(spokes,i=>rotate(i*360/spokes,poly([[-r*.071,-mid],[-r*.039,-hole-.2],[r*.035,-hole-.2],[r*.073,-mid]],fill,s,lw*.81)
      +stroke('M0 '+n(-mid-.1)+'V'+n(-hole),milk,lw*.57,.77)))
    art+=round(0,0,mid*1.1,fill,s,lw)+pin(0,0,mid*.66)
  }
  return rotate(d,art)
}
export function leafMark(x:number,y:number,a:number,r:number,color=leaf,w=.33){
  return shove(x,y,path('M0 -1 Q.062 -.48 .276 -.074 L0 .44 L-.276 -.074 Q-.062 -.48 0 -1Z',color,ink,w/r)
    +path('M0 -1 L0 .393 L.246 -.074Z',bronze,undefined,0,.619),a,r)
}
