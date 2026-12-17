import { Resvg } from '@resvg/resvg-js'

export function render(svg, size) {
  return new Resvg(svg, { fitTo: { mode: 'width', value: size }, font: { loadSystemFonts: false } }).render()
}

// The compiler centers non-square parts in a square. Map source pixels back to the
// same square for evaluation, including half-pixel offsets. Average covered areas
// instead of point-sampling a PNG (which can skip a one-pixel line entirely).
export function sample({ width, height, data }, size) {
  const side = Math.max(width, height)
  if (width === size && height === size) return data
  const dst = new Float64Array(size * size * 4)
  const scale = size / side, dx = (side-width)/2, dy = (side-height)/2
  for (let y = 0; y < height; y++) {
    const y0 = (y+dy)*scale, y1 = Math.min(size, y0+scale)
    for (let x = 0; x < width; x++) {
      const x0 = (x+dx)*scale, x1 = Math.min(size, x0+scale)
      const src = (y*width+x)*4
      for (let j = Math.floor(y0); j < y1; j++) {
        const h = Math.min(j+1,y1)-Math.max(j,y0)
        for (let i = Math.floor(x0); i < x1; i++) {
          const a = h * (Math.min(i+1,x1)-Math.max(i,x0))
          const p = (j*size+i)*4
          for (let c = 0; c < 4; c++) dst[p+c] += data[src+c]*a
        }
      }
    }
  }
  return Uint8ClampedArray.from(dst)
}

export function references(src, plan) {
  const side = Math.max(src.width, src.height)
  const bg = plan.background?.slice(1).match(/../g).map(s => parseInt(s,16))
  return [...new Set([side, 256, 64])].map(size => {
    const data = sample(src, size)
    const mask = new Uint8Array(size*size)
    for (let i = 0; i < mask.length; i++) {
      const p = 4*i
      mask[i] = data[p+3] >= 128 && (!bg || bg.some((c,j) => Math.abs(data[p+j]-c) > plan.tolerance)) ? 1 : 0
    }
    const parts = plan.parts.map(({ id, box: [x,y,w,h] }) => {
      const sx = x + (side-src.width)/2, sy = y + (side-src.height)/2
      return { id, bounds: [Math.floor(sx*size/side), Math.floor(sy*size/side),
        Math.ceil((sx+w)*size/side), Math.ceil((sy+h)*size/side)] }
    })
    return { size, data, mask, parts }
  })
}

const round = x => Math.round(x*1000)/1000
// Compare on both black and white. Use the worse error to avoid hiding alpha loss.
export function measure({ data, size, mask, parts }, actual) {
  if (actual.length !== data.length) throw new Error('Unexpected raster size')
  let black = 0, white = 0, fg = 0, count = 0, changed = 0
  const diff = new Uint8Array(mask.length)
  for (let i = 0; i < mask.length; i++) {
    const p = i*4, alpha = data[p+3] - actual[p+3]
    let dark = 0, light = 0
    for (let c = 0; c < 3; c++) {
      const d = data[p+c] - actual[p+c]
      dark += Math.abs(d)
      light += Math.abs(d-alpha)
    }
    black += dark; white += light
    const delta = Math.max(dark, light)/3
    diff[i] = Math.round(delta)
    if (delta > 40) changed++
    if (mask[i]) { fg += delta; count++ }
  }
  const regions = parts.map(({ id, bounds: [l,t,r,b] }) => {
    let sum = 0, peak = 0, severe = 0
    for (let j = t; j < b; j++) for (let i = l; i < r; i++) {
      const delta = diff[j*size+i]
      sum += delta
      peak = Math.max(peak,delta)
      if (delta > 80) severe++
    }
    const n = (r-l)*(b-t), mean = round(sum/n)
    return { id, mean, peak, severe, pass: mean <= 25 && severe/n <= 0.12 }
  })
  const pixels = mask.length
  const dark = round(black/(3*pixels)), light = round(white/(3*pixels))
  const foreground = count ? round(fg/count) : null
  return { size, dark, light, foreground, changed, regions,
    pass: Math.max(light,dark) <= 15 && foreground !== null && foreground <= 22 && regions.every(p => p.pass) }
}

// Compare a small direct render and an area-filtered 4x render. A renderer's
// edge coverage can dominate a four-pixel region. Only excuse moderate errors
// when the higher-resolution geometry matches AND no pixel is severely wrong.
export function check(ref, actual, at256) {
  const score = measure(ref,actual)
  if (ref.size !== 64 || !at256) return score
  const filtered = measure(ref, sample({ width:256, height:256, data:at256 },64))
  for (const [i,part] of score.regions.entries()) {
    part.filteredMean = filtered.regions[i].mean
    part.edgeException = !part.pass && part.mean <= 40 && part.severe === 0 && filtered.regions[i].pass
    part.pass = (part.pass || part.edgeException) && filtered.regions[i].pass
  }
  score.pass = Math.max(score.light,score.dark) <= 15 && score.foreground !== null &&
    score.foreground <= 22 && score.regions.every(p => p.pass)
  return score
}
