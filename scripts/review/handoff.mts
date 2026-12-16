import { chromium } from '@playwright/test'
import type { FilmProject } from '../../src/film/core'
import type { Inspection } from '../../src/characters/motion-inspection'
import { classify, parseTrace } from '../../src/film/trace'
import { mount, sampleFrame } from './trace-cli.mts'

export async function verifyHandoff(
  film: FilmProject,
  h: NonNullable<Inspection['handoff']>,
) {
  const shot = film.shots.find((s) => s.id === h.shot)!
  const f = {
    ...film,
    shots: [shot],
    projects: { [shot.project]: film.projects[shot.project]! },
    audio: undefined,
  }
  const end = shot.durationFrames
  const plan = parseTrace(
    {
      version: 1,
      start: 0,
      end,
      pairs: [h.sender, h.receiver].map((s, i) => ({
        id: i ? 'receiver' : 'sender',
        subject: { target: h.prop, point: s.onProp },
        support: { target: s.target, point: s.point },
        contacts: i ? [[h.catch, end]] : [[0, h.release]],
        tolerance: h.tolerance,
      })),
    },
    f,
  )
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    await page.route('**/*', (r) => r.abort())
    await mount(page, f, plan)
    async function measure(i: number) {
      const row = await sampleFrame(page, i)
      const grips = row.measurements.map((m, j) => {
        const required = j === 0 ? i < h.release : i >= h.catch
        const state = classify(m, required, h.tolerance)
        return {
          state,
          gap: m.gap,
          point: m.subject.screen,
          grip: m.support.screen,
          prop: m.subject.visibility,
          holder: m.support.visibility,
        }
      })
      // Also reject an apparent transfer with the two sockets stuck together.
      const free = i === 0 ? grips[1] : i === end - 1 ? grips[0] : undefined
      const clear = !free || (free.gap !== undefined && free.gap > h.tolerance)
      return {
        frame: row.projectFrame,
        local: i,
        owner: i < h.catch ? 'Sender' : i < h.release ? 'Both' : 'Receiver',
        grips,
        ok:
          clear &&
          grips.every((g) => g.state === 'contact' || g.state === 'free'),
      }
    }
    const rows = []
    for (let i = 0; i < end; i++) rows.push(await measure(i))
    for (const i of [end - 1, h.release, h.catch, 0]) {
      if (JSON.stringify(await measure(i)) !== JSON.stringify(rows[i]))
        throw Error('Handoff changed on seek at ' + i)
    }
    return rows
  } finally {
    await browser.close()
  }
}
