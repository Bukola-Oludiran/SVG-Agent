import {expect,it} from 'vitest'
import {drawing} from '../examples/life/farewell/drawing.mts'
import {digest} from '../src/film/storage/model.ts'
import {inspectEyes,facialPose} from '../src/construction/response/acting.ts'
import {interval} from '../examples/life/lantern/check.mts'
import {check} from '../examples/life/farewell/check.mts'
import {perform} from '../examples/life/farewell/stage.mts'
import {exposure} from '../examples/life/farewell/score.mts'

it('places both silent performances on the same five seconds of film',()=>{
  for(const direction of ['doubt','concern'] as const){
    const take={performance:'silent',direction} as const
    expect(exposure(1,take).tick).toBe(421)
    expect(exposure(150,take).tick).toBe(570)
    expect(exposure(1,take).tick).toBe(exposure(421,{}).tick)
    expect(()=>exposure(151,take)).toThrow(/frame/i)
  }
})

it('changes the thought while the lens, partner, wrists, feet and lamp stay put',()=>{
  const read=(direction:'doubt'|'concern')=>perform(99,{performance:'silent',direction})
  const a=read('doubt'),b=read('concern')
  expect(a.camera.at).toEqual(b.camera.at)
  expect(a.camera.aim).toEqual(b.camera.aim)
  expect(a.camera.width).toEqual(b.camera.width)
  expect(a.sun).toEqual(b.sun)
  expect(a.ama.actor.job.pose).toEqual(b.ama.actor.job.pose)
  expect(a.ama.face).toEqual(b.ama.face)
  expect(a.lamp.bar).toEqual(b.lamp.bar)
  expect(a.oru.prints).toEqual(b.oru.prints)
  expect(a.oru.actor.right.seat.wrist).toEqual(b.oru.actor.right.seat.wrist)
  expect(a.oru.actor.left.seat.wrist).toEqual(b.oru.actor.left.seat.wrist)
  expect(a.oru.actor.right.seat.joints).not.toEqual(b.oru.actor.right.seat.joints)
  expect(a.oru.actor.job.pose.points.chest).not.toEqual(b.oru.actor.job.pose.points.chest)
  expect(a.oru.face.focus).not.toEqual(b.oru.face.focus)
  expect(read('doubt').oru.face).toEqual(a.oru.face)
})

it('keeps the free hands apart, boots planted and six glove contacts as the wave falls',()=>{
  for(const row of [1,41,99,150]){
    const pose=perform(row,{performance:'silent'})
    const evidence=check(pose)
    expect(evidence.errors).toEqual([])
    expect(evidence.hand.received).toHaveLength(6)
    expect(evidence.slip).toBeLessThan(1e-7)
    expect(evidence.armError).toBeLessThan(1e-5)
  }
})

it('opens on the complete final drawing recorded for The Weight of a Star',()=>{
  const svg=drawing(1,{}).image()
  expect(digest(svg)).toBe('3e9edcefc6f4c319d16762ca2d032906404cec0619ad794c72c16d89d6dedb1b')
})

it('redraws both actors in detailed color for a blink with unchanged scenery',()=>{
  const also={performance:'silent'} as const
  const a=drawing(20,{...also,direction:'doubt'})
  const b=drawing(20,{...also,direction:'concern'})
  expect(digest(a.layers.Front)).not.toEqual(digest(b.layers.Front))
  expect(a.layers.Rear).toEqual(b.layers.Rear)
  expect(a.layers.Distance).toEqual(b.layers.Distance)
  expect(a.layers.Sky).toEqual(b.layers.Sky)
  expect(a.cast.map(c=>c.who)).toEqual(['ama','oru'])
  expect(a.cast.every(c=>c.triangles>20000)).toBe(true)
  expect(perform(20,{...also,direction:'doubt'}).oru.face.blink).toBe(1)
  expect(perform(20,{...also,direction:'concern'}).oru.face.blink).toBe(0)
},30000)

it('looks level at the other actor when the partner is almost sideways',()=>{
  for(const row of [42,99,149]){
    const {oru,ama}=perform(row,{performance:'silent'})
    const eyes=inspectEyes(oru.actor.v,oru.face)
    expect(Math.abs(oru.eye[1]-ama.eye[1])).toBeLessThan(.15)
    for(const eye of eyes){
      const [x,y]=oru.place.vector(eye.ray)
      expect(Math.abs(y)).toBeLessThan(.09)
      expect(x).toBeLessThan(-.71)
    }
  }
})

it('produces twelve restorable levels and a detailed composite from one silent exposure',()=>{
  const shot=drawing(72,{performance:'silent'})
  const files=new Map<string,Buffer>()
  const {record,raw}=shot.render(640,320,(name,bytes)=>files.set(name,bytes))
  expect(files.size).toBe(12)
  expect(raw.length).toBe(640*360*4)
  expect(record).toMatchObject({view:'signal',tick:492,t:72,width:640,pixel:320,quality:'detailed'})
  expect(shot.png('Front',320).equals(files.get('Front')!)).toBe(true)
  expect(record.layers.Front.png).toBe(digest(files.get('Front')!))
})

it('keeps Ama’s lowering palm clear of Oru’s coat between exposures',()=>{
  const read=(row:number)=>check(perform(row,{performance:'silent'}))
  for(const t of [16,29]){
    const before=read(t-1),after=read(t)
    expect(after.errors).toEqual([])
    expect(interval(before,after).errors.map(s=>s.unresolved)).toEqual([])
  }
},30000)

it('carries both whales over the Zephyr, then cuts to the observation deck',()=>{
  const flight=drawing(61,{})
  expect(flight.part).toBe('flight')
  expect(flight.cast).toEqual([])
  expect(flight.layers.Front.length).toBeGreaterThan(1000)
  const train=drawing(177,{})
  expect(train.part).toBe('descent')
  expect(train.layers.Hoist).toContain('zephyr')
  expect(train.cast).toEqual([])
  expect(train.shared).not.toEqual(flight.shared)
},30000)

it('stages Ama’s interrupted wave above the shoulder while Oru carries the emptied lantern',()=>{
  const {ama,oru,lamp}=perform(351,{})
  const glove=ama.place.world(ama.actor.left.seat.wrist)
  const rest=perform(421,{}).ama
  expect(glove[1]).toBeGreaterThan(ama.eye[1]-.57)
  expect(rest.place.world(rest.actor.left.seat.wrist)[1]).toBeLessThan(glove[1]-.45)
  expect(lamp.kg).toBeCloseTo(.76)
  expect(oru.actor.left.seat.contacts).toHaveLength(6)
  expect(drawing(275,{}).part).toBe('rail')
  expect(drawing(351,{}).part).toBe('wave')
},40000)

it('keeps the cage clear of the sleeve and both palms on the observation deck',()=>{
  for(const t of [219,266,306,319]){
    const report=check(perform(t,{}))
    expect(report.errors).toEqual([])
    expect(report.hand.received.length).toBe(6)
  }
},40000)

it('loses the last point of sunlight in Ama’s glasses as the calf leaves her view',()=>{
  const high=drawing(345,{})
  expect(high.layers.Rear.includes('leaving-light')).toBe(true)
  expect(high.layers.Front).toBe('')
  expect(drawing(405,{}).layers.Rear.includes('leaving-light')).toBe(false)
},30000)

it('lets each sustained look turn the head after the eyes, without moving the wrist',()=>{
  const pair=(t:number)=>[perform(t,{direction:'doubt'}),perform(t,{direction:'concern'})]
  const [away,toward]=pair(528)
  const a=away!.oru,b=toward!.oru
  expect(a.head[0]-b.head[0]).toBeGreaterThan(35)
  expect(a.head[1]-b.head[1]).toBeGreaterThan(9)
  expect(a.actor.right.seat.wrist).toEqual(b.actor.right.seat.wrist)
  expect(a.actor.left.seat.wrist).toEqual(b.actor.left.seat.wrist)
  expect(away!.ama.face).toEqual(toward!.ama.face)
  expect(away!.ama.head).toEqual(toward!.ama.head)
  const [first,second]=pair(421)
  expect(first!.oru.head).toEqual(second!.oru.head)
  expect(first!.oru.face.focus).toEqual(second!.oru.face.focus)
})

it('leaves room for the chin over the high collar at the bottom of the hesitation',()=>{
  const shot=drawing(132,{performance:'silent',direction:'doubt'})
  expect(shot.cast.some(a=>a.who==='oru'&&a.triangles>20000)).toBe(true)
},30000)

it('sends the pair of signals out into the clouds, with empty space before any reply',()=>{
  const chase=drawing(1189,{})
  expect(chase.part).toBe('chase')
  expect(chase.cast).toEqual([])
  expect(chase.layers.Flight).toContain('second-call')
  expect(chase.layers.Flight).toContain('first-call')
  const still=drawing(1266,{})
  expect(still.layers.Flight).toBe('')
  expect(still.layers.Sky).toContain('nightwatch')
},30000)

it('carries the empty lantern through two distinct tips and a recovery without changing hands',()=>{
  const p=(t:number)=>perform(t,{}).lamp
  const a=p(570),b=p(571)
  expect(Math.abs(a.lean-b.lean)).toBeLessThan(.15)
  expect(a.bar.center).toEqual(b.bar.center)
  const raised=[1069,1121].map(p)
  const rest=p(1800)
  expect(rest.bar.center[1]).toBeLessThan(5.68)
  for(const l of raised){
    expect(l.bar.center[1]).toBeGreaterThan(6.85)
    expect(l.bar.center[1]-p(1093).bar.center[1]).toBeGreaterThan(.35)
    expect(l.kg).toEqual(a.kg)
    expect(l.closing).toBe(1)
  }
  expect(raised[0]!.bar.basis).not.toEqual(raised[1]!.bar.basis)
  expect(raised[0]!.axis).toEqual(p(1069).axis)
},30000)

it('routes the loaded forearm around the swinging glass at eye height and overhead',()=>{
  for(const t of [843,1016,1069,1121,1281]){
    const a=check(perform(t,{}))
    expect(a.errors,'at '+t).toEqual([])
    expect(a.hand.received).toHaveLength(6)
    expect(a.armError).toBeLessThan(1e-5)
  }
},60000)

it('lets Ama start to turn away, spot the answer and finish the wave beyond her eye line',()=>{
  const at=(t:number)=>perform(t,{}).ama
  const height=(t:number)=>{
    const a=at(t)
    return a.place.world(a.actor.left.seat.wrist)[1]-a.eye[1]
  }
  expect(at(1382).head[0]).toBeLessThan(at(1280).head[0]-24)
  expect(at(1450).head[1]).toBeLessThan(-7)
  expect(height(1367)).toBeLessThan(-1)
  expect(height(1618)).toBeGreaterThan(.12)
  expect(height(1618)).toBeGreaterThan(height(354)+.39)
  const wrist=(t:number)=>at(t).actor.left.seat.wrist[0]
  expect(Math.abs(wrist(1618)-wrist(1633))).toBeGreaterThan(.22)
  expect(height(1681)).toBeGreaterThan(-.63)
})

it('holds for the two replies in different lenses before cutting to a full wave',()=>{
  const waiting=drawing(1381,{})
  const small=drawing(1417,{})
  const both=drawing(1459,{})
  expect(waiting.part).toBe('reflection')
  expect(waiting.layers.Rear.includes('calf-reply')).toBe(false)
  expect(small.layers.Rear.includes('calf-reply')).toBe(true)
  expect(small.layers.Rear.includes('city-reply')).toBe(false)
  expect(both.layers.Rear.includes('calf-reply')).toBe(true)
  expect(both.layers.Rear.includes('city-reply')).toBe(true)
  expect(both.layers.Front).toBe('')
  expect(drawing(1618,{}).part).toBe('salute')
},90000)

it('starts the last wave clear of the other coat and lets Oru follow the answer',()=>{
  const r=[1590,1591].map(t=>check(perform(t,{})))
  expect(interval(r[0]!,r[1]!).errors.map(s=>s.closest)).toEqual([])
  const pose=perform(1661,{})
  const actor=pose.oru
  const eye=inspectEyes(actor.actor.v,actor.face)[0]!.ray
  expect(actor.place.vector(eye)[1]).toBeGreaterThan(.24)
  expect(actor.head[1]).toBeLessThan(-9)
  expect(facialPose(actor.face).mouth).toBeGreaterThan(.3)
},45000)

it('ties the first glint to the glove and leaves a dark beat between the calls',()=>{
  const at=(t:number)=>drawing(t,{})
  expect(at(825).layers.Flight).toContain('compass-glint')
  expect(at(1070).layers.Flight).toContain('signal-one')
  expect(at(1104).layers.Flight).toBe('')
  expect(at(1123).layers.Flight).toContain('signal-two')
  expect(at(1123).layers.Sky).toContain('blue-hour')
},80000)

it('lights the city in a wave and leaves both whales, the bird and the train travelling together',()=>{
  const first=drawing(1465,{}),last=drawing(1576,{})
  expect(first.part).toBe('answer')
  expect(first.cast).toEqual([])
  expect(last.layers.Hoist).toContain('city-bell')
  expect(last.layers.Front).toContain('calf-bow')
  const end=drawing(1800,{})
  expect(end.part).toBe('together')
  expect(end.layers.Hoist).toContain('night-express')
  expect(end.layers.Deck).toContain('sleeping-city')
  expect(end.layers.Flight).toContain('returning-bird')
  expect(end.layers.Front).toContain('calf-bow')
  expect(end.layers.Rear).toContain('guides')
},40000)

it('holds Ama’s left index clear of Oru’s coat during the reply',()=>{
  for(const t of [760,767,774]){
    const a=check(perform(t,{})),b=check(perform(t+1,{}))
    const gaps=interval(a,b).errors.map(s=>s.closest)
    expect(gaps,'sweep starting at '+t).toEqual([])
    expect(a.errors).toEqual([])
  }
},30000)
