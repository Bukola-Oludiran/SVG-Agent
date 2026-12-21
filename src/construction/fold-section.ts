/** Slice the actual facets at the junction of chest, upper arm and back.
 * At each width we keep the outermost crossing, including a neighbouring
 * surface that covers the web. The fixed-width sampling window is local to
 * the armpit. A crossing on the forearm cannot become a fold of the chest.
 */
import { type Figure, type Side, figurePose } from './pose'
import { axilla } from './axilla'
import { limbSection } from './limb-section'
import type { MeshRecord } from './surface-ink'
import { type V, add, sub, mul, mix, dot, cross, norm, length, perpendicular, lerp } from './space'

type Host = 'axilla' | 'trunk' | 'limb' | 'capsule' | 'deltoid' | 'girdle' | 'sleeve'
type Cut = { a: V; b: V; host: Host }
type Hit = { x: number; y: number; world: V; host: Host; beneath?: number }

// Slice one triangle along its edges. A vertex on the plane belongs to
// the positive half. This also handles two vertices on the cutting plane.
function intersections(p: V[], faces: number[][], host: Host, limit: number, out: Cut[]) {
  for (const tri of faces) {
    const [i, j, k] = tri as [number,number,number]
    if (i >= limit || j >= limit || k >= limit) continue
    const a = p[i]!, b = p[j]!, c = p[k]!
    const x = a[2] < 0, y = b[2] < 0, z = c[2] < 0
    if (x === y && y === z) continue
    const crossAt = (u: V, v: V) => mix(u, v, u[2] / (u[2] - v[2]))
    const s = x === y ? crossAt(c,a) : crossAt(a,b)
    const e = y === z ? crossAt(c,a) : crossAt(b,c)
    if (Math.abs(s[0] - e[0]) > 1e-10) out.push({ a:s, b:e, host })
  }
}

export function readFoldSections(figure: Figure, meshes: MeshRecord[], side: Side, stations: number[], sleeves: ReadonlySet<string>) {
  if (side !== 'left' && side !== 'right') throw Error('Choose the left or right arm.')
  if (!stations.length || stations.length > 24 ||
       stations.some(t => !Number.isFinite(t) || t < .25 || t > .75))
    throw Error('Choose 1 to 24 stations from 0.25 to 0.75, from chest toward arm.')
  const pose = figurePose(figure)
  if (!pose.cervical) throw Error('Use a figure with a neck, physique or raised arm.')
  const seg = limbSection(pose,side,true)
  const join = axilla(pose,side,seg)
  const prefix = side + '-arm-'
  const names = new Map<string,Host>([['trunk','trunk'],[side+'-girdle','girdle'],
    [prefix+'axilla','axilla'], [prefix+'limb','limb'], [prefix+'capsule','capsule'], [prefix+'deltoid','deltoid']])
  const local = meshes.flatMap(m => {
    if (sleeves.has(m.part.owner)) return [{m,host:'sleeve' as const}]
    if (m.part.owner !== figure.id) return []
    const host = names.get(m.key.slice(figure.id.length+1))
    return host ? [{m,host}] : []
  })
  const web = local.find(row => row.host === 'axilla')?.m
  const dressed = sleeves.size > 0
  const context = {actor:figure.id, side, elevation:join.elevation, sleeve:dressed, units:'world'}
  if (!web) return {...context, state:'closed' as const, cuts:[] as FoldCut[]}
  const {world,vector,size} = web.part
  const radius = .224 * join.s.build
  // Keep the plane fixed in the body frame even when a fitted gusset
  // covers the join. A cloth-based plane would slide during comparison.
  const stationary = join.sideLine
  function take(at: number): FoldCut {
    const origin = stationary(at)
    const run = sub(stationary(at+.015), stationary(at-.015))
    const axis = length(run) > 1e-8 ? norm(run) : seg.upper
    // X increases from the chest side to the back side. Y points out
    // of the hollow. No screen axes enter this calculation.
    const across = perpendicular(axis,mul(join.front,-1))
    const radial = cross(axis,across)
    const outside = dot(radial,sub(origin,join.at(at,.5))) >= 0 ? radial : mul(radial,-1)
    const ref = {
      at, origin:world(origin), axis:norm(vector(axis)), across:norm(vector(across)), outside:norm(vector(outside))
    }
    const line: Cut[] = []
    for (const {m,host} of local) {
      const verts = m.vertices.map((p):V => {
        if (host === 'sleeve') {
          // A bound sleeve has a frame of its own. Convert through world
          // space before testing its cap against this plane.
          const r = sub(m.part.world(p),ref.origin)
          return [dot(r,ref.across)/size, dot(r,ref.outside)/size, dot(r,ref.axis)/size]
        }
        const r = sub(p,origin)
        return [dot(r,across), dot(r,outside), dot(r,axis)]
      })
      const limit = host === 'limb' ? seg.skin[0]!.length * seg.thighOrArm.length : verts.length
      // Do not count a turned-back cuff as the shoulder. Restrict cloth
      // to the cap and the part within one upper arm length of the socket.
      const faces = host !== 'sleeve' ? m.triangles : (() => {
        const radius = size*length(sub(seg.root,seg.joint))
        const pivot = world(seg.root)
        const inside = m.vertices.map(p=>length(sub(m.part.world(p),pivot))<=radius)
        return m.triangles.filter(f=>f.every(i=>inside[i]))
      })()
      intersections(verts,faces,host,limit,line)
    }
    // Keep a contiguous run across the web. Stop where that web ends.
    // Sampling beyond it can jump to the far side of the rib cage.
    const hits: (Hit|undefined)[] = []
    for (let i=0; i<=96; i++) {
      const x = radius * (i-48)/48
      let host: Host = 'axilla', high = -Infinity, under = -Infinity
      for (const seg of line) {
        const {a,b} = seg
        const t = (x-a[0])/(b[0]-a[0])
        if (t < -1e-8 || t > 1+1e-8) continue
        const y = lerp(a[1],b[1],t)
        if (seg.host === 'axilla' && y > under) under = y
        if (y > high) { high = y; host = seg.host }
      }
      hits.push(Number.isFinite(under) ? {
        x:x*size, y:high*size, host, world:world(add(add(origin,across,x),outside,high)),
        ...(host === 'axilla' ? {} : {beneath:under*size}),
      } : undefined)
    }
    let lo=48, hi=48
    if (!hits[lo]) return {...ref,state:'covered',samples:[]}
    while (lo>0 && hits[lo-1]) lo--
    while (hi<96 && hits[hi+1]) hi++
    const samples = hits.slice(lo,hi+1) as Hit[]
    const center = 48-lo
    if (center < 8 || hi-48 < 8) return {...ref,state:'covered',samples}
    const peak = (a:number,b:number) => {
      let k = a
      for (let i=a+1;i<=b;i++) if (samples[i]!.y > samples[k]!.y) k=i
      return k
    }
    const fi = peak(0,center-1), bi = peak(center+1,samples.length-1)
    const f = samples[fi]!, b = samples[bi]!
    const covered = f.host !== 'axilla' || b.host !== 'axilla'
    if (covered || fi===0 || bi===samples.length-1)
      return {...ref, state:covered?'covered':'smooth', samples}
    let vi = fi
    for (let i=fi+1;i<bi;i++) if (samples[i]!.y < samples[vi]!.y) vi=i
    const v = samples[vi]!
    // No artificial valley if either bank is indistinguishable from it.
    if (Math.min(f.y,b.y)-v.y < .003*size*join.s.build || bi-fi < 8)
      return {...ref,state:'smooth',samples}
    const width = b.x-f.x
    const height = lerp(f.y,b.y,(v.x-f.x)/width)
    return {...ref, state:'open', samples,
      folds:{front:fi,hollow:vi,back:bi,span:width,depth:height-v.y}}
  }
  return {...context, state:'sampled' as const, cuts:stations.map(take)}
}

type FoldCut = {
  at: number; origin: V; axis: V; across: V; outside: V
  state: 'open'|'smooth'|'covered'; samples: Hit[]
  folds?: {front:number; hollow:number; back:number; span:number; depth:number}
}
export type FoldSections = ReturnType<typeof readFoldSections>
