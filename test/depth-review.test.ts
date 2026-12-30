import {it,expect} from 'vitest'
import {checkPart} from '../examples/life/below/mask-check.mts'
import {group,rect,shove} from '../examples/life/station/style.mts'

const at={shot:'screen',part:'machine',frame:238}
it('checks the part after nearer surfaces hide it and excludes a glow in a different group',()=>{
  const base=group('casing',rect(0,0,200,310,'@iron'))
  const art=shove(20,90,base+group('dial',rect(10,160,170,45,'@gold')))
  const mark={name:'casing',pixel:[120,271] as [number,number],visible:true}
  const glint=group('light',rect(105,217,30,85,'#fff'))
  expect(()=>checkPart(at,art,mark)).toThrow(/screen.*machine.*238.*casing/)
  expect(()=>checkPart(at,art+glint,mark)).toThrow(/screen.*machine.*238.*casing/)
  expect(()=>checkPart(at,art,{...mark,visible:false})).not.toThrow()
  expect(()=>checkPart(at,art,{...mark,pixel:[120,195]})).not.toThrow()
})

it('rejects a mislabeled narrow strip in place of the actual wall even under a white glint',async()=>{
  const {lockView}=await import('../examples/life/below/lock.mts')
  const {checkWall}=await import('../examples/life/below/mask-check.mts')
  const view=lockView({azimuth:87,elevation:7,pass:'flat'})
  const falseWall=group('casing',rect(958,0,3,1080,'@iron'))
  const glare=group('light',rect(945,0,28,1080,'#fff'))
  expect(()=>checkWall(view,falseWall+glare,at)).toThrow(/screen.*machine.*238.*casing/)
})

it('checks a visible region on the real printed casing in the film before export',async()=>{
  const {portrait}=await import('../examples/life/below/portrait.mts')
  const result=portrait(777,'color',6)
  expect(result.checked).toContain('casing')
},20000)

it('checks the wings after projection by the moving film camera',async()=>{
  const {company}=await import('../examples/life/below/dive.mts')
  const {blue,chick}=company(1301)
  // The approaching wing crosses the projected centre of an exposed hub.
  for(const t of [1381,1385])expect(()=>company(t).blue.paint()).not.toThrow()
  for(const bird of [blue,chick]){
    bird.paint()
    const checked='checked' in bird?bird.checked:[]
    expect(checked).toContain('hub-port')
  }
})

it('publishes a reproducible silent inspection angle with the measured choices for each camera move',async()=>{
  const {belowCommand}=await import('../src/tools/below-cli')
  const {mkdtempSync,readFileSync,rmSync}=await import('node:fs')
  const {tmpdir}=await import('node:os')
  const root=mkdtempSync(tmpdir()+'/orbit-'),out=root+'/angle'
  try{
    await belowCommand('depth',{azimuth:'106',elevation:'9',width:'576',out})
    const data=JSON.parse(readFileSync(out+'/Depth.json','utf8'))
    expect(data.azimuth).toBe(106)
    expect(data.shots.dive.pip).toMatchObject({mode:'solid',frame:1249})
    expect(data.shots.inversion.skyline.mode).toBe('layers')
    expect(data.shots.listen.glass.mode).toBe('flat')
    expect(data.shots.hatch.latch.mode).toBe('solid')
    expect(readFileSync(out+'/hatchling.svg','utf8')).not.toContain('Gradient')
    await expect(belowCommand('depth',{out})).rejects.toThrow(/new output/)
  }finally{rmSync(root,{recursive:true,force:true})}
},30000)

it('keeps the outer gear and both birds on the study page at steep elevations',async()=>{
  const {reviewAngle}=await import('../examples/life/below/review-depth.mts')
  const {raster}=await import('../examples/life/return/drawing.mts')
  function margin(svg:string){
    const {pixels,width,height}=raster(svg,432)
    let edge=Infinity
    for(let i=0;i<width*height;i++){
      if(pixels[i*4+3]!<20)continue
      const x=i%width,y=Math.floor(i/width)
      edge=Math.min(edge,x,y,width-1-x,height-1-y)
    }
    return edge
  }
  for(const [azimuth,elevation] of [[-115,-70],[89,-17],[61,69],[0,0]] as const){
    const views=reviewAngle(azimuth,elevation)
    const padding=views.map(v=>margin(v.flat))
    expect(padding.every(x=>Number.isFinite(x)&&x>=5),String(padding)).toBe(true)
  }
},30000)
