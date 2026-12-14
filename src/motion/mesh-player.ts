import * as PIXI from 'pixi.js'
import { validateMesh } from './schema'
import { compileMotion } from './core'
import { controlMotion } from './player'
import { normalizedToPixel, skinPart, multiply, identity } from './rig'
import type {
  MeshAsset,
  MeshPart,
  MotionOptions,
  PoseRenderer,
  Sample,
} from './types'
function rejectPaintOrder(samples: {property: string}[]) {
  if (samples.some((s) => s.property === 'paintOrder'))
    throw Error('paintOrder requires SVG groups')
}

async function decode(
  part: MeshPart,
): Promise<HTMLImageElement | HTMLCanvasElement> {
  const t = part.texture
  if (t.format === 'png') {
    const img = new Image()
    img.src = `data:image/png;base64,${t.data}`
    await img.decode()
    return img
  }
  const binary = atob(t.data)
  if (binary.length !== t.width * t.height * 4)
    throw new Error(`Invalid RGBA texture ${part.id}`)
  const canvas = document.createElement('canvas')
  canvas.width = t.width
  canvas.height = t.height
  canvas.getContext('2d')!.putImageData(
    new ImageData(
      Uint8ClampedArray.from(binary, (c) => c.charCodeAt(0)),
      t.width,
      t.height,
    ),
    0,
    0,
  )
  return canvas
}
export async function meshRenderer(
  container: HTMLElement,
  input: MeshAsset,
): Promise<PoseRenderer> {
  const asset = validateMesh(input),
    diagnostics: PoseRenderer['diagnostics'] = [],
    reported = new Set<string>()
  const parts = [...asset.parts].sort((a, b) => a.drawOrder - b.drawOrder),
    images: (HTMLImageElement | HTMLCanvasElement)[] = []
  // Bound concurrent image-decoder pressure for many full-document textures.
  for (const part of parts) images.push(await decode(part))
  const app = new PIXI.Application()
  try {
    await app.init({
      width: Math.max(1, container.clientWidth),
      height: Math.max(1, container.clientHeight),
      backgroundAlpha: 0,
      antialias: true,
      autoStart: false,
      resolution: Math.min(devicePixelRatio || 1, 2),
      autoDensity: true,
      preference: 'webgl',
    })
  } catch {
    const poster = document.createElement('canvas')
    poster.width = asset.width
    poster.height = asset.height
    poster.style.cssText = 'width:100%;height:100%;object-fit:contain'
    images.forEach((image,i) => {
      const rect=parts[i]!.texture.rect ?? [0,0,asset.width,asset.height]
      poster.getContext('2d')!.drawImage(image,rect[0]!,rect[1]!,rect[2]!,rect[3]!)
    })
    container.append(poster)
    diagnostics.push({
      code: 'webgl-unavailable',
      message:
        'WebGL is unavailable. Static preview shown; editing and saving remain available.',
    })
    return {
      diagnostics,
      render: rejectPaintOrder,
      restore() {},
      destroy() {
        poster.remove()
      },
    }
  }
  container.append(app.canvas)
  const root = new PIXI.Container()
  app.stage.addChild(root)
  const built = parts.map((part, i) => {
    const positions = new Float32Array(part.rest.length)
    const geometry = new PIXI.MeshGeometry({
      positions,
      uvs: new Float32Array(part.uv),
      indices: new Uint32Array(part.indices),
    })
    const texture = PIXI.Texture.from(images[i]!)
    const mesh = new PIXI.Mesh({ geometry, texture })
    root.addChild(mesh)
    return { part, mesh, geometry, positions, texture }
  })
  const targets = new Set([
    ...parts.flatMap((p) => [p.id, ...p.bones.map((b) => b.id)]),
    ...(asset.groups ?? []).map((g) => g.id),
  ])
  const groups = new Map((asset.groups ?? []).map((g) => [g.id, g]))
  const hiddenParts = new Set(asset.parts.filter((p) => p.hidden).map((p) => p.id))
  const bounds = new Map<string, [number, number, number, number]>(
    (asset.groups ?? []).map((g) => [g.id, g.bounds]),
  )
  for (const p of parts) {
    const xs = p.rest.filter((_, i) => i % 2 === 0),
      ys = p.rest.filter((_, i) => i % 2 === 1)
    bounds.set(p.id, [
      Math.min(...xs),
      Math.min(...ys),
      Math.max(...xs),
      Math.max(...ys),
    ])
  }
  let fit = 1
  const resize = () => {
    app.renderer.resize(
      Math.max(1, container.clientWidth),
      Math.max(1, container.clientHeight),
    )
    fit = Math.min(
      app.screen.width / asset.width,
      app.screen.height / asset.height,
    )
    root.scale.set(fit)
    root.position.set(
      (app.screen.width - asset.width * fit) / 2,
      (app.screen.height - asset.height * fit) / 2,
    )
  }
  resize()
  const render = (samples: Sample[]) => {
    rejectPaintOrder(samples)
    for (const s of samples)
      if (!targets.has(s.target) && !reported.has(s.target)) {
        reported.add(s.target)
        diagnostics.push({
          code: 'missing-target',
          target: s.target,
          message: `Unknown mesh target ${s.target}`,
        })
      }
    const angles = Object.fromEntries(
      samples
        .filter((s) => s.property === 'angle')
        .map((s) => [s.target, s.value]),
    )
    const channels = new Map<string, Sample[]>()
    for (const s of samples) {
      const group = channels.get(s.target) ?? []
      group.push(s)
      channels.set(s.target, group)
    }
    const transform = (id: string) => {
      const own = channels.get(id) ?? [],
        box = bounds.get(id)!,
        value = (property: string, fallback: number) =>
          own.find((s) => s.property === property)?.value ?? fallback
      const sx = value('scaleX', 1),
        sy = value('scaleY', 1),
        angle = (value('rotation', 0) * Math.PI) / 180,
        c = Math.cos(angle),
        sn = Math.sin(angle)
      const pivot =
        own.find((s) => s.property === 'rotation')?.pivot ??
        own.find((s) => s.property === 'scaleY' || s.property === 'scaleX')
          ?.pivot
      let px = (box[0] + box[2]) / 2,
        py = (box[1] + box[3]) / 2
      if (pivot?.kind === 'point') {
        if (pivot.space === 'normalized') {
          px = pivot.x
          py = pivot.y
        } else {
          const scale = 2 / Math.min(asset.width, asset.height)
          px = (pivot.x - asset.width / 2 + 0.5) * scale
          py = (asset.height / 2 - pivot.y - 0.5) * scale
        }
      }
      if (pivot?.kind === 'root') {
        const bone = parts.find((p) => p.id === id)?.bones[0]
        px = bone?.pivot[0] ?? px
        py = bone?.pivot[1] ?? py
      }
      if (pivot?.kind === 'box') {
        const reference = pivot.target ? bounds.get(pivot.target) : box
        if (reference) {
          px = reference[0] + (reference[2] - reference[0]) * pivot.x
          py = reference[3] - (reference[3] - reference[1]) * pivot.y
        } else if (!reported.has(pivot.target!)) {
          reported.add(pivot.target!)
          diagnostics.push({
            code: 'missing-pivot',
            message: `Missing pivot ${pivot.target}`,
            target: id,
          })
        }
      }
      if (pivot?.kind === 'joint') {
        const anchor = bounds.get(pivot.target)
        if (anchor) {
          px = Math.max(box[0], Math.min(box[2], (anchor[0] + anchor[2]) / 2))
          py = Math.max(box[1], Math.min(box[3], (anchor[1] + anchor[3]) / 2))
        }
      }
      const units = 2 / Math.min(asset.width, asset.height) / fit,
        dx = value('x', 0) * units,
        dy = value('y', 0) * units
      return {
        matrix: [
          c * sx,
          sn * sx,
          -sn * sy,
          c * sy,
          px - c * sx * px + sn * sy * py + dx,
          py - sn * sx * px - c * sy * py + dy,
        ] as ReturnType<typeof identity>,
        alpha: Math.max(
          0,
          Math.min(
            1,
            (own.some((s) => s.property === 'visible')
              ? value('visible', 1) >= 0.5
                ? 1
                : 0
              : hiddenParts.has(id)
                ? 0
                : 1) * value('opacity', 1),
          ),
        ),
      }
    }
    for (const { part, mesh, geometry, positions } of built) {
      const points = skinPart(part, angles)
      let { matrix, alpha } = transform(part.id),
        parent = part.parent
      while (parent) {
        const t = transform(parent)
        matrix = multiply(t.matrix, matrix)
        alpha *= t.alpha
        parent = groups.get(parent)?.parent
      }
      for (let i = 0; i < points.length; i += 2) {
        const x = points[i]!,
          y = points[i + 1]!,
          p = normalizedToPixel(
            matrix[0] * x + matrix[2] * y + matrix[4],
            matrix[1] * x + matrix[3] * y + matrix[5],
            asset.width,
            asset.height,
          )
        positions[i] = p[0]
        positions[i + 1] = p[1]
      }
      geometry.getBuffer('aPosition').update()
      mesh.alpha = alpha
    }
    app.renderer.render(app.stage)
  }
  for (const part of parts)
    if (part.oracle) {
      const angles = Object.fromEntries(
        part.bones.map((b, i) => [
          b.id,
          ((part.oracle!.angles[i] ?? 0) * 180) / Math.PI,
        ]),
      )
      const got = skinPart(part, angles)
      const error = Math.max(
        ...got.map((v, i) =>
          Math.abs(v - (part.oracle!.positions[i] ?? Infinity)),
        ),
      )
      if (error > 1e-5)
        diagnostics.push({
          code: 'oracle-mismatch',
          target: part.id,
          message: `Skinning oracle error ${error}`,
        })
    }
  render([])
  return {
    diagnostics,
    render,
    resize,
    restore: () => render([]),
    destroy() {
      app.destroy(true, { children: true, texture: true, textureSource: true })
      for (const image of images) if (image instanceof HTMLImageElement) image.src = ''
    },
  }
}
export async function createMeshMotion(
  container: HTMLElement,
  asset: MeshAsset,
  spec: unknown,
  options: MotionOptions = {},
) {
  rejectPaintOrder(compileMotion(spec).tracks)
  return controlMotion(
    container,
    await meshRenderer(container, asset),
    spec,
    options,
  )
}
