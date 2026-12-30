/** Deterministic vector proof. Count actual drawing bounds before SVG
 * clipping, including far hands, ties, hair, seats and shoes. */
import {Resvg} from '@resvg/resvg-js'
import {writeFileSync} from 'node:fs'
import {shot,photos,bodies,keys,presets} from './poses.mts'
import {lifeSvg} from '../../src/construction/life/drawing.ts'
const path=process.argv[2]!
const start=performance.now()
const rows=[]
let missing=0,broken=0,margin=1
const mode=process.argv[3]??'all'
if(!['cast','all','free','sweep'].includes(mode))throw Error('Use cast, all, free or sweep.')
const methods=['trained','basic','prior'] as const
const free=mode==='free',sweep=mode==='sweep'
for(const [j,p] of keys.entries()){
  for(const actor of ['oru','ama'] as const)for(const body of bodies){
    const aux=presets[p]!.scarf||presets[p]!.seat
    if((mode==='cast'||free&&!aux)&&actor!==body)continue
    const count=sweep?72:free?(aux?28:8):photos(p).length
    for(let i=0;i<count;i++)for(const method of free||sweep?[methods[i%3]!]:methods){
      const k=i+11*j
      const opts=free?{azimuth:-177+(k*63.71)%357,elevation:[-59,-25,29,60,1,49,-45,33][k%8]!}
        :sweep?{azimuth:-180+(k*137.508)%360,elevation:[-60,-48,-24,-11,0,13,27,42,55,60][k%10]!}:{}
      const [W,H]=sweep?([[540,972],[720,904],[768,768],[1112,602],[576,734]] as const)[(j+Math.floor(i/2))%5]!:[720,904]
      const job=shot(actor,p,free||sweep?0:i,{...opts,method,width:W!,height:H!},body)
      const svg=lifeSvg(job)
      if(/NaN|Infinity|undefined|<image|<filter/.test(svg))throw Error('Invalid '+p)
      const r=new Resvg(svg,{font:{loadSystemFonts:false},fitTo:{mode:'width',value:142}})
      const box=r.getBBox()
      if(!box)throw Error('Empty '+p)
      const {x,y,width:w,height:h}=box
      const gap=[x/W!,y/H!,1-(x+w)/W!,1-(y+h)/H!]
      const pad=Math.min(...gap)
      if(pad<0)missing++
      if(process.argv[4]==='raster'){
        const actual=r.render(),pix=actual.pixels
        let hit=0
        for(let n=3;n<pix.length;n+=4)if(pix[n]!>128)hit++
        if(hit<90||hit>actual.width*actual.height*.81)broken++
      }
      rows.push({j,i,actor,body,method,...opts,...(sweep?{W,H}:{}),margin:+pad.toFixed(5),gap:gap.map(q=>+q.toFixed(4))})
      margin=Math.min(margin,pad)
    }
  }
  if(j%8===0)console.log(j,rows.length,'poses',missing,'clipped',margin.toFixed(3))
}
const summary={count:rows.length,clipped:missing,broken,minMargin:margin}
writeFileSync(path,JSON.stringify({summary,rows})+'\n')
console.log('Audit',summary,Math.round((performance.now()-start)/1000),'sec')
if(broken||missing)process.exitCode=1
