import { test, expect } from '@playwright/test'

test('the projected handoff keeps feet, shadows, cuffs and handle overlap through reverse seeks', async ({
  page,
  context,
}, info) => {
  const { verify } = await import('../scripts/spatial/verify.mts')
  await context.setOffline(true)
  const out = info.outputPath('proof')
  const result = await verify(page, out)
  expect(result.reverseComparisons).toBe(216)
  await info.attach('Inward grips', {
    path: info.outputPath('proof', 'grips.png'),
  })
  await info.attach('Mounted contacts', {
    path: info.outputPath('proof', 'contacts.json'),
  })
})

test('the inward grip retains the original silhouette area at matched sizes', async ({
  page,
  context,
}, info) => {
  const { checkGrips } = await import('../scripts/spatial/grip-check.mts')
  await context.setOffline(true)
  const sizes = await checkGrips(info.outputPath('silhouettes'), page)
  expect(sizes.comparisons).toHaveLength(6)
  await info.attach('Hand drawings', {
    path: info.outputPath('silhouettes', 'grip-size.png'),
  })
})
