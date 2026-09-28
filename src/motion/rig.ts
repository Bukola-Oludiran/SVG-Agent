import { validateMesh } from './schema'
import type { Bone, MeshAsset, MeshPart } from './types'
export type Affine = [number, number, number, number, number, number]
export const identity = (): Affine => [1, 0, 0, 1, 0, 0]
export function multiply(a: Affine, b: Affine): Affine {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ]
}
export function rotate(p: [number, number], degrees: number): Affine {
  const c = Math.cos((degrees * Math.PI) / 180),
    s = Math.sin((degrees * Math.PI) / 180)
  return [c, s, -s, c, p[0] - c * p[0] + s * p[1], p[1] - s * p[0] - c * p[1]]
}
export function worldBones(
  bones: Bone[],
  angles: Record<string, number>,
): Affine[] {
  const cache = new Map<string, Affine>(),
    byId = new Map(bones.map((b) => [b.id, b])),
    visiting = new Set<string>()
  const resolve = (b: Bone): Affine => {
    const cached = cache.get(b.id)
    if (cached) return cached
    if (visiting.has(b.id)) throw new Error('Cyclic skeleton')
    visiting.add(b.id)
    const local = rotate(b.pivot, angles[b.id] ?? 0)
    const parent = b.parent ? byId.get(b.parent) : undefined
    if (b.parent && !parent) throw new Error('Missing parent')
    const result = parent ? multiply(resolve(parent), local) : local
    cache.set(b.id, result)
    visiting.delete(b.id)
    return result
  }
  return bones.map(resolve)
}
export function skinPart(
  part: MeshPart,
  angles: Record<string, number>,
): number[] {
  const world = worldBones(part.bones, angles),
    out: number[] = []
  for (let v = 0; v < part.rest.length / 2; v++) {
    const x = part.rest[2 * v]!,
      y = part.rest[2 * v + 1]!
    let px = x * part.skin.restWeights[v]!,
      py = y * part.skin.restWeights[v]!
    for (let k = 0; k < 4; k++) {
      const slot = v * 4 + k,
        weight = part.skin.weights[slot]!
      if (!weight) continue
      const m = world[part.skin.indices[slot]!]!
      px += weight * (m[0] * x + m[2] * y + m[4])
      py += weight * (m[1] * x + m[3] * y + m[5])
    }
    out.push(px, py)
  }
  return out
}
export function normalizedToPixel(
  x: number,
  y: number,
  width: number,
  height: number,
): [number, number] {
  const ax = width >= height ? width / height : 1,
    ay = width >= height ? 1 : height / width
  return [((x / ax + 1) * width) / 2 - 0.5, ((1 - y / ay) * height) / 2 - 0.5]
}
export function pixelToNormalized(
  x: number,
  y: number,
  width: number,
  height: number,
): [number, number] {
  const ax = width >= height ? width / height : 1,
    ay = width >= height ? 1 : height / width
  return [
    (((x + 0.5) / width) * 2 - 1) * ax,
    (1 - ((y + 0.5) / height) * 2) * ay,
  ]
}
export function autoWeights(part: MeshPart): void {
  const skin = {
    indices: [] as number[],
    weights: [] as number[],
    restWeights: [] as number[],
  }
  for (let v = 0; v < part.rest.length / 2; v++) {
    const x = part.rest[v * 2]!,
      y = part.rest[v * 2 + 1]!
    const ranked = part.bones
      .map((b, index) => {
        const dx = b.tip[0] - b.pivot[0],
          dy = b.tip[1] - b.pivot[1],
          t = Math.max(
            0,
            Math.min(
              1,
              ((x - b.pivot[0]) * dx + (y - b.pivot[1]) * dy) /
                (dx * dx + dy * dy || 1),
            ),
          )
        return {
          index,
          weight:
            1 /
            Math.max(
              1e-8,
              (x - b.pivot[0] - dx * t) ** 2 + (y - b.pivot[1] - dy * t) ** 2,
            ),
        }
      })
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 4)
    const sum = ranked.reduce((s, b) => s + b.weight, 0)
    for (let k = 0; k < 4; k++) {
      skin.indices.push(ranked[k]?.index ?? -1)
      skin.weights.push(ranked[k] ? ranked[k]!.weight / sum : 0)
    }
    skin.restWeights.push(sum ? 0 : 1)
  }
  part.skin = skin
}
export function paintWeights(
  part: MeshPart,
  boneId: string,
  point: [number, number],
  radius: number,
  strength: number,
): void {
  const bone = part.bones.findIndex((b) => b.id === boneId)
  if (bone < 0 || radius <= 0) return
  for (let v = 0; v < part.rest.length / 2; v++) {
    const distance = Math.hypot(
      part.rest[v * 2]! - point[0],
      part.rest[v * 2 + 1]! - point[1],
    )
    if (distance > radius) continue
    const map = new Map<number, number>()
    for (let k = 0; k < 4; k++) {
      const i = v * 4 + k
      if (part.skin.indices[i]! >= 0)
        map.set(part.skin.indices[i]!, part.skin.weights[i]!)
    }
    const old = map.get(bone) ?? 0,
      next = Math.max(0, Math.min(1, old + strength * (1 - distance / radius)))
    map.set(bone, next)
    const others = [...map]
      .filter(([b]) => b !== bone)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
    const residual = part.skin.restWeights[v]!,
      total = others.reduce((s, b) => s + b[1], 0) + residual
    const entries: [number, number][] = [
      [bone, next],
      ...others.map(([b, w]): [number, number] => [
        b,
        total ? (w / total) * (1 - next) : 0,
      ]),
    ]
    for (let k = 0; k < 4; k++) {
      part.skin.indices[v * 4 + k] = entries[k]?.[0] ?? -1
      part.skin.weights[v * 4 + k] = entries[k]?.[1] ?? 0
    }
    part.skin.restWeights[v] = total
      ? (residual / total) * (1 - next)
      : 1 - next
  }
}
interface ScopperBundle {
  version: number
  width: number
  height: number
  parts: {
    name: string
    drawOrder: number
    rest: number[]
    uv: number[]
    indices: number[]
    tex: MeshPart['texture']
    bones: { pivot: [number, number]; parent: number }[]
    skin: { idx: number[]; w: number[]; restW: number[] } | null
    oracle?: MeshPart['oracle']
  }[]
}
export function importScopper(input: unknown): MeshAsset {
  const b = input as ScopperBundle
  if (b?.version !== 1 || !Array.isArray(b.parts))
    throw new Error('Unsupported Scopper bundle')
  return validateMesh({
    kind: 'mesh',
    width: b.width,
    height: b.height,
    parts: b.parts.map((p) => ({
      id: p.name,
      drawOrder: p.drawOrder,
      rest: p.rest,
      uv: p.uv,
      indices: p.indices,
      texture: p.tex,
      bones: p.bones.map((bone, i) => {
        if (
          !Number.isInteger(bone.parent) ||
          bone.parent < -1 ||
          bone.parent >= p.bones.length
        )
          throw new Error('Invalid Scopper parent index')
        return {
          id: `${p.name}:bone:${i}`,
          ...(bone.parent >= 0
            ? { parent: `${p.name}:bone:${bone.parent}` }
            : {}),
          pivot: bone.pivot,
          tip: p.bones.find((child) => child.parent === i)?.pivot ?? [
            bone.pivot[0],
            bone.pivot[1] + 0.2,
          ],
        }
      }),
      skin: p.skin
        ? { indices: p.skin.idx, weights: p.skin.w, restWeights: p.skin.restW }
        : {
            indices: Array((p.rest.length / 2) * 4).fill(-1),
            weights: Array((p.rest.length / 2) * 4).fill(0),
            restWeights: Array(p.rest.length / 2).fill(1),
          },
      oracle: p.oracle,
    })),
  })
}
