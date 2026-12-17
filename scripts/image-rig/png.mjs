import { crc32 } from 'node:zlib'
import { Resvg } from '@resvg/resvg-js'
import { sha256 } from './release.mjs'

export const maxBytes = 32 * 1024 * 1024

// Check the envelope before decoding. The renderer receives only a local data URI.
export function inspectPng(bytes, crop) {
  if (bytes.length > maxBytes || bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a')
    throw new Error('Expected a PNG up to 32 MiB')
  let width, height, colorSpace = 'unspecified', ended = false, data = false
  for (let i = 8; i < bytes.length;) {
    const end = i + 8 + bytes.readUInt32BE(i)
    if (ended || end + 4 > bytes.length || crc32(bytes.subarray(i + 4, end)) !== bytes.readUInt32BE(end))
      throw new Error('Damaged PNG chunk')
    const type = bytes.toString('latin1', i + 4, i + 8)
    if (i === 8) {
      if (type !== 'IHDR' || end !== i + 21) throw new Error('Invalid PNG header')
      width = bytes.readUInt32BE(i + 8)
      height = bytes.readUInt32BE(i + 12)
      if (!width || !height || width > 8192 || height > 8192 || width * height > 16777216)
        throw new Error('PNG exceeds 8192 per side or 16 megapixels')
    } else if (type === 'IHDR' || type === 'acTL') throw new Error('Expected one still PNG')
    if (type === 'sRGB') colorSpace = 'sRGB'
    if (type === 'iCCP') colorSpace = 'embedded ICC'
    if (type === 'IDAT') data = true
    if (type === 'IEND') ended = end === i + 8
    i = end + 4
  }
  if (!ended || !data) throw new Error('Incomplete PNG')
  const [x, y, w, h] = crop ?? [0, 0, width, height]
  if (x < 0 || y < 0 || w < 1 || h < 1 || x + w > width || y + h > height)
    throw new Error('Reference crop outside image')
  const pixels = decode(bytes, width, height)
  // Cluster the visible reference colors into 4-bit bins. Resvg uses premultiplied RGBA.
  const bins = new Map()
  let transparent = false
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const p = 4 * (j * width + i)
      const a = pixels[p + 3]
      if (a < 255) transparent = true
      if (!a || i < x || j < y || i >= x + w || j >= y + h) continue
      const key = (Math.floor(pixels[p] * 15 / a) << 8) |
        (Math.floor(pixels[p + 1] * 15 / a) << 4) | Math.floor(pixels[p + 2] * 15 / a)
      let bin = bins.get(key)
      if (!bin) bins.set(key, bin = [0, 0, 0, 0])
      for (let c = 0; c < 4; c++) bin[c] += pixels[p + c]
    }
  }
  if (!bins.size) throw new Error('No visible pixels in crop or invalid PNG data')
  const palette = [...bins.values()].sort((a, b) => b[3] - a[3]).slice(0, 12)
    .map(bin => '#' + bin.slice(0, 3).map(v => Math.round(255 * v / bin[3]).toString(16).padStart(2, '0')).join(''))
  return { sha256: sha256(bytes), bytes: bytes.length, width, height, colorSpace,
    alpha: transparent ? 'preserved' : 'opaque', crop: [x, y, w, h], palette }
}

// Input dimensions and CRCs were checked on intake. Return premultiplied RGBA.
export function decode(bytes, width, height) {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' +
    width + '" height="' + height + '"><image width="' + width + '" height="' + height +
    '" xlink:href="data:image/png;base64,' + bytes.toString('base64') + '"/></svg>'
  return new Resvg(svg, { font: { loadSystemFonts: false } }).render().pixels
}
