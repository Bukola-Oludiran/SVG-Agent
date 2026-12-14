import { test, expect } from '@playwright/test'
import recipe from '../examples/particles/passage.json' with { type: 'json' }
import { FilmPreviewSession } from '../src/film/preview'
const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 270"><rect id="sky" width="480" height="270" fill="#14205a"/></svg>'
const shot = {
  project: 'sky',
  durationFrames: 48,
  camera: [{ frame: 0, x: 240, y: 135, scale: 1 }],
}
const film = {
  version: 1,
  id: 'passage',
  title: 'Passage',
  width: 480,
  height: 270,
  fps: 24,
  background: '#132436',
  projects: {
    sky: {
      version: 1,
      source: { kind: 'svg', text: svg },
      asset: { kind: 'svg', source: svg },
      motion: { version: 1, tracks: [] },
    },
  },
  shots: [
    {
      ...shot,
      id: 'one',
      particles: {
        ...recipe,
        emitters: recipe.emitters.map((e) => ({
          ...e,
          origin: [210, 140],
          spread: [480, 260],
        })),
      },
    },
    { ...shot, id: 'two' },
  ],
}

test('keeps the particle clock stable across cuts, quality changes and live reduced motion', async ({
  page,
}) => {
  await page.goto('/film.html')
  await page.waitForFunction(() => !!(window as any).filmCapture)
  await page.evaluate((data) => (window as any).filmCapture.load(data), film)
  const seek = (f: number) =>
    page.evaluate((frame) => (window as any).filmCapture.seek(frame / 24), f)
  const quality = page.locator('#particle-quality')
  const stats = page.locator('#particles')
  const pixels = () =>
    page
      .locator('#stage canvas')
      .evaluate((c: HTMLCanvasElement) => c.toDataURL())
  await seek(23)
  const original = await pixels()
  await expect(stats).toContainText('500/500')
  await quality.selectOption('preview')
  await expect(stats).toContainText('150/500')
  expect(await pixels()).not.toBe(original)
  await quality.selectOption('reduced')
  await expect(stats).toContainText('0/500')
  const blank = await pixels()
  await quality.selectOption('final')
  await expect(stats).toContainText('500/500')
  expect(await pixels()).toEqual(original)
  await seek(48)
  await expect(quality).toBeHidden()
  expect(await pixels()).toBe(blank)
  await seek(23)
  expect(await pixels()).toEqual(original)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(stats).toContainText('reduced motion')
  await expect(quality).toBeDisabled()
  expect(await pixels()).toBe(blank)
  await seek(38)
  expect(await pixels()).toBe(blank)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(quality).toBeEnabled()
  await seek(23)
  expect(await pixels()).toBe(original)
})
test('verifies the reduced preview against a clean preview and isolates final export', async () => {
  const session = await FilmPreviewSession.open(film, 480)
  try {
    const draft = await session.render(12, null, 'verify')
    expect(draft.particles?.limit).toBe(150)
    const full = await session.render(12, null, 'final')
    expect(full.particles?.limit).toBe(500)
    expect(draft.sha256).not.toBe(full.sha256)
    expect((await session.render(12)).sha256).toBe(draft.sha256)
    expect((await session.render(12, null, 'final')).sha256).toBe(full.sha256)
  } finally {
    await session.close()
  }
})
