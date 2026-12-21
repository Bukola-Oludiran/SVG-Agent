/** Reproduce the geometric sweeps for the bell and dispatch tube.
 * node --import tsx examples/construction/corrections/contact.mts > contact.json
 * No camera or geometry changes are made to the source drawings. */
import assert from 'node:assert/strict'
import { example, prepareDrawing } from '../../../src/construction/index.ts'
import { handStyle, handSkeleton } from '../../../src/construction/extremities.ts'
import { face, Visibility } from '../../../src/construction/visibility.ts'
import { type V, type P, mix, sub, dot, dist, clamp, sample } from '../../../src/construction/space.ts'

const distanceToSegment = (p: V, a: V, b: V) => {
  const d = sub(b, a)
  return dist(p, mix(a, b, clamp(dot(sub(p, a), d) / dot(d, d))))
}
function grips() {
  const radii = sample(42, (t) => Number((0.055 + t * 0.105).toFixed(5)))
  const cups = [0, 0.3, 0.85, 1],
    nailTurns = [undefined, -75, 17, 85]
  let count = 0,
    maximumGap = 0,
    shortestAxes = Infinity,
    maxBoneChange = 0
  for (const small of [true, false])
    for (const side of ['right', 'left'])
      for (const cup of cups)
        for (const thumbRoll of nailTurns) {
          const open = handSkeleton(handStyle.parse({ side, cup, thumbRoll }), undefined, small)
          for (const radius of radii) {
            const h = handStyle.parse({ side, cup, thumbRoll, grasp: { radius } })
            const { pads, fingers, thumb } = handSkeleton(h, undefined, small)
            count++
            assert.equal(pads.length, 5)
            for (const pad of pads) maximumGap = Math.max(maximumGap, Math.abs(pad.clearance))
            const lengths = (chain: V[], previous: V[]) => {
              for (let i = 1; i < chain.length; i++)
                maxBoneChange = Math.max(
                  maxBoneChange,
                  Math.abs(dist(chain[i - 1]!, chain[i]!) - dist(previous[i - 1]!, previous[i]!)),
                )
            }
            lengths([thumb.root, ...thumb.joints], [open.thumb.root, ...open.thumb.joints])
            const [a, b, c] = thumb.joints as [V, V, V]
            const points = [...sample(25, (t) => mix(a, b, t)), ...sample(25, (t) => mix(b, c, t))]
            for (const [i, part] of fingers.entries()) {
              lengths(part.joints, open.fingers[i]!.joints)
              for (let k = 1; k < part.joints.length; k++)
                for (const q of points)
                  shortestAxes = Math.min(
                    shortestAxes,
                    distanceToSegment(q, part.joints[k - 1]!, part.joints[k]!),
                  )
            }
          }
        }
  assert.ok(maximumGap < 1e-6 && maxBoneChange < 1e-12 && shortestAxes > 0.117)
  return {
    count,
    radii,
    cups,
    nailTurns: nailTurns.map((n) => n ?? 'default'),
    maximumGap,
    maxBoneChange,
    shortestAxes,
    units: 'hand lengths',
    method:
      'Five pad surfaces to a straight circular cylinder. Thumb axis samples to the finger bones are a separate check for crossed digits. Both hands, figure and standalone geometry.',
  }
}

const area = (q: P[]) =>
  Math.abs(q.reduce((s, [x, y], i) => s + x * q[(i + 1) % q.length]![1] - y * q[(i + 1) % q.length]![0], 0)) /
  2
function sleeves() {
  const p = example('carry').plan
  const bends = [0, 15, 29, 42, 65, 84, 90, 96, 105, 118, 130, 141, 155],
    azimuths = [-76, 20, 74, 123, 174, 205]
  const size = 1600
  let maxPixels = 0,
    count = 0
  for (const bend of bends)
    for (const azimuth of azimuths) {
      const actor = {
        ...p.items[0],
        faceDetail: 'compact',
        face: {},
        leftArm: { bend, spread: 33, swivel: -23, pronation: 91 },
        rightArm: { bend, spread: 32, swivel: -25, pronation: 101 },
      }
      const { board: b } = prepareDrawing({
        size,
        items: [actor, ...p.items.filter((i) => i.id.endsWith('uniform'))],
        layers: ['ink'],
        camera: { ...p.camera, azimuth },
      })
      const at = (id: string, k: string) => (b.report.controls[id]![k] as { world: V }).world
      const all = [...b.faces]
      // Add two masks only to the visibility query. The viewer can see
      // skin through an open cuff. That is different from a torn sleeve.
      for (const id of ['left-uniform', 'right-uniform']) {
        const cells = all.filter((f) => f.id === id + '-cloth')
        // Second vertex at the end of each final quad's second triangle.
        const ring = cells
          .slice(-72)
          .filter((_, i) => i % 2)
          .map((f) => f.tri[2])
        const axis = at(id, 'anchor-b')
        assert.equal(ring.length, 36)
        for (let k = 0; k < ring.length; k++) {
          const a = ring[k]!,
            e = ring[(k + 1) % ring.length]!
          const w = b.cam.atDepth(a.p, a.depth)
          if (k % 9 === 0) assert.ok(dist(w, at(id, 'hem-' + k / 9)) < 1e-6)
          const f = face(
            b.cam,
            axis,
            w,
            b.cam.atDepth(e.p, e.depth),
            [b.cam.project(axis), a, e],
            id,
            'cuff-mask',
            'none',
          )
          if (f) all.push(f)
        }
      }
      const depth = new Visibility(all)
      for (const side of ['left', 'right']) {
        const wrist = at('oru', side + 'Wrist')
        let pixels = 0
        for (const f of b.faces) {
          if (f.id !== 'oru-' + side + '-arm-limb') continue
          const a = f.tri[0]
          if (dist(b.cam.atDepth(a.p, a.depth), wrist) <= 0.16) continue
          for (const q of depth.patches(f)) pixels += (area(q) * size * size) / 4
        }
        count++
        maxPixels = Math.max(maxPixels, pixels)
        assert.ok(pixels < 0.01, JSON.stringify({ side, bend, azimuth, pixels }))
      }
    }
  return {
    count,
    size,
    bends,
    azimuths,
    maxPixels,
    method:
      'Projected exposed upper and lower arm area excluding the wrist and views through the open cuff. This measures visible breaks, not cloth dynamics.',
  }
}
const sleeve = sleeves()
const hand = grips()
console.log(JSON.stringify({ sleeve, hand }, null, 2))
