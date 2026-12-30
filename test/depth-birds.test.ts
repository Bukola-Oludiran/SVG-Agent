import {expect,it} from 'vitest'
import {birdStudy} from '../examples/life/below/plumage.mts'
import {raster,validate} from '../examples/life/return/drawing.mts'

it('turns the same skull from one eye through both eyes to the other eye',()=>{
  const angle=(azimuth:number)=>birdStudy('copper',{azimuth,elevation:0,pass:'flat'})
  const side=angle(0),front=angle(-90),reverse=angle(-180)
  const shown=(picture:typeof side)=>Object.entries(picture.hits)
    .filter(([name,count])=>name.startsWith('lens-')&&count>24).map(([name])=>name)
  expect(shown(side)).toEqual(['lens-port'])
  expect(shown(front).sort()).toEqual(['lens-port','lens-starboard'])
  expect(shown(reverse)).toEqual(['lens-starboard'])
  validate(front.svg)
  const {pixels}=raster(front.svg,640)
  expect(pixels[(180*640+320)*4+3]).toBeGreaterThan(245)
})

it('hides the bill behind the skull and keeps the near lens round in a three-quarter view',()=>{
  for(const species of ['pip','copper'] as const){
    const counts=(azimuth:number)=>birdStudy(species,{azimuth,elevation:3,pass:'color'}).hits
    const profile=counts(0),near=counts(-31),back=counts(90)
    expect(profile['upper-bill']).toBeGreaterThan(300)
    expect(back['upper-bill']).toBe(0)
    expect(near['lens-port']).toBeGreaterThan(.9*profile['lens-port']!)
    expect(near['pupil-port']).toBeGreaterThan(100)
    expect(near['crest']).toBeGreaterThan(100)
    expect(near['breast']).toBeGreaterThan(2000)
  }
})

it('keeps both wing pivots on the torso as the camera changes sides',()=>{
  for(const kind of ['pip','copper'] as const){
    const pose=(azimuth:number)=>birdStudy(kind,{azimuth,elevation:4,pass:'color'})
    const a=pose(0),b=pose(180),front=pose(-90)
    expect(a.hits['hub-port']).toBeGreaterThan(500)
    expect(b.hits['hub-port']).toBe(0)
    expect(b.hits['hub-starboard']).toBeGreaterThan(500)
    expect(front.hits['wing-port']).toBeGreaterThan(1200)
    expect(front.hits['wing-starboard']).toBeGreaterThan(1200)
    expect(front.hits['tail']).toBeLessThan(a.hits['tail']!)
    expect(a.svg.match(/data-part="primary"/g)).toHaveLength(kind==='pip'?16:12)
  }
})

it('wraps the standing feet onto the moving seat and clears it on release',async()=>{
  const {firstLook}=await import('../examples/life/below/window.mts')
  const {perched}=await import('../examples/life/below/plumage.mts')
  for(const t of [1066,1081,1109,1134,1146]){
    const pose=firstLook(t),bird=perched(pose)
    bird.feet.forEach((p,i)=>{
      const aim=pose.seat.marks[i]!
      const err=Math.hypot(p[0]-aim[0],p[1]-aim[1])
      if(t===1146)expect(err).toBeGreaterThan(180)
      else expect(err).toBeLessThan(.001)
    })
    expect(bird.print().hits.claw).toBeGreaterThan(32)
  }
})

it('uses both physical birds from the scene camera during the dive',async()=>{
  const {company}=await import('../examples/life/below/dive.mts')
  const {preview}=await import('../examples/life/below/air.mts')
  const scene=company(1301)
  expect(scene.plan.map(p=>[p.id,p.mode])).toEqual([['copper','solid'],['pip','solid']])
  const picture=preview(1301).image(['Middle','Flight'])
  expect(picture.includes('lens-port')).toBe(true)
  expect(picture.includes('data-part="hub-port"')).toBe(true)
  validate(picture)
  expect(company(1301).plan).toEqual(company(1386).plan)
  expect(company(1301).chick.eye).toEqual(scene.chick.eye)
})

it('moves two shutters over a round eye and hides the pupil at the blink',async()=>{
  const {drawBird,still,rig}=await import('../src/construction/clockwork/bird')
  const {orient,world}=await import('../src/construction/clockwork/form')
  for(const kind of ['pip','copper'] as const){
    const sketch=(shut:number)=>drawBird({...rig(kind,{...still,shut}),plot:orient(world)},'flat',470).hits
    const open=sketch(0),mid=sketch(.59),closed=sketch(1)
    expect(mid['pupil-port']).toBeLessThan(open['pupil-port']!)
    expect(mid['pupil-port']).toBeGreaterThan(12)
    expect(closed['pupil-port']).toBe(0)
    expect(closed['lid-port']).toBeGreaterThan(open['pupil-port']!)
    expect(closed['lens-port']).toBeLessThan(.035*open['lens-port']!)
  }
})

function intrusion(pos:Float32Array,x:number,r:number){
  let peak=0
  for(let i=0;i<pos.length;i+=3){
    if(Math.hypot(pos[i]!-x,pos[i+1]!-1)<r)peak=Math.max(peak,Math.abs(pos[i+2]!))
  }
  return peak
}

it.each(['pip','copper'] as const)('routes both sets of %s primary feathers under the brass cover',async kind=>{
  const {rig,still}=await import('../src/construction/clockwork/bird')
  const {flight}=await import('../src/construction/clockwork/wing')
  const [x,r,limit]=kind==='pip'?[10,19.1,30] as const:[6,17.4,34] as const
  for(const phase of [0,1.57,2.93,4.55]){
    const blades=flight({...rig(kind,{...still,phase}),plot:p=>p}).filter(b=>b.id.tag==='primary')
    const peaks=blades.map(({mesh})=>intrusion(mesh.pos,x,r))
    expect(Math.max(...peaks)).toBeLessThanOrEqual(limit)
  }
})

it('reuses the posed birds in the station, the inspection and the closing shot and keeps the shadows flat',async()=>{
  const {preview:find}=await import('../examples/life/below/find.mts')
  const {preview:station}=await import('../examples/life/below/crossing.mts')
  const {preview:finale}=await import('../examples/life/below/finale.mts')
  for(const frame of [station(200),find(350),station(1630),finale(1771)]){
    expect(frame.layers.Flight.includes('hub-port')).toBe(true)
    expect(frame.layers.Shadows.includes('hub-port')).toBe(false)
    validate(frame.image())
  }
  const cast=finale(1771).layers.Shadows
  expect(cast.includes('url(#gem)')).toBe(false)
  expect(cast.includes('two-shadows')).toBe(true)
})

it('seats the tail on a common mounting that disappears behind the breast from the front',()=>{
  for(const kind of ['pip','copper'] as const){
    const tail=(azimuth:number)=>birdStudy(kind,{azimuth,elevation:9,pass:'flat'}).hits
    expect(tail(90)['tail-base']).toBeGreaterThan(100)
    expect(tail(-90)['tail-base']).toBe(0)
  }
})
