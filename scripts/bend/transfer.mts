import { bindBend, bendSheet, poseBend } from '../../src/motion/bend'
import { keyTrack } from '../performance/switch.mts'
import type { Plan } from './scene'

// Measure creation of the control data alone. Drawing, checking frames
// and human editing time are separate costs.
export function transfer(p: Plan) {
  const rows = bendSheet({ keys: p.keys, overrides: p.overrides })
  // Outside M84 edge runs from (521,1009) to (529,1010) about (527,936).
  // Scaling it to a new radius preserves its angular span. Exclude stroke.
  const span = ((Math.atan2(6, 73) + Math.atan2(2, 74)) * 180) / Math.PI
  const max = Math.max(...rows.map((r) => Math.abs(r.angle)))
  const count = Math.max(12, Math.ceil(max / span))
  const fan = () =>
    [-1, 1].flatMap((side) =>
      Array.from({ length: count }, (_, i) =>
        keyTrack(
          'strip' + (side > 0 ? 'R' : 'L') + i,
          'rotation',
          rows.map((r) => [
            r.frame,
            (side * Math.max(0, r.angle * side) * (i + 1)) / count,
          ]),
          [0, 0],
        ),
      ),
    )
  const bind = () => bindBend(p.knee)
  function median(make: () => unknown) {
    const times = []
    for (let j = 0; j < 55; j++) {
      const start = performance.now()
      for (let i = 0; i < 10; i++) make()
      if (j >= 4) times.push((performance.now() - start) / 10)
    }
    return times.sort((a, b) => a - b)[25]!
  }
  const knee = bind()
  for (const r of rows) poseBend(knee, r.angle, r.frame)
  return {
    frames: rows.length,
    span,
    max,
    originalStep: max / 12,
    fanStripsPerSide: count,
    fanSetupMs: median(fan),
    bindingSetupMs: median(bind),
    kneeCorrection: Boolean(p.knee.correction),
    kneeOverrides: p.overrides.filter((o) => o.view === p.knee.id).length,
  }
}
