// Standalone Node entry point. The native addon can abort without throwing JS.
// Keep it out of the host process, including during measurement and critique.
const { readFileSync } = require('node:fs')
const { serialize, deserialize } = require('node:v8')
const { Worker } = require('node:worker_threads')
const { DOMParser, XMLSerializer } = require('@xmldom/xmldom')

// resvg-js 2.6.2 can abort while preparing the opacity layer for a distant
// offscreen primitive. Only optimize simple fill-only leaves in a static scene.
// Keep every onscreen shape, stroke, shared effect and authored source intact.
function prepare(svg) {
  if (
    !svg.includes(' opacity=') ||
    /<(?:style|use|image|filter|mask|clipPath|animate)|\s(?:style|filter|mask|clip-path|fill-opacity|marker[-\w]*)\s*=|<!|<\?/.test(
      svg,
    )
  )
    return { svg, adjusted: 0 }
  const doc = new DOMParser({
    onError: (_, message) => {
      throw Error(message)
    },
  }).parseFromString(svg, 'image/svg+xml')
  const root = doc.documentElement
  const [left, top, w, h] = (root.getAttribute('viewBox') || '')
    .trim()
    .split(/[\s,]+/)
    .map(Number)
  if (
    !(
      w > 0 &&
      h > 0 &&
      Number(root.getAttribute('width')) === w &&
      Number(root.getAttribute('height')) === h
    )
  )
    return { svg, adjusted: 0 }
  let adjusted = 0
  function visit(el, matrix) {
    if (el.hasAttribute('stroke') || (el.hasAttribute('transform') && matrix))
      return
    if (el.hasAttribute('transform')) {
      const match = /^matrix\(([^()]+)\)$/.exec(el.getAttribute('transform'))
      if (!match) return
      matrix = match[1].split(/[\s,]+/).map(Number)
      if (
        matrix.length !== 6 ||
        matrix[1] !== 0 ||
        matrix[2] !== 0 ||
        !matrix.every(Number.isFinite)
      )
        return
    }
    if (el === root || el.tagName === 'g') {
      for (let child = el.firstChild; child; child = child.nextSibling)
        if (child.nodeType === 1) visit(child, matrix)
      return
    }
    if (!el.hasAttribute('opacity') || el.firstChild || !matrix) return
    const [a, , , d, e, f] = matrix
    let coords
    if (el.tagName === 'ellipse') {
      const args = ['cx', 'cy', 'rx', 'ry'].map((k) =>
        Number(el.getAttribute(k)),
      )
      if (!args.every(Number.isFinite)) return
      const [x, y, rx, ry] = args
      coords = [x - rx, y - ry, x + rx, y + ry]
    } else if (el.tagName === 'path') {
      const path = el.getAttribute('d') || ''
      // For absolute lines and Béziers the control hull bounds the whole path.
      if (!/^M[MLQCZ0-9.\s,-]+$/.test(path)) return
      coords = path
        .split(/[MLQCZ,\s]+/)
        .filter(Boolean)
        .map(Number)
      if (!coords.length || coords.length % 2 || !coords.every(Number.isFinite))
        return
    } else return
    const outside = (axis, scale, offset, start, size) => {
      let before = true,
        after = true
      for (let i = axis; i < coords.length; i += 2) {
        const v = coords[i] * scale + offset
        before &&= v < start - 1
        after &&= v > start + size + 1
      }
      return before || after
    }
    if (outside(0, a, e, left, w) || outside(1, d, f, top, h)) {
      el.setAttribute('fill-opacity', el.getAttribute('opacity'))
      el.removeAttribute('opacity')
      adjusted++
    }
  }
  visit(root, null)
  return {
    svg: adjusted ? new XMLSerializer().serializeToString(root) : svg,
    adjusted,
  }
}

function checkSize(width, height) {
  if (!(width > 0 && height > 0 && width <= 4096 && height <= 4096))
    throw Error('Preview exceeds the raster limit')
}
function native(input) {
  // V8 heap limits alone do not account for Rust pixel buffers. Sample the
  // child RSS independently while the main thread is inside the native addon.
  const monitor = new Worker(
    `
    setInterval(() => {
      if(process.memoryUsage.rss() > 512*1024*1024) process.kill(process.pid,'SIGKILL')
    },25)
  `,
    { eval: true },
  )
  monitor.unref()
  const { Resvg } = require('@resvg/resvg-js')
  const { svg, adjusted } = prepare(input.svg)
  const { width, background, fonts } = input
  const renderer = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    background,
    font: fonts,
  })
  if (input.project) checkSize(renderer.width, renderer.height)
  checkSize(width, (width * renderer.height) / renderer.width)
  const image = renderer.render()
  return {
    width: image.width,
    height: image.height,
    adjusted,
    bytes: input.raw ? image.pixels : image.asPng(),
  }
}

// Decode as an inert Image, never as a navigated SVG or HTML document.
async function chromiumPreview({ svg, width, background }) {
  const { chromium } = require('@playwright/test')
  const browser = await chromium.launch({ headless: true, timeout: 5000 })
  try {
    const page = await browser.newPage({
      offline: true,
      serviceWorkers: 'block',
    })
    page.setDefaultTimeout(5000)
    const src =
      'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')
    const result = await page.evaluate(
      async ({ src, width, background }) => {
        const image = new Image()
        image.src = src
        await image.decode()
        const height = Math.round(
          (width * image.naturalHeight) / image.naturalWidth,
        )
        if (!(height > 0 && height <= 4096))
          throw Error('Preview exceeds the raster limit')
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (background) {
          if (!CSS.supports('color', background))
            throw Error('Invalid background')
          ctx.fillStyle = background
          ctx.fillRect(0, 0, width, height)
        }
        ctx.drawImage(image, 0, 0, width, height)
        return { height, png: canvas.toDataURL().split(',')[1] }
      },
      { src, width, background },
    )
    return {
      width,
      height: result.height,
      adjusted: 0,
      bytes: Buffer.from(result.png, 'base64'),
    }
  } finally {
    await browser.close()
  }
}

async function run() {
  const input = deserialize(readFileSync(0))
  const result = input.chromium ? await chromiumPreview(input) : native(input)
  process.stdout.write(
    serialize({ ...result, peakKiB: process.resourceUsage().maxRSS }),
  )
}
run().catch((error) => {
  process.stderr.write(String(error.message).slice(0, 512))
  process.exitCode = 1
})
