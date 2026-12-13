import { compilePathRig, compilePathMotion } from './path-rig'

const round = (n: number) => Number(n.toFixed(5))
const constant = (k: unknown) => ({ a: 0, k })
const color = (hex: string) =>
  constant(
    [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).concat(1),
  )
const transform = {
  a: constant([0, 0]),
  p: constant([0, 0]),
  s: constant([100, 100]),
  r: constant(0),
  o: constant(100),
}

// Both formats use held poses, sampled from the same immutable rest rig.
// Refuse bad frames rather than baking a fallback image into the deliverable.
export function exportPathFrames(input: unknown, spec: unknown, fps: number) {
  const { model, motion } = compilePathMotion(input, spec)
  const { width, height, paths } = model.rig
  if (model.rig.attachments?.length)
    throw Error('Export attached artwork through Film Studio')
  const duration = motion.spec.previewDuration,
    count = Math.round(fps * duration)
  if (
    !Number.isSafeInteger(fps) ||
    fps < 1 ||
    fps > 120 ||
    count < 2 ||
    count > 3600 ||
    Math.abs(count - fps * duration) > 1e-6
  )
    throw Error('Expected 2 to 3600 whole frames at 1 to 120 fps')
  const vertices = paths
    .flatMap((p) => p.contours)
    .reduce((n, c) => n + c.length, 0)
  if (count * vertices > 250000)
    throw Error('Path export exceeds the sampled point budget')
  const frames = Array.from({ length: count }, (_, index) => {
    const frame = model.sample(motion.sample(index / fps))
    if (frame.diagnostics.length)
      throw Error(
        'Invalid geometry at frame ' +
          index +
          ' ' +
          frame.diagnostics[0]!.target +
          ' ' +
          frame.diagnostics[0]!.code,
      )
    return frame.paths
  })
  const keyTimes = Array.from({ length: count + 1 }, (_, k) => k / count).join(
    ';',
  )
  const markup = paths
    .map((path, j) => {
      const values = frames.map((f) => f[j]!.d)
      return (
        '<path id="' +
        path.id +
        '" fill="' +
        (path.fill ?? 'none') +
        '" stroke="' +
        (path.stroke ?? 'none') +
        '" stroke-width="' +
        (path.strokeWidth ?? 0) +
        '" d="' +
        values[0] +
        '">' +
        '<animate attributeName="d" calcMode="discrete" dur="' +
        duration +
        's" repeatCount="indefinite" keyTimes="' +
        keyTimes +
        '" values="' +
        [...values, values[0]].join(';') +
        '"/></path>'
      )
    })
    .join('')
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    width +
    '" height="' +
    height +
    '" viewBox="0 0 ' +
    width +
    ' ' +
    height +
    '" fill-rule="evenodd" stroke-linecap="round" stroke-linejoin="round">' +
    markup +
    '</svg>'
  const layers = paths
    .map((path, j) => {
      const shapes: unknown[] = path.contours
        .map((_, k) => ({
          ty: 'sh',
          ks: {
            a: 1,
            k: frames.map((frame, index) => {
              const pts = frame[j]!.contours[k]!
              return {
                t: index,
                h: 1,
                s: [
                  {
                    c: path.closed,
                    v: pts.map((v) => [round(v.p.x), round(v.p.y)]),
                    i: pts.map((v) => [
                      round(v.i.x) - round(v.p.x),
                      round(v.i.y) - round(v.p.y),
                    ]),
                    o: pts.map((v) => [
                      round(v.o.x) - round(v.p.x),
                      round(v.o.y) - round(v.p.y),
                    ]),
                  },
                ],
              }
            }),
          },
        }))
        .reverse()
      if (path.stroke)
        shapes.push({
          ty: 'st',
          c: color(path.stroke),
          o: constant(100),
          w: constant(path.strokeWidth),
          lc: 2,
          lj: 2,
        })
      if (path.fill)
        shapes.push({ ty: 'fl', c: color(path.fill), o: constant(100), r: 2 })
      return {
        ind: j + 1,
        ty: 4,
        nm: path.id,
        ip: 0,
        op: count,
        st: 0,
        sr: 1,
        ks: structuredClone(transform),
        shapes,
      }
    })
    .reverse()
  const lottie = {
    v: '5.12.0',
    fr: fps,
    ip: 0,
    op: count,
    w: width,
    h: height,
    assets: [],
    layers,
  }
  return { svg, lottie }
}

// Generate an ordinary SVG rest drawing for Studio. Embedded rigs use the
// existing SVG paint and stacking order during playback.
export function pathRestSvg(input: unknown) {
  const model = compilePathRig(input)
  const { width, height, paths } = model.rig
  if (model.rig.attachments?.length)
    throw Error('Supply the source SVG for attached artwork')
  const body = model
    .sample([])
    .paths.map(({ id, d }, i) => {
      const p = paths[i]!
      return `<path id="${id}" d="${d}" fill="${p.fill ?? 'none'}" fill-rule="evenodd" stroke="${p.stroke ?? 'none'}" stroke-width="${p.strokeWidth ?? 0}" stroke-linecap="round" stroke-linejoin="round"/>`
    })
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`
}
