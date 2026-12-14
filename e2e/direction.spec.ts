import { test, expect } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { ProjectStore } from '../src/project/store'
import { openRenderer } from '../scripts/direction/renderer.mjs'
import { renderReview } from '../scripts/direction/cli.mjs'
import { passage, profile } from '../scripts/direction/fixture.mjs'

test('compare and approve one exact cut preview, then undo', async ({
  page,
}, info) => {
  const store = new ProjectStore(info.outputPath('film'))
  const { revision } = store.init(JSON.stringify(passage()))
  const renderer = await openRenderer(480)
  try {
    const preview = await store.previewDirection(
      profile,
      {
        revision,
        requestId: 'one',
        instruction:
          'Keep the snow through the last cut. Fade it with the valley. Leave the music and camera alone.',
      },
      renderer.capture,
    )
    if (preview.status !== 'ready') throw Error(preview.status)
    const html = renderReview(preview, store).html!
    const path = info.outputPath('review.html')
    writeFileSync(path, html)
    await page.goto(pathToFileURL(path).href)
    await expect(page.getByRole('button', { name: /Frame / })).toHaveCount(5)
    await page.getByText('Frame 88', { exact: true }).click()
    await expect(page.locator('img').last()).toHaveAttribute(
      'src',
      'data:image/png;base64,' + preview.after[2]!.toString('base64'),
    )
    const pending = page.waitForEvent('download')
    await page.getByText('Approve this preview').click()
    const receipt = JSON.parse(
      readFileSync(await (await pending).path(), 'utf8'),
    )
    expect(store.inspect().revision).toBe(revision)
    expect(store.approveDirection(receipt).current).toBe(preview.preview)
    expect(store.move(preview.preview, 'undo').revision).toBe(revision)
    const altered = info.outputPath('altered.html')
    writeFileSync(
      altered,
      html.replace(
        preview.before[0]!.toString('base64'),
        preview.after[1]!.toString('base64'),
      ),
    )
    await page.goto(pathToFileURL(altered).href)
    await expect(page.locator('#message')).toContainText('Could not verify')
    await expect(page.locator('#accept')).toBeHidden()
  } finally {
    await renderer.close()
  }
})
test('highlight each crane, ask one question and preview the selected sound mix', async ({
  page,
}, info) => {
  const store = new ProjectStore(info.outputPath('film'))
  const { revision } = store.init(JSON.stringify(passage()))
  const renderer = await openRenderer(480)
  try {
    const ask = await store.previewDirection(
      profile,
      {
        revision,
        requestId: 'two',
        instruction: 'Hide the crane in crossing.',
      },
      renderer.capture,
    )
    if (ask.status !== 'clarify') throw Error(ask.status)
    expect(ask.images[0]!.equals(ask.images[1]!)).toBe(false)
    const path = info.outputPath('choices.html')
    writeFileSync(path, renderReview(ask, store).html!)
    await page.goto(pathToFileURL(path).href)
    await expect(page.getByRole('heading')).toHaveText(
      'Which crane do you mean?',
    )
    await expect(page.getByRole('img')).toHaveCount(2)
    await expect(page.locator('#accept')).toBeHidden()
    const audio = await store.previewDirection(
      profile,
      { revision, requestId: 'three', instruction: 'Lower the music by 20%.' },
      renderer.capture,
    )
    const audioPath = info.outputPath('sound.html')
    writeFileSync(audioPath, renderReview(audio, store).html!)
    await page.goto(pathToFileURL(audioPath).href)
    await expect(page.locator('audio')).toHaveCount(2)
    expect(await page.locator('audio').first().getAttribute('src')).not.toBe(
      await page.locator('audio').last().getAttribute('src'),
    )
    expect(store.inspect().revision).toBe(revision)
  } finally {
    await renderer.close()
  }
})
