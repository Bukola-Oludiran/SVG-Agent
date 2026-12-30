/** The fledgling has a smaller beak than Pip, a folded crest and a green escapement. */
import {path,stroke,oval,rim,round,radial,linear,rotate,repeat,arc,shove,star,
  glint,ice,navy,glow,snow,group} from '../station/style.mts'
import {jewel,pin,gold,wheel} from '../wind/metal.mts'

const rose='@sunset12',china='@pearl12',deep='#511c40',umber='#8b2b3d'
export const lacquer=()=>linear('sunset12',[[0,'#fff0a8'],[.12,'#ffad5e'],[.28,'#fb6651'],[.43,'#d63550'],
  [.501,'#a72c4d'],[.56,'#741c42'],[.78,'#471946'],[1,'#211439']],.33,1)
  +radial('pearl12',[[0,'#ffffe9'],[.4,'#fff2c0'],[.68,'#ffd38e'],[.77,'#ffaf73'],[.96,'#d04c52'],[1,deep]],.234,.344,.813)
  +radial('glass12',[[0,'#411849'],[.574,'#152250'],[.694,'#107690'],[.83,'#41e1cf'],[1,'#f7ffbb']],.478,.39,.609)
  +linear('vane12',[[0,'#ffed92'],[.19,'#f9884e'],[.468,'#cb3450'],[.5,'#852551'],[.851,'#6b2049'],[1,'#211138']],.162,.868)
  +glow('amber12','#ff7551')

export function vane(i:number,far:boolean){
  const tip=i%3===0?'@fresh':'@brass'
  const flight=path('M0 0Q21 -22 44 -13C57 -8 72 -8 89 -12Q70 6 41 8Q14 13 0 0Z',
    far?'@collar':'@vane12',navy,1.24)
    +path('M29 3Q56 4 86 -10Q67 8 23 9Z',deep)
    +path('M31 -12C49 -11 57 -3 82 -10Q59 1 38 -5L47 -6Z',tip)
    +stroke('M7 -1Q49 5 77 -5',glint,.76,.78)
    +oval(44,4,2.84,1.25,glint)+oval(51,2.76,1.69,.824,glint)
  return flight+pin(13,-2,2.617,!!(i%3),i*37)
}

function bill(gape:number){
  const jaw=shove(-26,7,path('M0 -5L-37 1 Q-17 8 2 5Z',rose,navy,1.077)
    +stroke('M-31 2L-3 4',gold,.728),-12*gape)
  const edge=path('M-66 8Q-52 -3 -30 -2L-21 4L-28 9Z','@brass',navy,1.044)
    +path('M-64 7L-30 3L-21 5L-28 8Z',deep)
    +stroke('M-54 4Q-46 .1 -31 -.4',glint,.764)
  return jaw+edge
}

const plumage=path('M-29 -10Q-26 -25 -7 -29Q2 -31 18 -29L14 -33Q23 -31 28 -27Q41 -28 48 -36Q45 -24 39 -18L44 -22Q41 -13 35 -10Q36 9 25 13Q21 31 0 29Q-24 23 -27 12Q-35 10 -29 -10Z',rose,navy,1.339)
  +path('M-28 10Q-21 18 11 7Q22 5 34 -5Q28 6 19 13L25 12Q13 30 0 29Q-17 28 -28 10Z',china)
  +path('M-31 2Q-12 -1 16 -6Q27 -9 35 -17Q35 -2 19 4L25 5Q10 15 -14 13Z',navy)
  +path('M-4 9C13 5 21 2 38 -14Q34 -3 17 7L30 4Q18 15 2 16L6 13Z','@brass',navy,.731)
  +path('M-28 -8Q-25 -30 10 -27Q27 -24 44 -33Q36 -21 5 -22Q-12 -24 -28 -8Z',glint)
  +path('M-10 -19Q18 -20 29 -21Q14 -16 9 -15L15 -15Q6 -10 -10 -12Z',gold)
  +repeat(6,i=>oval(8+i*3.624,-2-i*1.646,1.17-i*.083,.86,ice))
  +stroke('M-11 21Q7 29 23 17',glint,.946)+pin(18,8,2.14,true)

function iris(t:number,blink:number,look:number){
  const pupil=round(0,0,13.421,'@glass12')+round(-1.5+look,.06,10.67,'#131532')
    +stroke(arc(11.625,101,213),'#5effdb',.939)
    +shove(look*.71+Math.sin(t*.058),0,round(-5.8,-4.74,3.716,snow)+round(-1.91,-8,1.362,snow)
      +round(4.83,6.713,1.81,ice)+star(-6,-4,6.63,glint,.82))
  const ring=round(0,0,16.362,navy)+round(0,0,15.5,gold,deep,.72)+rim(14.4,glint,.54)
  const shut=path('M-13 -2Q0 2 13 -2Q4 6 -13 -2Z',navy)
  return ring+round(0,0,13.68,rose,navy,.95)+group('',shut,'',blink)
    +shove(0,0,pupil,0,1,1-blink**5,1-.973*blink)+stroke(arc(15.3,-82,11),snow,.843)
}

export function crown(t:number,face:{shut:number,look:number,gape:number}){
  return bill(face.gape)+plumage+shove(-12,-1,iris(t,face.shut,face.look))
}

export function dial(t:number){
  const pinion=wheel(15.312,17,5,-t*1.815,gold,navy,.873)
  return round(0,0,17.61,deep,navy,.86)+rim(16.87,'@edge',1.42)+pinion+round(0,0,9.23,navy)
    +jewel(0,0,7.62,.956)+rotate(t*2.12,star(0,-4,4.91,glint))+stroke(arc(8.21,-74,19),ice,.896)
}

export function down(){
  return path('M-38 -9C-26 -37 11 -36 36 -11Q47 8 27 25C-2 48 -45 29 -38 -9Z',rose,navy,1.38)
    +path('M-35 -15Q-40 6 3 -8Q-4 11 22 29C-11 45 -52 14 -35 -15Z',china,deep,.674)
    +stroke('M-35 -7C-39 8 -24 19 -17 22',glint,1.63)
    +repeat(3,i=>repeat(3,j=>shove(-28+6.511*i+5*j,2+i*6.02+j*1.413,
      path('M-2 -1Q0 1 3 -1Q2 4 -2 -1Z',umber,undefined,0,.68))))
    +path('M-37 -16Q-20 7 31 -12Q11 6 -14 2L-10 4L-24 2L-21 7Q-32 2 -37 -16Z','@lacquer',navy,1.088)
    +stroke('M-30 -6Q-8 9 27 -8',ice,.84)
}
