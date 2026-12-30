import {describe,expect,it} from 'vitest'
import {type V,X,Y,Z,O,mul,add,dist,dot,length,distance2} from '../src/construction/space'
import {act,clock,limit,takeSchema} from '../examples/life/lantern/score.mts'
import {contact,escape,cuts,shot} from '../examples/life/lantern/shots.mts'
import {braking,free,head,lantern,kilos,anchor} from '../examples/life/lantern/motion.mts'
import {bodyKg,stations} from '../examples/life/lantern/effort.mts'
import {drawing} from '../examples/life/lantern/drawing.mts'
import {inspect,pads,interval} from '../examples/life/lantern/check.mts'
import {balcony,trainPath} from '../examples/life/lantern/sky.mts'
import {angle} from '../examples/life/lantern/camera.mts'
import {epilogue} from '../examples/life/station/scene.mts'
import {raster} from '../examples/life/return/drawing.mts'
import {digest} from '../src/film/storage/model'
import {type SurfaceName} from '../src/construction/handoff/grip'
import {articulate} from '../src/construction/handoff/hand'
import {unit,spin} from '../src/construction/handoff/geometry'
import {closed,cradle,gaps} from '../src/construction/lantern/grip'
import {hanger,movingFloor,suspend} from '../src/construction/lantern/swing'
import {supportPolygon,weightLine} from '../src/construction/lantern/balance'
import {onPlatform,tracking} from '../src/construction/travel/course'
import {lanternPage,lanternCommand} from '../src/tools/lantern-cli'

describe('Hanging loads on a rolling deck',()=>{
  it('makes a rigid transport and projects the same points in both coordinate frames',()=>{
    const a=movingFloor([14,3,-98],[32,-11,-8])
    for(const v of [O,X,Y,Z])expect(dist(a.local(a.world(v)),v)).toBeLessThan(1e-11)
    for(const t of [91,123,151,172,186]){
      const {c,car}=trainPath(t),q=balcony(c,car)
      for(const v of [O,X,Y,Z,[1.19,6.38,1.21] as V]){
        const x=car(88.411+v[0],v[1],-3.083+v[2])
        expect(distance2(q.screen(v),c.screen(x))).toBeLessThan(1e-7)
        expect(q.depth(v)).toBeCloseTo(c.depth(x),8)
      }
    }
    const cam=tracking(O,0,3,10,11)
    expect(()=>onPlatform(cam,O,[X,Y,mul(Z,-1)])).toThrow(/right-handed/)
    expect(()=>onPlatform(cam,O,[X,add(Y,X,.02),Z])).toThrow(/orthonormal/)
    expect(()=>movingFloor(O,[0,0,Infinity])).toThrow(/finite/)
  })
  it('keeps the rod on a sphere. Velocity stays tangent even at a fractional sample',()=>{
    const setup={first:1,last:148,fps:30,substeps:8,gravity:43,length:1.51,drag:.921,
      anchor:(t:number):V=>[.54*t,3,-.18*t]}
    const still=suspend(setup)
    expect(dist(still(78).axis,mul(Y,-1))).toBeLessThan(1e-9)
    const swing=suspend({...setup,velocity:[1,.2,.7]})
    for(const t of [148,1,48.61,76.382,112.128,1.99999,143]){
      const q=swing(t)
      expect(dist(q.end,setup.anchor(t))).toBeCloseTo(setup.length,10)
      expect(dot(q.velocity,q.axis)).toBeCloseTo(0,10)
      const f=hanger(spin([45,3,-9]),q.axis,17)
      expect(Math.abs(f.tilt)).toBeLessThanOrEqual(17+1e-8)
      expect(Math.abs(dot(f.bail.x,f.bail.y))).toBeLessThan(1e-10)
      expect(length(f.cage.z)).toBeCloseTo(1,10)
    }
    expect(length(swing(148).velocity)).toBeLessThan(.4)
    expect(()=>swing(149)).toThrow(/outside/)
    expect(()=>suspend({...setup,length:0})).toThrow()
    expect(()=>suspend({...setup,anchor:()=>[0,NaN,0]})).toThrow()
    expect(()=>hanger(unit,Y,-4)).toThrow(/stops/)
  })
  it('seats the same spindle on actual glove triangles at three hand sizes',()=>{
    const pose={center:[.43,-7,5.23] as V,basis:spin([58,11,-49])}
    for(const who of ['oru','ama','sena'] as const){
      for(const k of [0,.23,.53,.67,.78,.85,1]){
        const hand=articulate(who,cradle(who,pose,k))
        const m=gaps(hand,pose)
        expect(m.map(q=>q.part).sort()).toEqual([...Object.keys(closed),'web','thenar'].sort())
        for(const q of m){
          expect(q.clearance).toBeGreaterThan(-2e-7)
          if(!Object.hasOwn(closed,q.part)){
            expect(q.clearance).toBeGreaterThan(0)
            continue
          }
          if(k>=closed[q.part as SurfaceName]){
            expect(Math.abs(q.clearance)).toBeLessThan(2e-7)
            expect(Math.abs(q.x)).toBeLessThan(.39)
          }
        }
      }
    }
    expect(()=>cradle('oru',pose,1.5)).toThrow(/Close/)
  })
  it('detects lateral slip, a lost pad, and a missing plant',()=>{
    const f=act(548)
    expect(pads(f).received).toHaveLength(6)
    expect(pads(f).errors).toEqual([])
    const b=f.lamp.bar
    const moved=(d:V)=>pads({...f,lamp:{...f.lamp,bar:{...b,center:add(b.center,d,.04)}}})
    expect(moved(b.basis.x).errors.length).toBeGreaterThan(0)
    expect(moved(b.basis.y).errors.length).toBeGreaterThan(0)
    f.oru.actor.left.seat.contacts.pop()
    expect(pads(f).errors).toContain('Finger order')
    expect(()=>supportPolygon(f.oru.marks.feet,p=>add(f.oru.place.world(p),Y,.01))).toThrow(/Unregistered/)
  })
  it('keeps the free fall identical and staggers the deceleration',()=>{
    for(let i=free*8;i<=contact*8;i++){
      const t=i/8,a=lantern(t,'heavy'),b=lantern(t,'light')
      expect(a.bar.center).toEqual(b.bar.center)
      expect(dist(a.center,b.center)).toBeLessThan(1e-9)
      if(t<contact)expect(length(a.force)).toBe(0)
      expect(a.kg).toBeCloseTo(kilos.heavy)
      expect(b.kg).toBeCloseTo(kilos.light)
    }
    for(const k of ['light','heavy'] as const){
      const {time,drop}=braking(k),f=contact+time
      expect(anchor(contact,k)[1]-anchor(f,k)[1]).toBeCloseTo(drop,8)
      expect(Math.abs(lantern(f,k).velocity[1])).toBeLessThan(.04)
    }
    expect(braking('heavy').drop).toBeGreaterThan(3.5*braking('light').drop)
    expect(lantern(escape+2,'heavy').kg).toBeCloseTo(kilos.light)
    expect(lantern(escape+10,'heavy').bar.center[1]).toBeGreaterThan(7)
  })
  it('uses the support edge of the planted foot, with an explicit mass ratio',()=>{
    const initial=stations(act(527))
    const f=act(548),landed=stations(f),light=stations(act(548,'light'))
    const missed=weightLine(f.lamp.deck,landed.support.body,f.lamp.center,kilos.heavy/bodyKg,initial.support.hull)
    expect(missed.margin!*head).toBeLessThan(-.07)
    expect(landed.support.margin!*head).toBeGreaterThan(.05)
    expect(light.support.margin!*head).toBeGreaterThan(.04)
    expect(landed.left.plant).toBe(1)
    expect(light.left.plant).toBe(0)
    expect(stations(act(603)).right.plant).toBe(1)
    const tilt=weightLine(movingFloor(O,[0,0,30]),Y,O,0,[])
    expect(tilt.at[0]).toBeCloseTo(-Math.tan(Math.PI/6))
    expect(tilt.margin).toBeNull()
    expect(()=>weightLine(f.lamp.deck,Y,O,-1,[])).toThrow()
  })
  it('checks the swept grip and planted positions on both sides of contact',()=>{
    for(const k of ['light','heavy'] as const){
      const a=inspect(act(527,k)),b=inspect(act(528,k))
      expect(a.hand.received).toHaveLength(0)
      expect(b.hand.received.map(p=>p.part)).toEqual(['palm'])
      for(const q of [a,b]){
        expect(q.errors).toEqual([])
        expect(q.pivotError).toBeLessThan(.0001)
        expect(q.pixelError).toBeLessThan(.0001)
      }
      expect(interval(a,b).errors).toEqual([])
    }
    expect(angle(545,'aisle').eye[2]).toBeGreaterThan(0)
    expect(angle(545,'wing').eye[2]).toBeLessThan(0)
  },90000)
})

describe('The Weight of a Star',()=>{
  it('binds the two studies to the main action. Rejects invalid combinations',async()=>{
    expect(cuts.length).toBe(15)
    expect(limit({})).toBe(1440)
    expect(shot(1440)[1]).toBe('home')
    expect(limit({performance:'wing'})).toBe(180)
    expect(clock(52,{performance:'aisle'})).toBe(contact)
    expect(()=>takeSchema.parse({load:'light'})).toThrow()
    expect(()=>lanternPage.parse({take:{performance:'wing'},t:181})).toThrow()
    expect(()=>lanternPage.parse({take:{},t:3,include:['Sky','Sky']})).toThrow()
    await expect(lanternCommand('film',{check:'true',other:'bad'})).rejects.toThrow(/Unknown/)
    const result=await lanternCommand('wing',{frame:'58',load:'light',check:'true'})
    expect(result).toMatchObject({ok:true,tick:534,load:'light'})
  },30000)
  it('keeps one set of fin and skin masks when the drawing leaves the glass',()=>{
    for(const t of [escape-9,escape-8,escape-7,escape-6]){
      const frame=drawing(t,{})
      const scene=frame.image()
      for(const key of ['pup-skin','pup-belly']){
        const id='id="'+key+'"'
        expect(scene.split(id)).toHaveLength(2)
        expect(frame.image(['Crystal']).includes(id)).toBe(t<escape-7)
        expect(frame.image(['Flight']).includes(id)).toBe(t>=escape-7)
      }
    }
  },120000)
  it('opens on the exact final image of The Last Passenger',()=>{
    const previous=epilogue(1110)
    const current=drawing(1,{})
    expect(digest(raster(current.image(),640).pixels)).toEqual(digest(raster(previous.image(),640).pixels))
  },30000)
  it('keeps the motion when the camera and pass change',()=>{
    const a=drawing(72,{performance:'aisle',load:'heavy'})
    const b=drawing(72,{performance:'wing',load:'heavy',pass:'flat'})
    expect(a.world).toBe(b.world)
    expect(a.tick).toBe(548)
    expect(a.cast[0]!.density).toBeGreaterThan(400)
    const c=drawing(72,{performance:'aisle',load:'light'})
    expect(c.world).not.toBe(a.world)
    expect(c.state).toBe('loaded')
  },90000)
})
