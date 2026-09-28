import { test, expect } from '@playwright/test'
const source =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200"><circle id="anchor" cx="50" cy="100" r="10" fill="blue"/><g id="arm" transform="translate(50 100)"><rect x="0" y="-4" width="100" height="8" fill="orange"/></g></svg>'
const joint = {
  id: 'shoulder',
  part: 'arm',
  anchor: 'anchor',
  partPoint: [0, 0],
  anchorPoint: [50, 100],
}
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 300, height: 300 })
  await page.goto('/motion-capture.html')
  await page.waitForFunction(() => Boolean((window as any).motionCapture))
})
test('capture reports actual SVG target IDs and deterministic attached landmarks', async ({
  page,
}) => {
  const result = await page.evaluate(
    async ({ source, joint }) => {
      const api = (window as any).motionCapture
      const loaded = await api.load({
        source,
        kind: 'svg',
        joints: [joint],
        motion: {
          version: 1,
          presets: [
            {
              id: 's',
              target: 'arm',
              verb: 'swing',
              amount: 10,
              period: 2,
              pivot: { kind: 'root' },
            },
          ],
        },
      })
      const first = api.seek(0.7)
      api.seek(1.9)
      api.seek(0)
      const repeat = api.seek(0.7)
      return { loaded, first, repeat, diagnostics: api.diagnostics }
    },
    { source, joint },
  )
  expect(result.loaded.targets).toContain('arm')
  expect(result.first).toEqual(result.repeat)
  expect(result.first.joints.shoulder.part).toEqual(
    result.first.joints.shoulder.anchor,
  )
  expect(result.diagnostics).toEqual([])
})
test('bad pivots visibly separate explicit joint landmarks', async ({
  page,
}) => {
  const result = await page.evaluate(
    async ({ source, joint }) => {
      const api = (window as any).motionCapture
      await api.load({
        source,
        kind: 'svg',
        joints: [joint],
        motion: {
          version: 1,
          presets: [
            {
              id: 's',
              target: 'arm',
              verb: 'swing',
              amount: 25,
              period: 2,
              pivot: { kind: 'box', x: 1, y: 0.5 },
            },
          ],
        },
      })
      return api.seek(1).joints.shoulder
    },
    { source, joint },
  )
  expect(
    Math.hypot(
      result.part.x - result.anchor.x,
      result.part.y - result.anchor.y,
    ),
  ).toBeGreaterThan(1)
})
test('rig helper creates serializable weights and connected bone chains', async ({
  page,
}) => {
  const result = await page.evaluate(async (source) => {
    const api = (window as any).motionCapture
    const loaded = await api.load({
      source,
      kind: 'svg',
      rig: {
        selectedParts: ['arm'],
        parts: [
          {
            target: 'arm',
            bones: [
              { id: 'base', pivot: [-0.5, 0], tip: [0, 0] },
              { id: 'tip', parent: 'base', pivot: [0, 0], tip: [0.5, 0] },
            ],
            paints: [
              { bone: 'base', point: [-0.5, 0], radius: 0.2, strength: 0.5 },
            ],
          },
        ],
      },
      motion: {
        version: 1,
        tracks: [
          {
            id: 'a',
            target: 'tip',
            property: 'angle',
            keys: [
              { time: 0, value: 0 },
              { time: 1, value: 20 },
            ],
          },
        ],
      },
    })
    return {
      asset: loaded.project.asset,
      pose: api.seek(1),
      diagnostics: api.diagnostics,
    }
  }, source)
  expect(result.asset.kind).toBe('mesh')
  expect(
    result.asset.parts.find((p: any) => p.id === 'arm').bones,
  ).toHaveLength(2)
  expect(
    Math.hypot(
      result.pose.joints.tip.part.x - result.pose.joints.tip.anchor.x,
      result.pose.joints.tip.part.y - result.pose.joints.tip.anchor.y,
    ),
  ).toBeLessThan(1e-5)
  expect(result.diagnostics).toEqual([])
})
test('unknown animation targets remain runtime errors; malformed rig fields fail', async ({
  page,
}) => {
  const result = await page.evaluate(async (source) => {
    const api = (window as any).motionCapture
    await api.load({
      source,
      kind: 'svg',
      motion: {
        version: 1,
        presets: [
          { id: 'missing', target: 'not-there', verb: 'bob', period: 1 },
        ],
      },
    })
    api.seek(0.5)
    const diagnostics = api.diagnostics
    let rejected = false
    try {
      await api.load({
        source,
        kind: 'svg',
        rig: { selectedParts: ['arm'], madeUpField: true },
      })
    } catch {
      rejected = true
    }
    return { diagnostics, rejected }
  }, source)
  expect(result.diagnostics[0].target).toBe('not-there')
  expect(result.rejected).toBe(true)
})
