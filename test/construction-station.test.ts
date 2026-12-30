import {describe,it,expect} from 'vitest'
import {actors,builds,defaultBuild,handSize,captain,playerFile} from '../src/construction/life/company'
import {handPose} from '../src/construction/handoff/hand'
import {held,onShaft} from '../src/construction/handoff/grip'
import {owners,bind,runner} from '../src/construction/performance/custody'
import {shot as pose} from '../examples/life/poses.mts'
import {act,takeSchema} from '../examples/life/station/score.mts'
import {shot,cuts,photograph} from '../examples/life/station/camera.mts'
import {check} from '../examples/life/station/check.mts'
import {revolution,length} from '../examples/life/station/turn.mts'
import {landed,plan} from '../examples/life/station/exchange.mts'
import {limit,drawing} from '../examples/life/station/drawing.mts'
import {stationCommand,stationPage} from '../src/tools/station-cli'
import {levels,draw} from '../examples/life/station/scene.mts'
import {validate,raster} from '../examples/life/return/drawing.mts'
import {changedAction} from '../src/film/storage/station-retake'
import {interval} from '../examples/life/station/transit.mts'
import {dist} from '../src/construction/space'
import {stationEnd} from '../examples/life/station/leap.mts'
import stationStudy from '../examples/construction/workshop/sena.json'

describe('The Last Passenger',()=>{
  it('casts the captain independently of proportions and preserves the station profile',()=>{
    expect(actors.options).toEqual(['oru','ama','sena'])
    expect(defaultBuild('sena')).toBe('tall')
    expect(builds.safeParse('sena').success).toBe(false)
    for(const frame of builds.options){
      const actor=pose('sena',22,0,{},frame)
      expect(actor.actor).toBe('sena')
      expect(actor.pose).toEqual(pose('oru',22,0,{},frame).pose)
      expect(actor.pose.points.head).toBeDefined()
    }
    const reference=stationStudy.items[0]!.face!
    // The one deliberate correction to the head study eases the
    // cheek-to-jaw transition under the moving shadow.
    const planes=reference.planes
    expect(planes.widths.ramus).toBe(.611)
    expect(captain.portrait[0]).toMatchObject({...reference,
      planes:{...planes,widths:{...planes.widths,ramus:.645}}})
    for(const id of ['cap','visor','left-drop','right-drop']){
      const item=stationStudy.items.find(i=>i.id===id)!
      const mounted=captain.portrait.find(i=>i.id===id)!
      expect(mounted).toMatchObject({type:item.type,mount:{item:'sena'}})
      if(item.type==='patch')expect(mounted).toMatchObject({rails:item.rails})
      if(item.type==='lathe'){
        // The crown terminates at the spindle to close the top in a high view.
        const profile=structuredClone(item.profile!)
        if(item.id==='cap'){
          expect(profile[7]).toEqual([.01,.202])
          profile[7]=[.0001,.202]
        }
        expect(mounted).toMatchObject({profile})
      }
    }
    for(const side of ['left','right'])for(const part of ['drop','stud','hanger','crystal']){
      expect(captain.portrait.find(i=>i.id===side+'-'+part)?.mount?.pin).toBe(side+'-lobe')
    }
    expect(()=>playerFile.parse({...captain,hand:1})).toThrow()
    expect(()=>playerFile.parse({...captain,portrait:captain.portrait.concat(captain.portrait[2]!)})).toThrow()
  })
  it('changes support from the bow to the shaft and retains the physical wrist',()=>{
    const x=plan()
    expect(handPose('sena').size).toBe(handSize('sena'))
    expect(held('sena')).toEqual(onShaft('sena'))
    expect(owners(x).owners).toEqual([{frame:0,actor:'oru',socket:'right'},{frame:248,actor:'sena',socket:'left'}])
    expect(bind(owners(x),x)).toEqual(x)
    expect(()=>runner(x,301)).toThrow()
    for(const [t,share] of [[239,0],[244,.5],[249,1],[260,1]] as const){
      const f=act(t)
      expect(f.holder).toBe(t<249?'oru':'sena')
      expect(f.load.share).toBeCloseTo(share,10)
      expect(f.sena.actor.grip.left.contacts.length).toBe(6)
      expect(f.oru.actor.grip.right.contacts.length).toBe(t<260?3:0)
    }
    const v=check(act(244))
    expect(v.faults).toEqual([])
    expect(v.hits).toEqual([])
    expect(v.contacts).toHaveLength(9)
    expect(v.contacts.every(p=>p.gap<1e-7&&p.slip<1e-7)).toBe(true)
    // A delay lengthens the release motion. It never delays the load
    // transfer or adds support after the fingers have left the key.
    const slow=act(260,{releaseDelay:6})
    expect(slow.load.open).toBeLessThan(1)
    expect(slow.load.state).toBe('unload')
    expect(slow.load.share).toBe(1)
    expect(act(266,{releaseDelay:6}).load.state).toBe('withdraw')
  },30000)
  it('keeps the sweep on the world key after the outgoing wrist loses its grip frame',()=>{
    for(const delay of [0,1,6]){
      const detach=302+delay
      const f=act(detach,{releaseDelay:delay})
      const center=(p:typeof f.oru)=>p.place.world(p.actor.grip.at([0,0,0]))
      expect(dist(center(f.oru),f.key.center)).toBeGreaterThan(5)
      expect(dist(center(f.sena),f.key.center)).toBeLessThan(1e-9)
      const q=interval(detach-1,detach+1,delay)
      expect(q.count).toBe(22)
      expect(q.faults).toEqual([])
    }
  },90000)
  it('brings the beak in from offscreen and keeps the lens moving through the approach',()=>{
    for(const arrivalDelay of [0,4]){
      const frame=(t:number)=>{
        const f=act(t,{arrivalDelay}),{cam,players}=photograph(f)
        const p=f.sena.place,projection=cam.plate(p,[0,cam.aim[1],0])
        const point=(at:typeof f.pip.beak)=>projection.flat(p.local(at))
        expect(players).toContain('pip')
        return {beak:point(f.pip.beak),captain:point(f.sena.eye)}
      }
      const early=frame(586),enter=frame(602),next=frame(603)
      expect(early.beak[0]).toBeLessThan(0)
      expect(enter.beak[0]).toBeGreaterThan(0)
      expect(next.beak[0]).toBeGreaterThan(enter.beak[0])
      expect(Math.hypot(enter.captain[0]-next.captain[0],enter.captain[1]-next.captain[1])).toBeLessThan(10)
    }
  },20000)
  it('loads two feet together and follows the moving glove through the landing and cut',()=>{
    for(const arrivalDelay of [0,4]){
      const at=landed+arrivalDelay
      expect(act(at-1,{arrivalDelay}).pip.contact).toBeUndefined()
      for(const k of [at,at+1,at+2,643,698,780,781,827]){
        const f=act(k,{arrivalDelay})
        expect(f.pip.contact).toBeLessThan(1e-7)
        expect(f.passenger.load).toBeCloseTo(k===at?0:k===at+1?.5:1,7)
        expect(f.passenger.pads).toHaveLength(2)
      }
    }
  },20000)
  it('turns in the same camera over planted footprints',()=>{
    expect(length).toBe(180)
    const sample=[1,8,26,48,77,119,142,174,180].map(k=>revolution(k))
    expect(sample.at(-1)!.yaw-sample[0]!.yaw).toBeCloseTo(360,7)
    for(const {support,slip,lean,p} of sample){
      expect(support).toBeGreaterThan(0)
      expect(slip).toBeLessThan(1e-9)
      expect(lean).toBeGreaterThan(.96)
      expect(p.who).toBe('sena')
    }
  })
  it('keeps poses and order consistent between color, line and silhouette passes',()=>{
    const a=draw(46,{performance:'turn',pass:'lines'},{density:146})
    const b=draw(46,{performance:'turn',pass:'color'},{density:146})
    const c=draw(46,{performance:'turn',pass:'silhouette'},{density:146})
    expect(a.cast[0]!.who).toBe(b.cast[0]!.who)
    expect(a.cam.aim).toEqual(c.cam.aim)
    expect(a.cam.aim).toEqual(b.cam.aim)
    for(const q of [a,b,c]){
      expect(Object.keys(q.layers)).toEqual([...levels])
      expect(q.layers.Front.length).toBeGreaterThan(250)
      validate(q.image())
    }
    expect(new Set([a,b,c].map(q=>q.image())).size).toBe(3)
    validate(draw(105,{},{stage:true}).image())
    validate(draw(877).image())
  },30000)
  it('rasterizes the city when the last tram leaves the close shot',()=>{
    const close=draw(254,{},{stage:true})
    validate(close.image())
    const city=close.image(['City'])
    validate(city)
    expect(raster(city,1920).pixels.length).toBe(1920*1080*4)
    expect(raster(close.image(),3840).pixels.length).toBe(3840*2160*4)
  },30000)
  it('limits retakes to acting and focus changes in both timing directions',()=>{
    const a=takeSchema.parse({}),s=takeSchema.parse({releaseDelay:6}),b=takeSchema.parse({arrivalDelay:4})
    for(const [from,to] of [[a,s],[s,a]] as const){
      expect([240,249,250,311,312,400].map(t=>changedAction(t,from,to))).toEqual([false,false,true,true,false,false])
    }
    for(const [from,to] of [[a,b],[b,a]] as const){
      expect([249,369,370,621,stationEnd,stationEnd+1].map(t=>changedAction(t,from,to)))
        .toEqual([false,false,true,true,true,false])
    }
    expect(changedAction(150,s,b)).toBe(false)
    expect(changedAction(610,b,b)).toBe(false)
    expect(changedAction(260,{...a,performance:'turn'},{...s,performance:'turn'})).toBe(false)
  })
  it('checks frame ranges before drawing or creating directories',async()=>{
    expect(limit({})).toBe(1110)
    expect(limit({performance:'exchange'})).toBe(306)
    expect(limit({performance:'turn'})).toBe(length)
    expect(shot(1110)).toEqual(cuts.at(-1))
    expect(()=>takeSchema.parse({releaseDelay:7})).toThrow()
    expect(()=>takeSchema.parse({arrivalDelay:-1})).toThrow()
    expect(()=>drawing(181,{performance:'turn'})).toThrow()
    expect(()=>drawing(1109.5,{})).toThrow()
    expect(()=>drawing(1,{pass:'flat'})).toThrow()
    expect(()=>stationPage.parse({t:1,take:{},include:['Sky','Sky']})).toThrow()
    await expect(stationCommand('turn',{frame:'32',speed:'8'})).rejects.toThrow()
    await expect(stationCommand('film',{check:'true',out:'.'})).rejects.toThrow()
    const report=await stationCommand('film',{check:'true',frame:'1108'})
    expect(report).toMatchObject({scope:'scenery only',ok:true})
  })
})
