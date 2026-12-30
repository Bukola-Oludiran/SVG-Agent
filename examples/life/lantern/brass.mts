import {type V,sub} from '../../../src/construction/space.ts'
import {reverse} from '../../../src/construction/handoff/geometry.ts'
import {hardware,shell} from '../../../src/construction/lantern/hardware.ts'
import type {Lamp} from './motion.mts'
import type {Player} from '../station/company.mts'

export function stirrup(p:Player,l:Lamp){
  const pads=p.actor.left.seat.contacts.map(k=>({
    point:reverse(l.bail,sub(p.place.world(k.point),l.bar.center))
  }))
  return hardware(pads,v=>p.place.local(l.atBail(v)))
}
export const volume=(p:Player,l:Lamp)=>shell((v:V)=>p.place.local(l.atCage(v)))
