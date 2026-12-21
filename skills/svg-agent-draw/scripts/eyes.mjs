// An isolated set of lids, both projections and the measurements behind them.
import {eyePair} from './orbits.mjs'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
const repo=process.env.SVG_AGENT_DIR
const {Resvg}=await import(join(repo,'node_modules/@resvg/resvg-js/index.js'))
const [dir,plan,selected]=process.argv.slice(2)
if(!dir||dir==='--help'){
 console.log('draw.sh eyes NEW_FOLDER [plan.json [actor-id]]')
 process.exit(dir?0:2)
}
const out=resolve(dir)
if(existsSync(out))throw Error('Choose a new folder')
let head={eyeModel:'sphere',planes:{},roundness:.3,expressive:.85,gaze:[.15,.17]}
if(plan){
 const x=JSON.parse(readFileSync(plan,'utf8'))
 const items=(x.items??[x]).filter(item=>(!selected||item.id===selected)&&['head','figure',undefined].includes(item.type))
 if(items.length!==1)throw Error('Select one head or figure with an actor ID')
 head=items[0].type==='figure'?items[0].face??{}:items[0]
}
const variants=[],svg=[]
for(const [i,angle] of [0,35,53,87].entries()){
 for(let j=0;j<4;j++){
  const id='view'+i+'-'+j,blink=[0,0,.55,1][j]
  const result=eyePair({...head,lids:{},blink},{yaw:angle,wire:j===1,id,measure:'vertices'})
  for(const [side,r] of Object.entries(result.reports)){
   if(r.maxRadialError>1e-9||Math.abs(Math.abs(r.viewCosine)-r.axisRatio)>1e-7||blink===1&&r.rimGap>1e-9)throw Error('Check projection '+side+' '+id)
   if(!r.hidden&&blink===1&&result.svg.includes('id="'+id+'-'+side+'-iris"'))throw Error('Iris survives closure')
  }
  variants.push({angle,blink,mode:j===1?'construction':'ink',...result.reports})
  const x=480*i+240-95*Math.sin(angle*Math.PI/180),y=196*j+108
  const tangent=j===1&&angle>0?'<path d="M'+result.bridge.map(p=>p.join(' ')).join('L')+'" fill="none" stroke="#00746e" stroke-width=".33"/>':''
  svg.push('<g transform="translate('+x+' '+y+') scale(7)">'+result.svg+tangent+'</g>')
 }
}
const picture='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 784" width="1920" height="784"><rect width="1920" height="784" fill="#f6c795"/>'+svg.join('')+'</svg>'
const rendered=new Resvg(picture,{font:{loadSystemFonts:false}}).render()
mkdirSync(out,{recursive:true})
writeFileSync(join(out,'eyes.svg'),picture)
writeFileSync(join(out,'eyes.png'),rendered.asPng())
writeFileSync(join(out,'eyes.json'),JSON.stringify({head,variants},null,2))
console.log('Four views. Inspect open, construction, partial and closed rows in '+join(out,'eyes.png'))
