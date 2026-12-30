/** Read pose measurements at every exposure. The player consumes the
 * projected marks. The worker reconstructs vectors from the actual rig. */
import {writeFileSync} from 'node:fs'
import {type V,dot,add} from '../../../src/construction/space.ts'
import {act,frames} from './score.mts'
import {framing} from './scene.mts'
const short=(v:number)=>Math.round(v*1000)/1000
const where=(v:number)=>Math.round(v*10)/10
function read(t:number){
  const f=framing(t)
  const q=act(t,{azimuth:f.azimuth,elevation:f.elevation})
  const pt=(p:V)=>[where(f.px+100*f.scale*dot(f.view.x,p)),where(f.py-100*f.scale*dot(f.view.y,p))]
  const {drive:d,grip:g,support:s}=q
  const contacts=(side:'left'|'right')=>g[side].contacts.map(c=>[...pt(g.at(c.point)),short(c.load)])
  const boots=(side:'left'|'right')=>(['heel','toe'] as const).map(k=>[...pt(q.stance.feet[side][k]),short(s[side][k])])
  return {t,lens:f.lens,key:pt(g.center),mass:pt(s.mass),support:pt(s.center),
    left:contacts('left'),right:contacts('right'),heel:[...boots('left'),...boots('right')],
    wrist:pt(g.right.wrist),lever:pt(add(g.center,g.basis.x,.658)),
    angle:short(d.angle),total:short(d.drum),teeth:d.teeth,insertion:short(d.bearing),
    brace:short(s.rest),pressure:short(d.resistance),swing:short(d.swing),
    foot:[short(s.left.weight),short(s.right.weight)],seat:short(s.sit),
    tool:[short(g.left.load),short(g.right.load)]}
}
export type Row=ReturnType<typeof read>
const to=process.argv[2]
if(!to)throw Error('Choose an output JSON file.')
const data=Array.from({length:frames},(_,i)=>read(i+1))
writeFileSync(to,JSON.stringify(data)+'\n',{flag:'wx'})
