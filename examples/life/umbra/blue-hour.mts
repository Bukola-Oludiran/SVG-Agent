/** Midnight in a second bank of cloud. Keep the horizontal bands behind
 * the cast. The brass at the edge belongs to the cabin, not the sky. */
import {type Layers} from '../lantern/stage.mts'
import {cloudDeck,peaks} from '../station/weather.mts'
import {rect,linear,radial,group,shove,repeat,stream,round,oval,star,path,stroke,rotate,
  arc,rim,glint,navy,ice,snow,brass} from '../station/style.mts'

export function pigments(){
  return linear('azureDusk',[[0,'#0a1037'],[.128,'#152958'],[.282,'#184a74'],
    [.53,'#1c9699'],[.67,'#54c9aa'],[.771,'#f1d080'],[.885,'#f08c68'],[1,'#622b5c']],.047,.967)+
    linear('silkCloud',[[0,'#86e4c8'],[.165,'#397da0'],[.47,'#2f477a'],[1,'#15173d']])+
    linear('inCloud',[[0,'#ed9878'],[.256,'#87476f'],[.471,'#542e67'],[1,'#1d153f']])+
    radial('hood',[[0,'#192451'],[.571,'#121634'],[.864,'#24122b'],[1,'#3a1b37']])
}

export function fillSky(layers:Layers,t:number,pan:number){
  layers.Sky=rect(0,-30,1920,1150,'@azureDusk')+oval(513,575,1010,810,'@well',.404)
    +oval(1434,949,1190,497,'@flare',.642)+fields(t,pan)
  const clouds=cloudDeck(t,906,pan*.414,.885,'@silkCloud','#b9ffe8',619)
  const towers=peaks(t,1028,pan*.58,.85,'#193264','#ffe4a6')
  const near=cloudDeck(t,1138,pan,.981,'@inCloud','#ffd985',301,true)
  layers.Distance=group('banks',clouds+towers,'',.64)+near+oval(338,852,622,167,'@mistStrip',.63)
}

function fields(t:number,pan:number){
  const rng=stream(2391)
  return repeat(352,i=>{
    const x=rng()*2391-196+pan*.086,y=rng()**1.347*794-42
    const tone=i%6?ice:glint
    const r=rng()**4*1.75+.72
    const glow=(.27+.58*Math.cos(t*.028+i)**2)*(1-.72*y/806)
    if(i%16)return round(x,y,r,tone,undefined,0,glow)
    return round(x,y,r*24,'@cold',undefined,0,glow*.461)+star(x,y,r*5,snow,glow)
  })
}

export function brassWindow(t:number,pan:number){
  const surround=rim(1164,'@hood',448)+rim(965,navy,86)+rim(966,'@fuselage',66)
    +rim(943,'@goldLeaf',9)+rim(951,navy,5)+rim(954,'@brass',2.3)+rim(983,'@brass',1.23)
    +rim(991,'@brass',4.82)+rim(1004,navy,8)+rim(1012,brass,2.7)+rim(1018,'#784350',3.2)
  const ticks=repeat(120,i=>rotate(i*3,stroke('M0 -959V'+(i%5?-969:-977),glint,i%5?1.311:3.471,.697)))
  const bolts=repeat(24,i=>rotate(i*15+2,shove(0,-977,
    round(0,0,19,brass,navy,3)+round(0,0,12.2,'@gem',navy,2.11)+star(-4,-4,11,snow))))
  const paper=rim(903,ice,1.78,.425)+rim(889,ice,.68,.664)
    +repeat(48,i=>rotate(i*7.5,stroke('M0 -907V-881',glint,1.313,.631)))
  return shove(945+pan,532,surround+ticks+bolts+inlay()+rotate(t*.028,paper),-6)
}

function inlay(){
  const leaf=path('M0 -1051 C11 -1098 82 -1079 103 -1021 C86 -1057 49 -1068 32 -1054 Q11 -1036 0 -1051Z',
    '@lacquer','#ffba79',2)
  const rosette=round(0,-1038,11,brass,navy,2.3)+round(0,-1038,5,'@gem')
  return repeat(30,i=>rotate(12*i,leaf+shove(0,0,leaf,0,-1,1,1)+rosette+
    stroke(arc(1043,1,11),'#d68550',1.94,.741)+stroke(arc(1048,2,10),glint,.87)))
}

export function dust(t:number,pan:number){
  const rng=stream(31279)
  return repeat(64,i=>{
    const v=rng(),x=(rng()*2637+(t*.592+pan*.26)*(1+v))%2637-304
    const y=1328-((rng()*1462+t*.416*(1+v))%1462)+30*Math.sin(t*.026+i)
    const r=1.346+v**3*4.291,glow=.331+.428*Math.cos(i+t*.054)**2
    const halo=round(x,y,r*7,'@flare',undefined,0,glow*.277)
    return halo+round(x,y,r,glint,undefined,0,.562*glow)
  })
}
