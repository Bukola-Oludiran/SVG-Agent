/** A fixed-camera acting study. Two body passes and a separate long
 * lens on Sena's head use the same stance. The key exchange uses the
 * film's blocking with the scenery and optical effects removed.
 * Stdout is raw RGBA at 1920 by 1080. */
import {once} from 'node:events'
import {pathToFileURL} from 'node:url'
import {existsSync,writeFileSync,readFileSync} from 'node:fs'
import {Resvg} from '@resvg/resvg-js'
import {loadVendoredFont,vendoredFontPath} from '../../../src/type/font-loader.ts'
import {tracking} from '../../../src/construction/travel/course.ts'
import {validate} from '../return/drawing.mts'
import {defs,doc,shove,rect,round,repeat,radial,pt,stroke,rotate,poly} from './style.mts'
import {lookBook} from './camera.mts'
import {printPlayer} from './print.mts'
import {length,revolution} from './turn.mts'
import {act,takeSchema,type Take} from './score.mts'
import {compose} from './scene.mts'

const faceFile='Inter-Bold.ttf'
const face=existsSync(vendoredFontPath(faceFile))?loadVendoredFont(faceFile) as import('opentype.js').Font:undefined
const ink='#181d3a',amber='#ffd892',aqua='#8eede3'
const pages=['#fffdf8','#faead8'] as const
const offset=186
const wideEnd=length+120
export const duration=wideEnd+60
function type(s:string,x:number,y:number,size:number,fill:string,letterSpacing=.08,end=false){
  if(!face)return '<text x="'+x+'" y="'+y+'" font-family="sans-serif" font-size="'+size+'" font-weight="bold" text-anchor="'+(end?'end':'start')+'" fill="'+fill+'">'+s+'</text>'
  const a=end?face.getAdvanceWidth(s,size,{letterSpacing}):0
  return '<path d="'+face.getPath(s,x-a,y,size,{letterSpacing}).toPathData(2)+'" fill="'+fill+'"/>'
}
function column(key:string,left:number,top:number,width:number,height:number,x:number,y:number,scale:number,art:string){
  const ids=new Set(Array.from(art.matchAll(/\bid="([^"]+)"/g),v=>v[1]!))
  const isolated=art.replace(/\bid="([^"]+)"/g,'id="'+key+'-$1"')
    .replace(/url\(#([^)]+)\)/g,(s,id:string)=>ids.has(id)?'url(#'+key+'-'+id+')':s)
  return '<defs><clipPath id="'+key+'">'+rect(left,top,width,height,'white')+'</clipPath></defs>'+
    '<g clip-path="url(#'+key+')">'+shove(x,y,isolated,0,scale)+'</g>'
}
function header(x:number,right:number,k:number,word:string){
  const color=k?'#0b656a':'#ab3936'
  return round(x+39,42,8,color)+type(word,x+65,50,25,color,.137)
    +stroke('M'+pt(x+33,74)+'H'+right,'#75645c',1.3,.42)
}
function circle(x:number,y:number,yaw:number){
  const r=425
  const line=(a:number,b:number,w:number,strength:number)=>stroke('M0 '+(-r+a)+' V'+(-r+b),amber,w,strength)
  return shove(x,y,round(0,0,r,'none',amber,1.6,.434)+round(0,0,r+15,'none',amber,1.17,.54)
    +repeat(120,i=>rotate(i*3,i%10?line(0,9,1.56,.39):line(-14,21,2.26,.692)))
    +rotate(yaw,poly([[-11,-r],[0,-r-19],[11,-r],[0,-r+19]],amber)))
}
function turn(t:number,density?:number){
  const {p,yaw}=revolution(t)
  const cam=lookBook(),view=tracking([0,6.947,0],12,3,38,5.211)
  let out=rect(0,0,467,1080,pages[0])+rect(467,0,467,1080,pages[1])
    +rect(934,0,986,1080,'@deepBlue')+circle(1427,573,yaw)
  for(let i=0;i<2;i++){
    const x=i*467
    const a=printPlayer(p,cam,{pass:i?'color':'lines',weight:i?1.09:1.437,density})
    out+=column('actor'+i,x,78,467,1002,x+233.5-960,0,1,a.art)
      +header(x,x+433,i,i?'COLOR':'LINE')
  }
  const h=printPlayer(p,view,{pass:'color',weight:.914,density})
  out+=column('portrait',934,80,986,1000,1427-960,36,1,h.art)
  out+=type('SENA',978,50,27,amber,.137)+type('STATION CAPTAIN',1103,50,24,aqua,.082)
    +type(String(Math.round(yaw)).padStart(3,'0')+'°',1879,50,28,amber,.06,true)
    +stroke('M978 74H1876',aqua,1.37,.43)
  return out
}
function exchange(t:number,input:Take,detail:boolean,density?:number){
  const f=act(t,input)
  const studyCamera=detail?tracking(f.key.center,34,12,39,5.183):tracking([-7.235,3.901,-1.312],32,5.125,39,18.815)
  let out=rect(0,0,962,1080,pages[0])+rect(960,0,960,1080,pages[1])
  for(let i=0;i<2;i++){
    const x=960*i
    const a=compose(f,{...input,performance:'exchange',pass:i?'color':'lines'},{density,studyCamera,studyWeight:detail?(i?.858:.982):(i?1.248:1.554)})
    const body=a.layers.Rear+a.layers.Front
    out+=column('exchange'+i,x,80,960,876,x-480,-34,1,body)
    out+=header(x,x+924,i,(i?'COLOR':'LINE')+(detail?'   /   GRIP REPLAY':''))
  }
  // The meter reaches 100% before the other glove lets go.
  const b=Math.round(100*f.load.share)
  out+=rect(0,956,1920,124,ink)
    +type('ORU   '+(100-b)+'%',47,1027,29,amber,.057)
    +type(b+'%   SENA',1874,1027,29,aqua,.057,true)
    +type('KEY WEIGHT',874,1003,23,'#fff8e1',.166)
    +rect(286,1027,1348,7,amber)
    +rect(1634-1348*f.load.share,1027,1348*f.load.share,7,aqua)
    +shove(1634-1348*f.load.share,1030,poly([[0,-15],[15,0],[0,15],[-15,0]],'#fffaff',ink,3))
  return out
}
export function page(k:number,input:Take={},density?:number){
  if(!Number.isInteger(k)||k<1||k>duration)throw Error('Choose a study frame from 1 to '+duration)
  const body=k<=length?turn(k,density):exchange(k>wideEnd?220+k-wideEnd:offset+k-length,input,k>wideEnd,density)
  const svg=doc(defs(false)+'<defs>'+radial('deepBlue',[[0,'#479eaa'],[.639,'#1a5774'],[1,'#192342']])+'</defs>'+body)
  validate(svg)
  return new Resvg(svg,{font:{loadSystemFonts:!face}}).render()
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [source,a,b,output,d]=process.argv.slice(2)
  const take=takeSchema.parse(source&&source!=='-'?JSON.parse(readFileSync(source,'utf8')):{})
  const first=Number(a??1),last=Number(b??duration)
  if(first>last||output&&first!==last)throw Error('For PNG output, select one frame')
  for(let k=first;k<=last;k++){
    const result=page(k,take,d?Number(d):undefined)
    if(output)writeFileSync(output,result.asPng(),{flag:'wx'})
    else if(!process.stdout.write(result.pixels))await once(process.stdout,'drain')
    global.gc?.()
    if(k%10===0)console.error(k,'/',last,Math.round(process.memoryUsage().rss/2**20),'MiB')
  }
}
