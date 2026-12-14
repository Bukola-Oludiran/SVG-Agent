import type { Def, GlobalLight } from './types'

export const surfaces = ['lacquer', 'gold', 'fabric', 'mist'] as const
export type Surface = (typeof surfaces)[number]

export function hex6(value: string) {
  if (!/^#([a-f0-9]{3}|[a-f0-9]{6})$/i.test(value))
    throw Error('Expected an opaque hex color: ' + value)
  return (
    value.length === 4
      ? '#' +
        value
          .slice(1)
          .split('')
          .map((x) => x + x)
          .join('')
      : value
  ).toUpperCase()
}

export function mixHex(a: string, b: string, t: number) {
  const x = parseInt(hex6(a).slice(1), 16),
    y = parseInt(hex6(b).slice(1), 16)
  const m = Math.min(1, Math.max(0, t))
  return (
    '#' +
    [16, 8, 0]
      .map((shift) =>
        Math.round(((x >> shift) & 255) * (1 - m) + ((y >> shift) & 255) * m)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
      .toUpperCase()
  )
}

// Stops run from shadow to the illuminated edge. Strong, narrow reflections
// separate metal and lacquer from the broader response of fabric and mist.
const ramps: Record<Surface, [number, number][]> = {
  gold: [
    [0, -0.65],
    [0.34, -0.19],
    [0.53, 0.76],
    [0.66, 0.06],
    [0.88, 0.35],
    [1, 0.96],
  ],
  lacquer: [
    [0, -0.62],
    [0.51, -0.24],
    [0.84, 0.08],
    [0.91, 0.34],
    [0.96, 0.12],
    [1, 0.72],
  ],
  fabric: [
    [0, -0.42],
    [0.55, 0],
    [0.92, 0.19],
    [1, 0.38],
  ],
  mist: [
    [0, -0.12],
    [0.65, 0.13],
    [1, 0.3],
  ],
}
export function surfaceGradient(
  id: string,
  role: Surface,
  base: string,
  light: GlobalLight,
  highlight = '#ffffff',
  rim = 1,
): Extract<Def, { kind: 'linearGradient' }> {
  const angle = (light.angleDeg * Math.PI) / 180
  // Node and Chromium can differ in the last bit of a trig result.
  const stable = (n: number) => Number(n.toFixed(10))
  const x = stable(Math.cos(angle) / 2),
    y = stable(Math.sin(angle) / 2)
  const strength = stable(
    (light.intensity ?? 1) *
      Math.cos(((light.elevation ?? 45) * Math.PI) / 180),
  )
  return {
    kind: 'linearGradient',
    id,
    from: { x: 0.5 - x, y: 0.5 - y },
    to: { x: 0.5 + x, y: 0.5 + y },
    stops: ramps[role].map(([offset, response]) => ({
      offset,
      color: {
        kind: 'hex',
        value: mixHex(
          base,
          response < 0 ? '#070B20' : highlight,
          Math.abs(response) * strength * (offset === 1 ? rim : 1),
        ),
      },
    })),
  }
}
