import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { chromium, type Page } from '@playwright/test'
import { mixSound, pcm16 } from '../../src/film/audio'
import { speakingTurn } from './demo.mts'
import { verify } from '../spatial/verify.mts'
import { editor } from './editor.mts'

function checkDialogue({
  film,
  voices,
  report,
}: ReturnType<typeof speakingTurn>) {
  const audio = film.audio!,
    mix = mixSound(film, audio)
  assert.equal(mix.report.clipped, 0)
  return Object.entries(voices).map(([name, take]) => {
    const clip = mix.report.clips.find((c) => c.id === take.id)!
    const first = clip.start / 2000
    assert.equal(clip.count, take.samples)
    assert.equal(first, name === 'mira' ? 84 : 174)
    const original = pcm16(Buffer.from(take.wav, 'base64'), 48000)
    const track = audio.clips.find((c) => c.id === take.id)!
    const other = mixSound(film, {
      ...audio,
      clips: audio.clips.filter((c) => c.id !== take.id),
    })
    let error = 0
    for (let i = 0; i < clip.count; i++) {
      const j = clip.start + i
      const v = (original.read(i, 0) * track.gain) / 32768
      error = Math.max(
        error,
        Math.abs(
          mix.left[j]! - other.left[j]! - v * Math.min(1, 1 - track.pan),
        ),
        Math.abs(
          mix.right[j]! - other.right[j]! - v * Math.min(1, 1 + track.pan),
        ),
      )
    }
    // The stereo mix and the backing track are independently rounded
    // to PCM16. Their difference can be off by one quantization step.
    assert.ok(error <= 1 / 32768 + 1e-7, 'Unexpected PCM residual ' + error)
    for (const c of take.cues)
      assert.equal(
        report.samples[first + c.frame]!.exposures.find((e) => e.id === name)!
          .value,
        c.shape,
      )
    return {
      name,
      first,
      samples: clip.count,
      maxResidual: error,
      mouthCues: take.cues.length,
    }
  })
}
export async function inspectTurn(page: Page, out: string) {
  const scene = speakingTurn()
  const contacts = await verify(page, out, scene)
  await editor(out, scene)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  await page.setViewportSize({ width: 1400, height: 980 })
  // tsx injects this helper into the function that Playwright serializes.
  await page.addInitScript({ content: 'window.__name = fn => fn;' })
  await page.goto(pathToFileURL(join(out, 'review.html')).href)
  await page.waitForFunction(
    () => document.getElementById('time')?.textContent === 'F 000',
  )
  const rows = await page.evaluate(
    ({ samples, axes, exposures }) => {
      const seek = document.querySelector<HTMLInputElement>('#seek')!
      const get = (id: string) => {
        const e = document.getElementById(id)
        if (!e) throw Error('Missing ' + id)
        return e
      }
      function on(id: string) {
        let e: Element | null = get(id)
        while (e && e.localName !== 'svg') {
          const s = getComputedStyle(e)
          if (
            s.opacity === '0' ||
            s.display === 'none' ||
            s.visibility !== 'visible'
          )
            return false
          e = e.parentElement
        }
        return true
      }
      function read(f: number) {
        seek.value = String(f)
        seek.dispatchEvent(new Event('input'))
        const row = samples[f]!
        const check = (condition: boolean, why: string) => {
          if (!condition) throw Error('Frame ' + f + ' · ' + why)
        }
        for (const [i, a] of axes.entries()) {
          const pose = row.axes[i]!
          for (const v of a.views)
            check(
              on(v.target) === (v.target === pose.target),
              'drawing ' + v.target,
            )
          for (const [j, t] of pose.stack.entries())
            if (j)
              check(
                Boolean(
                  get(pose.stack[j - 1]!).compareDocumentPosition(get(t)) &
                  Node.DOCUMENT_POSITION_FOLLOWING,
                ),
                'sleeve order',
              )
        }
        // Validate the overlap independently of the authored stack. At
        // shallow yaw the old stack buried the jacket under the pelvis.
        const torso = get('mira-torso')
        for (const id of [
          'mira-pelvis',
          'mira-near-thigh',
          'mira-far-thigh',
          'mira-far-arm',
          'mira-far-fore',
          'mira-far-hand',
        ]) {
          check(
            Boolean(
              get(id).compareDocumentPosition(torso) &
              Node.DOCUMENT_POSITION_FOLLOWING,
            ),
            'jacket hidden by ' + id,
          )
        }
        for (const id of ['mira-head', 'mira-near-arm', 'mira-near-fore']) {
          check(
            Boolean(
              torso.compareDocumentPosition(get(id)) &
              Node.DOCUMENT_POSITION_FOLLOWING,
            ),
            'jacket covers ' + id,
          )
        }
        const shoulder = row.axes.find((a) => a.id === 'shoulders')!
        const coats = Array.from(torso.children).filter((c) => on(c.id))
        check(
          coats.length === 1 &&
            Math.abs(Number(coats[0]!.id.slice(5)) - shoulder.angle) <= 1.50001,
          'missing shoulder inbetween',
        )
        const head = row.axes[0]!.target,
          yaw = Number(head.slice(5))
        check(on(head + '-radio') && on(head + '-near'), 'radio or near eye')
        const sideCount = yaw < 68 ? 2 : 1
        const eyes = get(head).querySelectorAll('[id$="-near"],[id$="-far"]')
        check(eyes.length === sideCount, 'eye count')
        for (const eye of eyes) {
          const lids = Array.from(eye.children).filter((e) => e.id && on(e.id))
          check(lids.length === 1, 'eyelid')
          const closed = lids[0]!.id.endsWith('-8')
          const pupil = lids[0]!.querySelector('[id$="-pupil"]')
          check(closed === !pupil, 'pupil')
          if (pupil) {
            check(on(pupil.id), 'pupil visibility')
            const iris = pupil.querySelector('circle')!
            const center = DOMMatrix.fromMatrix(
              iris.getScreenCTM()!,
            ).transformPoint({
              x: iris.cx.baseVal.value,
              y: iris.cy.baseVal.value,
            })
            const local = DOMMatrix.fromMatrix(
              (eye as SVGGraphicsElement).getScreenCTM()!,
            )
              .inverse()
              .transformPoint(center)
            check(
              Math.abs(local.x) < 8 && Math.abs(local.y) < 8,
              'iris outside open eye ' + eye.id,
            )
          }
        }
        // Costume detail stays on Mira's right, even on the far side of profile.
        const radio = get(head + '-radio')
          .firstElementChild as unknown as SVGGraphicsElement
        const eye = get(head + '-near') as unknown as SVGGraphicsElement
        check(radio.getScreenCTM()!.e < eye.getScreenCTM()!.e, 'reversed radio')
        const mouths = exposures.map((e, i) => {
          const selected = e.drawings.flatMap((d) =>
            d.targets.filter(on).map(() => d.value),
          )
          check(
            selected.length === 1 && selected[0] === row.exposures[i]!.value,
            'mouth ' + e.id,
          )
          return selected[0]!
        })
        return { f, head, coat: coats[0]!.id, eyes: eyes.length, mouths }
      }
      const poses = samples.map((s) => read(s.frame))
      for (let f = poses.length - 1; f >= 0; f--)
        if (JSON.stringify(read(f)) !== JSON.stringify(poses[f]))
          throw Error('Reverse exposure mismatch at ' + f)
      return poses
    },
    {
      samples: scene.report.samples,
      axes: scene.turn.axes,
      exposures: scene.turn.exposures,
    },
  )
  assert.deepEqual(errors, [])
  for (const row of scene.report.samples) {
    const { angle, target } = row.axes[0]!
    assert.ok(
      Math.abs(angle - Number(target.slice(5))) <= 1.50001,
      'Sparse head view at ' + row.frame,
    )
  }
  assert.equal(rows[122]!.head, 'look-93')
  assert.ok(scene.report.samples[123]!.axes[0]!.angle > 90)
  assert.equal(scene.report.samples[120]!.axes[0]!.angle < 90, true)
  const summary = {
    revision: scene.report.revision,
    switches: scene.report.switches.length,
    forward: rows.length,
    reverse: rows.length,
    grips: contacts.grips,
    plants: contacts.plants,
    dialogue: checkDialogue(scene),
  }
  writeFileSync(
    join(out, 'turn-check.json'),
    JSON.stringify({ ...summary, rows }, null, 2) + '\n',
    { flag: 'wx' },
  )
  await page.locator('[data-f="122"]').click()
  await page.screenshot({ path: join(out, 'studio.png'), fullPage: true })
  return summary
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const out = process.argv[2]
  if (!out) throw Error('Choose a new proof directory')
  mkdirSync(out)
  const browser = await chromium.launch()
  try {
    console.log(
      await inspectTurn(await browser.newPage({ offline: true }), out),
    )
  } finally {
    await browser.close()
  }
}
