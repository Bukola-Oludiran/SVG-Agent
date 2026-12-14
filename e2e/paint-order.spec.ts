import { test, expect } from '@playwright/test'
import { build } from 'esbuild'
import { emptyMotion, type PropertyTrack } from '../src/motion/core'

declare global {
  interface Window {
    orderPlayer: typeof import('../src/motion/svg-player')
  }
}

test('depth swaps preserve untouched slots, look identical on reverse seeks and restore original order', async ({
  page,
  context,
}) => {
  await context.setOffline(true)
  const source = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80">
  <defs/><g id="a"><rect width="80" height="80" fill="#f00"/></g>
  <g id="fixed"><g id="nested"/></g>
  <g id="b"><rect width="80" height="80" fill="#0f0"/></g>
  <!-- hold --> <g id="c"><rect width="80" height="80" fill="#00f"/></g></svg>`
  const order = (
    target: string,
    values: number[],
    delay = 0,
  ): PropertyTrack => ({
    id: target,
    target,
    property: 'paintOrder',
    delay,
    keys: values.map((value, time) => ({ time, value })),
  })
  const motion = {
    ...emptyMotion(),
    tracks: [
      order('c', [0, 0, 2]),
      order('a', [0, 3, 3]),
      order('b', [1, 0], 1),
    ],
  }
  await page.setContent(source)
  const js = await build({
    entryPoints: ['src/motion/svg-player.ts'],
    bundle: true,
    platform: 'browser',
    format: 'iife',
    globalName: 'orderPlayer',
    write: false,
  })
  await page.addScriptTag({ content: js.outputFiles[0]!.text })
  const result = await page.evaluate(
    async ({ motion, source }) => {
      const svg = document.querySelector('svg')!
      const asset = { kind: 'svg' as const, source }
      const controller = await window.orderPlayer.createSvgMotion(
        svg,
        asset,
        motion,
        { observeVisibility: false },
      )
      const initial = Array.from(svg.childNodes)
      const stable = () =>
        initial.every(
          (node, i) =>
            ['a', 'b', 'c'].includes((node as Element).id) ||
            node === svg.childNodes[i],
        )
      const read = () => ({
        order: Array.from(svg.children, (e) => e.id)
          .filter(Boolean)
          .join(' '),
        front: document.elementFromPoint(44, 44)?.parentElement?.id,
        stable: stable(),
      })
      const poses = [0, 1, 2, 0, 1].map((t) => {
        controller.seek(t)
        return read()
      })
      const observer = new MutationObserver(() => {})
      observer.observe(svg, { childList: true })
      controller.seek(1.9)
      const mutations = observer.takeRecords().length
      observer.disconnect()
      controller.revert()
      const reverted = read()
      controller.seek(1)
      controller.destroy()
      const restored = read()
      const renderer = window.orderPlayer.svgRenderer(svg, asset)
      const rejected = [
        ['nested', 1],
        ['a', Infinity],
        ['missing', 2],
      ].map(([target, value]) => {
        try {
          renderer.render([
            {
              property: 'paintOrder',
              target: String(target),
              value: Number(value),
            },
          ])
          return false
        } catch {
          return true
        }
      })
      renderer.destroy()
      return { poses, mutations, reverted, restored, rejected }
    },
    { motion, source },
  )
  const original = { order: 'a fixed b c', front: 'c', stable: true }
  const crossing = { order: 'c fixed b a', front: 'a', stable: true }
  const final = { order: 'b fixed c a', front: 'a', stable: true }
  expect(result.poses).toEqual([original, crossing, final, original, crossing])
  expect(result.mutations).toBe(0)
  expect(result.reverted).toEqual(original)
  expect(result.restored).toEqual(original)
  expect(result.rejected).toEqual([true, true, true])
})
