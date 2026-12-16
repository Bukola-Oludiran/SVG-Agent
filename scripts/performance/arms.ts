import type { Point } from '../../src/motion/spaces'
export const arms = Array.from({ length: 8 }, (_, j) => {
  const side = j < 4 ? -1 : 1,
    i = j % 4,
    name = 'arm' + (side < 0 ? 'L' : 'R') + i
  const a = ((38 * i - 35) * Math.PI) / 180
  const at = (u: number, v: number): Point => [
    960 + 245 * side + side * (u * Math.cos(a) - v * Math.sin(a)),
    360 + 146 * i + u * Math.sin(a) + v * Math.cos(a),
  ]
  return { name, side, at, delay: [0, 8, 15, 4, 11, 2, 18, 6][j]! }
})
