/** The sunrise is on one bank. The other still has stars. */
import {linear,radial,glow} from '../wind/ink.mts'
export * from '../wind/ink.mts'
export const navy='#16132f',ice='#a3fff1',snow='#fffbdf',coral='#ff704b',butter='#ffd579',amber='#faab44'
export const lapis='#1c3867',enamel='#30c4bf'
export function paint(night:boolean){
  const bank=(a:string,b:string)=>night?b:a
  return '<defs>'+
    linear('firstLight',[[0,bank('#525389','#121038')],[.19,bank('#bc7597','#283985')],[.413,bank('#ffa67c','#357eb1')],
      [.608,bank('#ffdda2','#60cbd4')],[.758,bank('#fed7a1','#bae4d5')],[1,bank('#da6c80','#986cb7')]])+
    linear('fog',[[0,bank('#fffed0','#dfffff'),.05],[.24,bank('#ffd7a3','#acfffa'),.38],[.61,bank('#ee8a94','#62b2da'),.47],[1,bank('#95519a','#425483'),.73]])+
    linear('lightCloud',[[0,bank('#fff9cd','#c2ffff')],[.29,bank('#ffc18d','#87cce4')],[.635,bank('#fb8e85','#7ba3e3')],[1,bank('#bf6586','#6f65b5')]])+
    linear('midCloud',[[0,bank('#fcab82','#88b7dc')],[.36,bank('#ec7d81','#6382c6')],[.93,bank('#914c80','#5a4c96')]])+
    linear('lowCloud',[[0,bank('#d17689','#556cb8')],[.21,bank('#b05786','#464a95')],[1,bank('#452f6e','#1e224e')]])+
    linear('mistStrip',[[0,bank('#ffe3ac','#e0f9fc'),0],[.58,bank('#ffd5a6','#b8f1ff'),.425],[1,bank('#ffd49d','#7db5e0'),0]])+
    linear('china',[[0,'#26426c'],[.16,'#254484'],[.43,'#277886'],[.51,'#50b9b8'],[.55,'#21718b'],[.87,'#1c3967'],[1,'#12244b']],1,.2)+
    linear('dome',[[0,'#263568'],[.17,'#2585a6'],[.326,'#62d8c4'],[.44,'#b6efbf'],[.526,'#50b8ad'],[.596,'#1d7197'],[1,'#14183d']],1,.139)+
    linear('jet',[[0,'#100d2c'],[.326,'#213059'],[.6,'#294578'],[.78,'#1b2b5b'],[1,'#1b1737']],.204,.904)+
    linear('iron',[[0,'#2f2d5a'],[.211,'#505286'],[.486,'#2f5376'],[.515,'#1b3253'],[.614,'#292c51'],[1,'#111437']],.77,.73,0,.08)+
    linear('brass',[[0,'#9b4140'],[.166,'#ed7e39'],[.312,'#ffe68e'],[.395,'#fffabb'],[.473,'#ffc14f'],[.56,'#ce6935'],[.682,'#773041'],[.836,'#ffb744'],[1,'#ffe184']],.812,.864,.045,.04)+
    linear('copper',[[0,'#542139'],[.258,'#be4c36'],[.382,'#fe9b4f'],[.463,'#fed791'],[.517,'#b9483e'],[.79,'#952e4e'],[1,'#3c2140']],1,.181)+
    linear('goldLeaf',[[0,'#fffdc6'],[.299,'#ffcd58'],[.476,'#e86e2c'],[.59,'#fff392'],[.833,'#f69a35'],[1,'#76263b']])+
    linear('litGlass',[[0,'#fffccb'],[.54,'#ffd989'],[.73,'#fe9950'],[1,'#ce4565']])+
    linear('moonGlass',[[0,'#e3ffff'],[.4,'#8efbea'],[.726,'#37bfe3'],[1,'#436bc8']])+
    radial('plasma',[[0,'#ffe097'],[.19,'#fb7c43'],[.41,'#ce3969'],[1,'#1c214d']])+
    radial('gem',[[0,'#ffffdf'],[.181,'#b6fffa'],[.427,'#6dffd9'],[.641,'#13b4c1'],[.867,'#22679c'],[1,'#122554']],.405,.331,.724)+
    radial('pearl',[[0,'#fffabc'],[.33,'#fffff0'],[.86,'#ffd880'],[1,'#fa925b']],.456,.49,.57)+
    radial('skyWell',[[0,'#1d245e'],[.348,'#0b4079'],[.665,'#0a8dad'],[.9,'#24eadc'],[1,'#d3ffdf']])+
    radial('corner',[[0,'#1c102b',0],[.488,'#1c102b',0],[.823,'#200d3c',.107],[1,'#15072b',.326]],.5,.47,.729)+
    glow('blaze','#fff79d')+glow('flare','#ff7840')+glow('cold','#8affff')+glow('rose','#fd99ae')+
    glow('milkVeil','#fff2ca')+glow('well','#2af9ff')+glow('shade','#130e32')+
    linear('pave',[[0,'#305581'],[.207,'#224368'],[.42,'#222c55'],[.684,'#202041'],[1,'#110f2a']])+
    linear('inset',[[0,'#2b7293'],[.46,'#22948f'],[.765,'#216886'],[1,'#1b2a62']],.994,.157)+
    linear('gateFeather',[[0,'#1b244f'],[.38,'#144269'],[.72,'#177a93'],[1,'#36e6ce']],.269,.913)+
    linear('graticule',[[0,'#68deda'],[.16,'#d3ffce'],[.418,'#54bdc5'],[.76,'#167a96'],[1,'#184d74']],.97,.183)+
    linear('class',[[0,'#ffb479',0],[.285,'#ffb479',.192],[.57,'#e77875',.294],[1,'#251447',.175]],.318,.89)+
    linear('waterfall',[[0,'#fdfff1'],[.188,'#abffec'],[.578,'#83dadf',.433],[1,'#9ff6ff',0]])+
    linear('metalEdge',[[0,'#e16c41'],[.33,'#ef9a57'],[.566,'#fff4bb'],[.76,'#fd9b47'],[1,'#923348']],1,0)+
    '</defs>'
}
