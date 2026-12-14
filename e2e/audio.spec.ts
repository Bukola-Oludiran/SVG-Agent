import { test, expect } from '@playwright/test'
import { createHash } from 'node:crypto'

function fixture() {
  const count = 96000,
    b = Buffer.alloc(44 + count * 2)
  b.write('RIFF')
  b.writeUInt32LE(b.length - 8, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(1, 22)
  b.writeUInt32LE(48000, 24)
  b.writeUInt32LE(96000, 28)
  b.writeUInt16LE(2, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(count * 2, 40)
  b.writeInt16LE(12000, 44 + 48000 * 2)
  const hash = createHash('sha256').update(b).digest('hex')
  const text =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><rect width="160" height="90" fill="#123456"/></svg>'
  const project = {
    version: 1,
    source: { kind: 'svg', text },
    asset: { kind: 'svg', source: text },
    motion: { version: 1, tracks: [] },
  }
  return {
    version: 1,
    id: 'score',
    title: 'Bell',
    width: 160,
    height: 90,
    fps: 24,
    background: '#123456',
    projects: { stage: project },
    shots: [
      {
        id: 'a',
        project: 'stage',
        durationFrames: 48,
        camera: [{ frame: 0, x: 80, y: 45, scale: 1 }],
      },
    ],
    audio: {
      version: 1,
      sampleRate: 48000,
      media: [{ hash, wav: b.toString('base64') }],
      sources: [{ id: 'bell', hash, terms: 'test' }],
      cues: [
        { id: 'start', frame: 0 },
        { id: 'strike', shot: 'a', frame: 24 },
      ],
      clips: [{ id: 'chime', source: 'bell', cue: 'start' }],
    },
  }
}

test('Web Audio follows explicit play, seeks, speed, pause and end of film', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = AudioBufferSourceNode.prototype.start
    ;(window as any).starts = []
    AudioBufferSourceNode.prototype.start = function (
      ...args: Parameters<typeof original>
    ) {
      ;(window as any).starts.push({
        offset: args[1],
        speed: this.playbackRate.value,
        sample: this.buffer?.getChannelData(0)[48000],
      })
      original.apply(this, args)
    }
  })
  await page.goto('/film.html')
  await page.waitForFunction(() => !!(window as any).filmCapture)
  await page.evaluate((f) => (window as any).filmCapture.load(f), fixture())
  const starts = () => page.evaluate(() => (window as any).starts)
  const seek = (t: number) =>
    page.evaluate((s) => (window as any).filmCapture.seek(s), t)
  await page.evaluate(() => {
    const p = (window as any).filmCapture.player
    p.play()
    p.pause()
  })
  await page.getByRole('button', { name: /strike/ }).click()
  expect(await starts()).toEqual([])
  await page.locator('#play').click()
  await expect.poll(starts).toHaveLength(1)
  expect((await starts())[0]).toEqual({
    offset: 1,
    speed: 1,
    sample: 12000 / 32768,
  })
  await page.locator('#rate').selectOption('0.5')
  await seek(0.25)
  expect((await starts()).at(-1)).toMatchObject({ offset: 0.25, speed: 0.5 })
  await page.locator('#mute').check()
  const n = (await starts()).length
  await seek(0.9)
  expect(await starts()).toHaveLength(n)
  await page.locator('#mute').uncheck()
  await expect.poll(starts).toHaveLength(n + 1)
  await seek(1.95)
  await expect(page.locator('#play')).toHaveText('Play')
  await expect
    .poll(() => page.evaluate(() => (window as any).filmCapture.player.time))
    .toBe(2)
  const end = (await starts()).length
  await seek(0)
  expect(await starts()).toHaveLength(end)
  await page.locator('#sound summary').click()
  await page.locator('#tracks input[type=checkbox]').check()
  await page.locator('#mix button').click()
  await page.waitForFunction(
    () =>
      (window as any).filmCapture.player &&
      (window as any).filmCapture.project.audio.clips[0].mute,
  )
  await page.locator('#play').click()
  await expect.poll(async () => (await starts()).at(-1).sample).toBe(0)
})
