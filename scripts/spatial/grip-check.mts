// Compare the occupied glove area at matched magnifications. A smaller
// projected hand in the distance is expected. Shrinking the drawing itself
// when the wrist turns is a different error.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, type Page } from '@playwright/test'
import { glove } from '../body/actors.mts'
import { parcel } from '../body/depot.mts'
import { handArt, type HandPose } from './hands.mts'

const cast = ['mira', 'sol'] as const
type Actor = (typeof cast)[number]
type Drawing = HandPose | 'original'
const svg = (w: number, h: number, body: string, scale: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}">${body}</svg>`
const areaLimit = 0.03
function parts(id: Actor, pose: Drawing) {
  if (pose === 'original')
    return { behind: '', front: glove(id === 'sol', 'grip') }
  return handArt(id, pose)
}
function hold(pose: 'original' | 'grip', scale: number) {
  const skins = cast.map((id) => parts(id, pose))
  const layer = (side: 'front' | 'behind') =>
    skins
      .map((skin, i) => {
        const size = i ? 0.8 : 1,
          facing = i ? -1 : 1
        const wrist = -facing * (60 + 18 * size)
        return `<g data-hand="${cast[i]}" transform="translate(${wrist} 0) scale(${facing * size} ${size})">${skin[side]}</g>`
      })
      .join('')
  return svg(
    204,
    82,
    `<g transform="translate(102 41)">${layer('behind')}<g data-prop="true">${parcel()}</g>${layer('front')}</g>`,
    scale,
  )
}

// The rail cuts out the far side of each thumb. Exclude the elliptical
// wrist seal on both drawings. Include the silhouette ink in both.
async function measure(page: Page, source: string, id: Actor) {
  return page.evaluate(
    async ({ source, id }) => {
      const drawing = new DOMParser().parseFromString(source, 'image/svg+xml')
      for (const part of drawing.querySelectorAll('[data-hand],[data-prop]')) {
        const actor = part.getAttribute('data-hand')
        if (actor && actor !== id) {
          part.remove()
          continue
        }
        if (actor)
          for (const seal of part.querySelectorAll('ellipse')) seal.remove()
        const colour = actor ? 'white' : 'black'
        for (const s of part.querySelectorAll(
          'path,ellipse,rect,line,circle,polyline,polygon',
        )) {
          if (s.getAttribute('fill') !== 'none') s.setAttribute('fill', colour)
          if (s.hasAttribute('stroke') && s.getAttribute('stroke') !== 'none')
            s.setAttribute('stroke', colour)
        }
      }
      const im = new Image()
      im.src =
        'data:image/svg+xml;charset=utf-8,' +
        encodeURIComponent(new XMLSerializer().serializeToString(drawing))
      await im.decode()
      const canvas = document.createElement('canvas')
      canvas.width = im.width
      canvas.height = im.height
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = 'black'
      ctx.fillRect(0, 0, im.width, im.height)
      ctx.drawImage(im, 0, 0)
      const data = ctx.getImageData(0, 0, im.width, im.height).data
      let area = 0
      for (let i = 0; i < data.length; i += 4) area += data[i]! / 255
      return Math.round(area)
    },
    { source, id },
  )
}

function image(source: string) {
  return `<img alt="" src="data:image/svg+xml;base64,${Buffer.from(source).toString('base64')}">`
}
function sheet() {
  const fingers = (pose: HandPose) =>
    cast
      .map((id) => {
        const { front, behind } = parts(id, pose)
        return image(
          svg(
            64,
            48,
            `<g transform="translate(${id === 'mira' ? 15 : 49} 24) scale(${id === 'mira' ? 1 : -1} 1)">${behind}${front}</g>`,
            5,
          ),
        )
      })
      .join('')
  const poses = ['relax', 'open', 'turn', 'grip', 'release'] as const
  const labels = ['Relax', 'Open', 'Curl', 'Grip', 'Release']
  return `<!doctype html><style>
 *{box-sizing:border-box;margin:0}
 body{background:#19162d;color:#ffefd5;font:500 23px system-ui}
 main{padding:44px 50px}
 header{display:flex;align-items:center;justify-content:space-between;margin-bottom:28px}
 h1{font-size:44px;letter-spacing:-1.4px;color:#fff5dd}
 header span{color:#85ead1;font:700 22px ui-monospace,monospace;letter-spacing:1.8px}
 section{display:grid;gap:18px;grid-template-columns:1fr 1fr}
 section+section{margin-top:22px;grid-template-columns:repeat(5,1fr);text-align:center}
 figure{background:#332d4a;border-radius:16px;overflow:hidden}
 img{width:100%;display:block;background:#5a5279}
 figcaption{padding:14px 20px 17px}
 b{color:#ffdb79;font:700 21px ui-monospace,monospace}
 </style><main>
 <header><h1>Orbital Post · Hand drawings</h1><span>GRIP SCALE &nbsp; / &nbsp; MATCHED VIEWS</span></header>
 <section><figure>${image(hold('original', 5))}<figcaption><b>M49</b> &nbsp; Palms toward the camera</figcaption></figure>
 <figure>${image(hold('grip', 5))}<figcaption><b>M49.1</b> &nbsp; Palms toward the handles</figcaption></figure></section>
 <section>${poses.map((pose, i) => `<figure>${fingers(pose)}<figcaption>${labels[i]}</figcaption></figure>`).join('')}</section></main>`
}

export async function checkGrips(out: string, supplied?: Page) {
  const browser = supplied ? undefined : await chromium.launch()
  try {
    const page = supplied ?? (await browser!.newPage({ offline: true }))
    await page.setViewportSize({ width: 1440, height: 1100 })
    await page.setContent(sheet())
    await page.evaluate(async () =>
      Promise.all(Array.from(document.images).map((im) => im.decode())),
    )
    const comparisons = []
    for (const scale of [4, 6, 8]) {
      const original = hold('original', scale),
        revised = hold('grip', scale)
      for (const actor of cast) {
        const before = await measure(page, original, actor)
        const after = await measure(page, revised, actor)
        const ratio = after / before
        assert(
          before > 0 && Math.abs(ratio - 1) <= areaLimit,
          `${actor} silhouette ratio ${ratio} at ${scale}×`,
        )
        comparisons.push({ actor, scale, before, after, ratio })
      }
    }
    const report = {
      units: 'painted pixels excluding cuff',
      areaLimit,
      comparisons,
    }
    mkdirSync(out, { recursive: true })
    writeFileSync(
      join(out, 'grip-size.json'),
      JSON.stringify(report, null, 2) + '\n',
      { flag: 'wx' },
    )
    await page.locator('main').screenshot({ path: join(out, 'grip-size.png') })
    return report
  } finally {
    await browser?.close()
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  if (!process.argv[2])
    throw Error('Supply an output directory for the grip study')
  console.log(await checkGrips(process.argv[2]))
}
