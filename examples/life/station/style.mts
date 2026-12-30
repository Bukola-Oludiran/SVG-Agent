/** Air, midnight enamel and the first light of the morning. */
import {paint,linear,radial,glow} from '../return/palette.mts'
import {metals} from '../wind/metal.mts'
import {featherDefs} from '../wind/bird.mts'
export * from '../return/palette.mts'
export const brass='@brass',coal='#0c0d24',glint='#fff9d6',cell='@prism',gilt='@goldLeaf'
export function defs(night=false){
  const clock=metals().replace(/<(radialGradient|linearGradient) id="(?:gem|well|shade)"[^>]*>[\s\S]*?<\/\1>/g,'')
  return paint(night).replace('</defs>','')+clock+featherDefs()+
    linear('indigo',[[0,'#120e29'],[.315,'#272457'],[.694,'#213771'],[1,'#12243b']],.74,.75)+
    linear('fuselage',[[0,'#8ffff2'],[.046,'#3eb5c1'],[.152,'#17729d'],[.303,'#184983'],[.479,'#1f336e'],[.704,'#171f46'],[.869,'#111535'],[1,'#090c23']])+
    linear('lacquer',[[0,'#60e6e4'],[.115,'#199eac'],[.535,'#0b687b'],[.537,'#154262'],[.843,'#163158'],[1,'#121638']],.49,.965)+
    linear('rafter',[[0,'#5c2344'],[.234,'#bc6042'],[.349,'#712338'],[.62,'#411831'],[1,'#241635']],.89,.19)+
    linear('sunroom',[[0,'#7a304b'],[.235,'#df5651'],[.57,'#ffaa63'],[.76,'#ffe8a3'],[1,'#fff6ac']])+
    linear('prism',[[0,'#fff7b4'],[.3,'#ffda73'],[.589,'#ff9451'],[.706,'#ffc46d'],[.812,'#f8794b'],[1,'#bc3e54']],.4,.934)+
    linear('warmStrip',[[0,'#fffede'],[.184,'#fdb752'],[.316,'#d15432'],[.574,'#ffe57c'],[.708,'#d2693e'],[.925,'#973440'],[1,'#4a1a39']])+
    linear('ramp',[[0,'#ffce77'],[.127,'#f4a851'],[.488,'#ab583e'],[.684,'#f19145'],[1,'#ffe995']],.968,.18)+
    linear('mistLine',[[0,'#abfdfa',0],[.365,'#94ffff',.81],[.57,'#effff3'],[1,'#38add4',0]],1,0)+
    linear('dayLine',[[0,'#fffceb',0],[.45,'#ffe7a3',.48],[.55,'#fffdcc',.874],[1,'#ffffff',0]],1,0)+
    linear('fresh',[[0,'#f5ffff'],[.149,'#82fffb'],[.507,'#13b6c0'],[.511,'#118ab3'],[1,'#223079']],.21,.951)+
    linear('atrium',[[0,'#331a38'],[.333,'#9d3e41'],[.85,'#ffaf61'],[1,'#ffe890']])+
    radial('midnight',[[0,'#363877'],[.39,'#1b2059'],[.82,'#131339'],[1,'#0d1128']])+
    radial('lightEye',[[0,'#ffffff'],[.476,'#fffddc'],[.73,'#fff494'],[1,'#ff9f54']])+
    glow('mint','#5bffe0')+glow('glory','#ff9760')+'</defs>'
}
