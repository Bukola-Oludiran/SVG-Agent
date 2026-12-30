import {jewel} from '../wind/metal.mts'
import {path,stroke,shove,glint,navy,repeat,round,linear,group,stream,mask,
  star,ice,oval,rect,rim,rotate} from '../station/style.mts'
import {ease} from '../station/company.mts'

export function ivory(){
  return linear('lace11',[[0,'#ef9b62'],[.071,'#ffdd8c'],[.235,'#ffedab'],[.498,'#fff3bd'],
    [.727,'#ffbd75'],[.926,'#ee6853'],[1,'#642543']],0,.818,0,.073)
}

function edge(t:number,y:number){
  const bed=rect(-125,-27,2654,54,'@warmStrip',navy,6)
    +rect(-126,-10,2656,30,'@lacquer',navy,4)+rect(-125,3,2654,2,ice)
  const bolts=repeat(16,i=>jewel(((i*161.3+26*t)%2580.8)-119,4.71,14,.836))
  return shove(-165,y,bed+bolts)
}

function hours(d:number){
  const scroll=532-9.314*(1800-d)
  const hour=repeat(72,i=>rotate(i*5,stroke('M0 -352V'+(i%3?-362:-375),'#c7493a',2.4)
    +(i%3?'':star(0,-387,i%6?6:12,'#a44027'))))
  const clock=rim(318,'#c56232',1.754)+rim(340,'#913534',4)+rim(347,'#742537',1.34)
    +hour+rim(404,'#ce6337',3.37)
  return shove(scroll,367,clock,0,.868,.262)
}

function grain(t:number){
  const r=stream(261)
  return group('enamel',repeat(125,i=>{
    const x=(r()*2682+19.7*t)%2682-313
    const y=819*r()+56
    const s=r()**3
    const long=1.55+163*s
    return oval(x,y,long,1.73*s+.45,i%7?glint:'#e57352',.264+.21*r())
  }))
}

function line(){
  const light=rect(-50,31,2361,16,'@dayLine')+rect(-50,60,2361,2,'#c94a32')
    +rect(-50,75,2361,2,glint)
  const marks=repeat(61,i=>stroke('M'+(i*39-110)+' 61v'+(i%4?10:24),'#b14131',2.73))
  return light+marks
}

export function causeway(t:number){
  const u=ease(t,1692,1813)
  const art=path('M-856 0H2600V1342H-856Z','@lace11')+hours(t)+grain(t)
  const lower=rect(-400,791,2900,527,'@fuselage')+rect(-400,851,2793,23,'@goldLeaf')
  const linework=shove(-174,0,line())+shove(-174,786,line(),0,1,1,-1)
  const trim=lower+linework+edge(t,786)+edge(t,0)
  const flare=round(484,303,1241,'@blaze',undefined,0,.491)
  return shove(0,428+8*u,art+flare+rays(t)+trim,-6)
}

function rays(t:number){
  const edge=repeat(6,i=>shove((i*437+13*t)%2622-521,0,
    stroke('M0 0Q129 207 421 20','#993951',2.7)+star(172,71,18,'#bc6230')))
  const dusk=repeat(7,i=>shove((i*416+6*t)%2912-660,774,
    path('M-24 0Q210 -309 532 20Z','#ae3050',undefined,0,.33)
    +stroke('M-14 -20Q179 -326 590 0',glint,4)))
  return group('filigree',edge+dusk,'',.369)
}

export function onGlass(t:number,art:string){
  const y=429+8*ease(t,1692,1813)
  return mask('on-opal','M-5 '+(y+32)+'l1945 -204v732l-1945 204Z',art)
}
