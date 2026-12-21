// A drawing of revolution is an ordered family of concentric sections.
// The profile lives in radius/depth coordinates around the local +Z axis.
import { z } from 'zod'
import { type V, placement, positive, num, close, range, sample, tau } from './space'
import { hex } from '../illustration/art'
import type { Part } from './board'
export const latheItem = z
  .object({
    ...placement,
    type: z.literal('lathe'),
    bands: z.array(hex.nullable()).max(48).default([]),
    profile: z
      .array(z.tuple([positive, num]))
      .min(2)
      .max(48),
    aspect: positive.min(0.05).max(10).default(1),
    loop: z.boolean().default(false),
    caps: z.boolean().default(true),
    seams: z.array(z.number().int().min(0).max(47)).max(16).default([]),
    segments: z.number().int().min(8).max(100).default(44),
    ribs: z.number().int().min(0).max(64).default(0),
    inkFill: hex.optional(),
    color: hex.default('#607587'),
    crease: num.min(0).max(180).default(57),
    contact: z.boolean().default(false),
    weight: positive.max(5).default(1),
  })
  .strict()
export function drawLathe(p: Part, s: z.infer<typeof latheItem>) {
  if (s.loop && s.profile.length < 3) throw Error('Use three or more profile points for a closed ring')
  const point = (station: number, t: number): V => {
    const [r, z] = s.profile[station]!
    return [Math.cos(t * tau) * r, Math.sin(t * tau) * r * s.aspect, z]
  }
  const stations = s.profile.map((_, i) => range(s.segments, (j) => point(i, j / s.segments)))
  p.skin('shell', stations, {
    color: s.color,
    inkFill: s.inkFill,
    band: (i) => s.bands[i] ?? undefined,
    cap: s.caps && !s.loop,
    loop: s.loop,
    crease: s.crease,
    contact: s.contact,
    weight: s.weight,
  })
  for (const [i, row] of stations.entries()) {
    p.guide('section', close(row), 'forms')
    p.pin('center-' + i, [0, 0, s.profile[i]![1]])
  }
  const depths = s.profile.map(([, z]) => z),
    max = Math.max(...s.profile.map(([r]) => r))
  p.guide(
    'axis',
    [
      [0, 0, Math.min(...depths) - max * 0.3],
      [0, 0, Math.max(...depths) + max * 0.3],
    ],
    'landmarks',
    'bone',
  )
  for (const i of s.seams) {
    if (i >= stations.length) throw Error('Seam must reference a profile station')
    p.line('seam-' + i, close(stations[i]!), { weight: s.weight, pen: 'crease', lift: 0.0006 })
  }
  for (let i = 0; i < s.ribs; i++)
    p.line(
      'rib',
      s.profile.map((_, j) => point(j, i / s.ribs)),
      { weight: s.weight, pen: 'thin', lift: 0.0005 },
    )
  for (let i = 0; i < 4; i++)
    p.guide(
      'profile',
      s.profile.map((_, j) => point(j, i / 4)),
      'gesture',
      'bone',
    )
  p.measure(
    'profile',
    s.profile.map(([r, z], i) => ({
      depth: z,
      radius: r,
      center: p.world([0, 0, z]),
      witness: sample(4, (t) => p.plot(point(i, t))).slice(0, -1),
    })),
  )
}
