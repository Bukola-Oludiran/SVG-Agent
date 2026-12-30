import {expect,it} from 'vitest'
import {planDepth,type DepthPart} from '../src/construction/camera-depth'
import {tracking} from '../src/construction/travel/course'
import type {V} from '../src/construction/space'

const camera=(frame:number)=>tracking([0,0,0],0,0,8,8,frame*10)
const shot={shot:'turn',first:1,last:3,width:1920,height:1080,camera}
const edge:V=[1,0,0]
const tick={id:'tick',modes:['flat'] as const,sample:()=>({
  points:[{name:'tip',world:edge,flat:edge}]
})}

it('keeps a printed mark on the same surface throughout a camera roll',()=>{
  const [plan]=planDepth({...shot,parts:[tick]})
  expect(plan).toMatchObject({id:'tick',mode:'flat',error:0})
})

const orbit=(frame:number)=>tracking([0,0,0],frame===2?64:0,0,8,8)
const box={id:'shell',modes:['solid','flat'] as const,sample:()=>({
  points:[{name:'rim',world:[0,0,.18] as V,flat:[0,0,0] as V}]
})}

it('holds construction through one exposed edge and reconsiders it at a cut',()=>{
  const setup={...shot,camera:orbit,parts:[box]}
  expect(planDepth(setup)[0]).toMatchObject({mode:'solid',frame:2,reason:'rim'})
  expect(planDepth({...setup,first:3})[0]?.mode).toBe('flat')
})

it('uses layers for a skyline and keeps a genuine turn solid at the delivery size',()=>{
  const origin:V=[0,0,0]
  const ridges={...box,modes:['solid','layers','flat'] as const,sample:()=>({
    points:[{name:'hill',world:edge,flat:origin,layers:edge}]
  })}
  expect(planDepth({...shot,parts:[ridges]})[0]?.mode).toBe('layers')
  const turning={...ridges,sample:(t:number)=>{
    const world:V=[(t-2)/240,0,0]
    return {points:[{name:'ridge',world,flat:origin,layers:origin}]}
  }}
  const view={...shot,parts:[turning],camera:()=>camera(0)}
  expect(planDepth(view)[0]?.mode).toBe('flat')
  const large={...view,width:3840,height:2160}
  expect(planDepth(large)[0]).toMatchObject({mode:'solid',error:2,frame:1})
})

it('protects contact and changing overlaps even for coincident screen points',()=>{
  const front:V=[0,0,.02],zero:V=[0,0,0]
  const pad={name:'pad',world:front,flat:zero,contact:true}
  const pivot={...box,id:'pin',sample:()=>({points:[pad]})}
  const wing={...box,id:'wing',sample:(t:number)=>({
    points:[{...pad,contact:false,flat:front,world:t===3?[0,0,-.02] as V:front},
      {name:'breast',world:zero,flat:zero}],
    overlaps:[['pad','breast'] as [string,string]]
  })}
  const choices=planDepth({...shot,parts:[pivot,wing]})
  expect(choices[0]).toMatchObject({mode:'solid',reason:'contact pad'})
  expect(choices[1]).toMatchObject({mode:'solid',frame:3,reason:'overlap pad / breast'})
})

it('names the part and frame instead of substituting an unavailable view',()=>{
  const only={...box,modes:['flat'] as const}
  expect(()=>planDepth({...shot,camera:orbit,parts:[only]})).toThrow(/turn.*shell.*2.*rim/)
  const back={...box,sample:()=>({points:[{name:'cover',world:edge,flat:edge,
    normal:[0,0,1] as V}]})}
  const reverse=(frame:number)=>tracking([0,0,0],frame>1?156:0,0,8,8)
  const choices=planDepth({...shot,camera:reverse,parts:[back]})
  expect(choices[0]).toMatchObject({mode:'solid',frame:2,reason:'back of cover'})
})

it('refuses malformed and unregistered parts before choosing a view',()=>{
  const missing={...tick,id:'iris',parent:'absent'}
  const broken={...tick,sample:()=>({points:[{name:'bad',world:[NaN,0,0] as V,flat:edge}]})}
  const plan=(parts:DepthPart[])=>planDepth({...shot,parts})
  expect(()=>plan([tick,tick])).toThrow(/duplicate.*tick/i)
  expect(()=>plan([missing])).toThrow(/iris.*absent/)
  expect(()=>plan([broken])).toThrow(/turn.*tick.*1.*bad/)
  expect(()=>planDepth({...shot,parts:[tick],width:-1})).toThrow(/turn/)
  expect(()=>plan([{...tick,sample:()=>({points:[]})}])).toThrow(/turn.*tick.*1/)
  expect(()=>plan([{...missing,parent:'tick'}, {...tick,parent:'iris'}])).toThrow(/cycle/i)
})

it('rejects a side drawing labelled solid even when a flare covers its missing wall',async()=>{
  const {verifyDrawing}=await import('../src/construction/camera-depth')
  const {raster}=await import('../examples/life/return/drawing.mts')
  const cue={shot:'swing',part:'casing',frame:33}
  const image=(width:number)=>raster('<svg xmlns="http://www.w3.org/2000/svg" width="192" height="108">'
    +'<g data-mode="solid"><rect x="96" y="20" height="60" width="'+width+'"/></g></svg>',192)
  const probe=[{name:'side',pixel:[1100,510] as [number,number],visible:true}]
  const mask=(width:number)=>({silhouette:image(60),parts:{side:image(width)}})
  expect(()=>verifyDrawing(cue,mask(1),probe)).toThrow(/swing.*casing.*33.*side/)
  expect(()=>verifyDrawing(cue,mask(50),probe)).not.toThrow()
  expect(()=>verifyDrawing(cue,mask(50),[{...probe[0]!,visible:false}])).toThrow(/side/)
  expect(()=>verifyDrawing(cue,{silhouette:image(1),parts:{}},probe)).toThrow(/side/)
})

it('blocks a missing camera, bad depth or malformed screen coordinates with the shot, frame and part',()=>{
  const run=(value:unknown)=>planDepth({...shot,parts:[tick],camera:()=>value as ReturnType<typeof camera>})
  for(const value of [undefined,{...camera(1),depth:()=>Infinity},{...camera(1),screen:()=>[1]}]){
    expect(()=>run(value)).toThrow(/turn.*tick.*1.*(camera|point)/)
  }
  const missing:unknown={...tick,sample:()=>({})}
  expect(()=>planDepth({...shot,parts:[missing as DepthPart]})).toThrow(/turn.*tick.*1.*shape/)
})
