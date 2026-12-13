import { test, expect } from '@playwright/test'
import { spawnSync } from 'node:child_process'
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync,
  cpSync,
  readdirSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { digest } from '../src/project/exchange'

const read = (f: string) => JSON.parse(readFileSync(f, 'utf8'))
let root: string, source: string, out: string
const card = {
  id: 'ada',
  text: 'Tea for Ada',
  palette: 'pine',
  product: 'leaf',
}
function generate(dir: string, items: unknown[]) {
  const input = join(root, 'items.json')
  writeFileSync(input, JSON.stringify({ version: 1, items }))
  return spawnSync(
    process.execPath,
    [
      '--import',
      'tsx',
      'scripts/variants.mts',
      join(source, 'tea.json'),
      input,
      dir,
    ],
    { encoding: 'utf8', timeout: 20000 },
  )
}
test.beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'svg-agent-cards-'))
  source = join(root, 'approved')
  out = join(root, 'cards')
  cpSync('examples/repertoire', source, { recursive: true })
  // Pick an available local family for Linux CI.
  if (process.platform === 'linux') {
    const config = join(source, 'tea.json'),
      template = read(config)
    template.text.font = 'DejaVu Sans'
    writeFileSync(config, JSON.stringify(template))
  }
  const result = generate(out, [
    card,
    { ...card, id: 'wide', text: 'W'.repeat(60) },
    card,
    { ...card, id: '../escape' },
    { ...card, id: 'bea', text: 'Tea for Bea' },
  ])
  expect(result.status, result.stderr).toBe(1)
  expect(read(join(out, 'report.json')).accepted).toBe(2)
})
test.afterAll(() => rmSync(root, { recursive: true, force: true }))

test('a failed row never replaces good outputs or stops subsequent cards', () => {
  const report = read(join(out, 'report.json'))
  expect(report.results.map((r: any) => r.ok)).toEqual([
    true,
    false,
    false,
    false,
    true,
  ])
  expect(report.results[1].error).toContain('Text overflow')
  expect(report.results[2].error).toContain('Duplicate')
  expect(readdirSync(out).sort()).toEqual([
    'ada',
    'bea',
    'index.html',
    'report.json',
  ])
  const first = join(out, 'ada/index.html')
  expect(digest(readFileSync(first))).toBe(report.results[0].htmlSha256)
  expect(generate(out, [card]).status).not.toBe(0)
  expect(digest(readFileSync(first))).toBe(report.results[0].htmlSha256)
  for (const id of ['ada', 'bea']) {
    expect(read(join(out, id, 'wave.project.json')).motion).toEqual(
      read(join(out, 'ada/wave.project.json')).motion,
    )
  }
})
test('standalone cards pause offscreen, cancel and return to idle offline', async ({
  page,
  context,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await context.setOffline(true)
  await page.goto(pathToFileURL(join(out, 'index.html')).href)
  const state = page.locator('#status')
  await expect(state).toHaveText('Idle')
  await page.locator('#wave').click()
  await expect(state).toHaveText('Waving')
  await page.evaluate(() => {
    for (let i = 0; i < 50; i++)
      document.querySelector<HTMLButtonElement>('#wave')!.click()
    document.querySelector('main')!.style.transform = 'translateY(200vh)'
  })
  const arm = page.locator('#forearm')
  await expect(arm).not.toBeInViewport()
  const frames = () =>
    page.evaluate(
      () =>
        new Promise<void>((done) => {
          let n = 0
          const poll = () => (++n > 8 ? done() : requestAnimationFrame(poll))
          requestAnimationFrame(poll)
        }),
    )
  await frames()
  const frozen = await arm.getAttribute('transform')
  await frames()
  expect(await arm.getAttribute('transform')).toBe(frozen)
  await page.evaluate(
    () => (document.querySelector('main')!.style.transform = ''),
  )
  await expect.poll(() => arm.getAttribute('transform')).not.toBe(frozen)
  await page.locator('#cancel').click()
  await expect(state).toHaveText('Returning to idle')
  await expect(state).toHaveText('Idle')
  await page.locator('#wave').click()
  await expect(state).toHaveText('Waving')
  await expect(state).toHaveText('Idle', { timeout: 6000 })
  await page.locator('#cards').selectOption('bea')
  await expect(page.locator('#greeting')).toHaveText('Tea for Bea')
  expect(errors).toEqual([])
})
test('reduced motion keeps the authored idle pose across resize and preference changes', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(pathToFileURL(join(out, 'ada/index.html')).href)
  const state = page.locator('#status'),
    arm = page.locator('#forearm')
  await expect(state).toHaveAttribute('data-state', 'still')
  await expect(page.locator('#wave')).toBeDisabled()
  const rest = await arm.getAttribute('transform')
  expect(rest).toContain('matrix')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(arm).toHaveAttribute('transform', /matrix/)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.locator('#wave').click()
  await expect(state).toHaveText('Waving')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(state).toHaveAttribute('data-state', 'still')
  await expect(page.locator('#cancel')).toBeDisabled()
  await page.setViewportSize({ width: 1280, height: 720 })
  await expect(arm).toHaveAttribute('transform', rest!)
})
test('missing local font rejects the card', () => {
  const file = join(source, 'tea.json'),
    template = read(file)
  const dest = join(root, 'missing')
  try {
    writeFileSync(
      file,
      JSON.stringify({
        ...template,
        text: { ...template.text, font: 'Unavailable Test Family XYZ' },
      }),
    )
    expect(generate(dest, [card]).status).toBe(1)
    expect(read(join(dest, 'report.json')).results[0].error).toContain(
      'Unavailable local font',
    )
    expect(readdirSync(dest)).toEqual(['report.json'])
  } finally {
    writeFileSync(file, JSON.stringify(template))
  }
})
