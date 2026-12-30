import {nasalSilhouette,lidStop} from '../../src/motion/acting/portrait.ts'
import {jawModel} from '../../src/construction/jaw.ts'
import {type Pt, ink,gloss,midnight,brass,gold,at,n,clip,smooth,fill,line,weight,offset,spot,ribbon,spline,mix,mask,span,star,alpha,group,fx,trans} from './pen.mts'
import {oru,expression,type Expression} from './cast.mts'
import {eyeArt} from './eyes.mts'
import {lips,snub} from './mouth.mts'

import {goggles} from './copper.mts'
import {auricle} from './temple.mts'
const under='#55203a',hairRim='#ad4d53'
function hairline(r:ReturnType<typeof oru>,e:Expression,ear:Pt,corner:Pt,edge:number,nearBrow:Pt,farBrow:Pt){
 const [x,y]=ear, side=x+29
 const arch=Math.min(-154+e.pitch*2.1,nearBrow[1]-24)
 const cy=arch+23
 const u=side+98,v=Math.max(109,farBrow[0]-57)
 const top=at([side,-106])
 // Front locks change direction at the part. The tight curl has its own drag.
 const hook=at([side+38,cy])
 const exit=42*smooth((e.yaw-34)/14)
 const crown='M'+at([x-27,13])+'C-225 42 -231 -102 -187 -209C-134 -322 4 -373 144 -321Q283 -273 '+at([edge+16,-97])+'Q'+at([edge+15-.62*exit,-38])+' '+at([edge-7-exit,15])+'Q'+at([edge-13-exit,89])+' '+at([edge-82,111])+'L'+at([37,96])+'Z'
 const curl='M'+at([x-15,y+1])+'Q'+at([x-71,-106])+' '+at([side-29,-213])+'Q34 -351 172 -271Q'+at([edge+28,-217])+' '+at([edge+2,-83])+'Q'+at([edge-3,arch+1])+' '+at([v+37,arch+7])+'Q'+at([v+17,arch+4])+' '+at([v,arch-24])+'C'+at([v-13,arch+6])+' '+at([u+38,arch-9])+' '+at([u+28,arch+8])+'Q'+at([u+2,arch+31])+' '+at([u-13,arch+6])+'Q'+at([u-49,arch-17])+' '+hook+'Q'+at([side+17,-103])+' '+at([side+10,-79])+'Q'+at([side+9,-48])+' '+at([x-15,y+1])+'Z'
 const tress='M-41 -47 C-13 -2 10 -8 15 10Q23 26 12 36Q18 17 5 14C-33 12 -44 -18 -41 -47M-12 -2Q12 17 36 2Q35 33 12 25C-4 22 -14 9 -12 -2'
 let fringe=fill(curl,midnight,2.8)
 fringe+=group('',fill('M-28 -94C-54 -1 -5 61 25 26Q43 8 20 0C38 31 3 29 3 1C5 -42 -19 -41 -12 -84Z',midnight,2.4)+fx(line('M-27 -46C-29 -8 -6 23 12 28',2.7,'#713250'))+line('M-34 -25C-39 -8 -27 18 -15 22',1.8),trans([side+19,y-17],e.drift,.96))
 fringe+=fx(group('',fill(tress,'url(#hairlight)'),trans([u+13,arch-28],34,.93)))
 fringe+=fx(weight([[u-24,arch-21],[u+3,arch+1],[u+31,arch-9],[u+55,arch-21]],3.2,hairRim))
 fringe+=line('M'+at([x-35,-114])+'q9 47 31 58M'+at([x-44,-87])+'q1 13 16 26',2.2,'#0d1126')
 fringe+=fx(fill('M-114 -272 Q-11 -368 113 -314Q192 -310 231 -219Q196 -261 163 -253Q78 -302 35 -277Q-31 -305 -114 -272Z','url(#hairlight)'))
 fringe+=fx(line('M-155 -211Q-106 -321 9 -324M-112 -268Q-26 -345 87 -326',2.1,'#d77157',alpha(.67)))
 return {back:fill(crown,midnight,3.1),fringe}
}
export function faceDrawing(expr:Partial<Expression>,id='plate',finish=true){
 const e={...expression,...expr}
 const r=oru(e),p=r.project,f=r.form
 const bone=jawModel(f,r.style)
 const {right:j}=bone
 const a=eyeArt(r,0,e,id)
 r.bridge=nasalSilhouette(r,e.bridge,offset(a.root,-2,5))
 const b=eyeArt(r,1,e,id),eyes=[a,b]
 const m=lips(r,e,id,finish),nose=snub(r,finish?lidStop(r.bridge.edge,span(64,b.upperAt),e.roll):Math.min(...b.top.map(q=>q[1])))
 const ear=auricle(r),earAt=ear.front
 const earTip=ear.lobe
 const cheek=p(f.at(-.221,-.202)),chin=p(f.at(0,f.floor))
 const jaw=offset(p(j.gonion),-25,-12),[cx,cy]=chin
 const right=clip(Math.max(b.corner[0]+14,b.root[0]+20,235),235,263)
 const C=offset([right,-16],-9,-4*e.smile)
 const a1:Pt=[right-14-8*smooth((e.yaw-39)/15)+Math.max(0,e.smile)*3,44]
 const a2:Pt=[Math.max(m.end[0]+11,right-27),98+e.mouth*10]
 const [ex,ey]=earAt
 const shade=at(offset(earTip,4,-1))
 const soft=at(offset(earAt,40,-58))
 const dj=at(jaw)
 const cheekTurn=finish?'C'+at(offset(C,-2.8,14))+' '+at(offset(a1,(a1[0]-a2[0]-7)*.68,-21))+' '+at(a1):'Q'+at([right+2,14-e.smile*9])+' '+at(a1)
 const contour='M'+at([ex-16,-39])+'C'+at([ex-11,-209])+' '+at([right-51,-311])+' '+at([right,-118])+'Q'+at([right+3,-74])+' '+at(C)+cheekTurn+'Q'+at(offset(a2,7,-20))+' '+at(a2)+'C'+at([a2[0]-8,142])+' '+at([cx+34,cy-1])+' '+at([cx,cy])+'C'+at([cx-57,cy+1])+' '+at(offset(jaw,33,30))+' '+dj+'Q'+at(offset(jaw,-49,-28))+' '+shade+'Z'
 const locks=hairline(r,e,earAt,a.corner,right,a.root,b.root)
 const g=goggles(r,e)
 // Reflected light falls away on the near temple. A short shadow under
 // the far lens and a larger one under the near lens join the eye sockets.
 let shading=fill('M'+shade+'L-171 -142L10 -170Q'+at(offset(a.corner,19,-5))+' '+at(offset(a.corner,-7,47))+'C'+at(offset(a.mid,-51,116))+' '+at([cx-41,cy-7])+' '+at([cx-6,cy-2])+'L'+at([cx-180,cy+20])+'L-141 135Z',under,0,ink,alpha(.38))
 shading+=fill('M-140 -134L238 -261L274 -126Q257 -89 224 -104Q195 -105 146 -136Q50 -68 0 -108L-49 -64L-101 -27Z','#67203c',0,ink,alpha(.26))
 shading+=spot(offset(a.mid,3,34),103,'url(#blush)',0,'',64,alpha(.81))
 shading+=spot(offset(b.mid,21,35),46,'url(#blush)',0,'',54,alpha(.66))
 shading+=weight([[right-3,-104],offset(C,-4,1),offset(a1,-3,1),offset(a2,-4,2),[cx+19,cy-10]],6,'#ffd47b')
 shading+=weight([offset(jaw,-27,-37),jaw,offset(jaw,69,45),offset(chin,-7,-5)],5,'#fd7040')
 const profile=fill(contour,'url(#skin)',3.4)
 let face=locks.back+profile+fx(mask(id+'-portrait',contour,shading))
 face+=b.art+a.art
 // Place each freckle using the cheek surface and the lid shelf.
 const freckles=[[-.27,-.13,1.4],[-.234,-.159,2.7],[-.194,-.137,1.7],[-.142,-.168,1.9],[-.111,-.151,1.5],[-.16,-.138,.98],[-.253,-.197,.85],[-.214,-.208,1.55],[-.18,-.178,.91],[-.084,-.139,1.3]]
 for(let i=0;i<freckles.length;i++){
    const [x,y,d]=freckles[i]
    if(e.detail<.85&&d<1.6)continue
    const [sx,sy]=p(f.point(x,y-.014))
    face+=spot([sx,sy],d,'#76213a')
    if(i>2&&i%2===1){
       const [h,k]=p(f.point(-x,y-.018))
       if(h<right-12&&h>nose.point[0]+7)face+=spot([h,k],d*.8,'#993331')
    }
 }
 face+=fx(star(offset(a.mid,-26,30),6,'#ffce68')+spot(offset(a.mid,-16,23),1.6,gloss)+weight([offset(a.mid,-37,49),offset(a.mid,-19,47),offset(a.mid,4,50)],1.84,'#f28957'))
 face+=nose.art+m.body+locks.fringe
 face+=ear.art
 face+=g.art
 return {face,bridge:nose.bridge,nose:nose.point,eye:a.aim,far:b.aim,ear:earAt,earTip,chin,jaw,mouth:m.center,corner:m.start,eyes,lenses:g}
}
