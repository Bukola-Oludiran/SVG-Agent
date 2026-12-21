import { chromium } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  P,
  G,
  R,
  E,
  L,
  many,
  at,
  fade,
  ink,
  pink,
  mint,
  milk,
  gold,
  grad,
  glow,
  star,
  text,
} from './kit.mts'
import { coin } from './action.mts'
const dir = resolve(process.argv[2]!)
const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 1800 },
  })
  await page.addInitScript('window.__name=f=>f')
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(join(dir, 'offline/film.html')).href)
  await page.waitForFunction('window.filmCapture?.player?.time===0')
  const art = await page.evaluate(async () => {
    const api = (
      window as unknown as { filmCapture: { seek(t: number): Promise<void> } }
    ).filmCapture
    const current = () =>
      [...document.querySelectorAll('#stage svg')].find(
        (svg) => getComputedStyle(svg).visibility === 'visible',
      )!
    await api.seek(325 / 24)
    const s = current()
    const hero = s.querySelector('#hero')!.outerHTML,
      guest = s.querySelector('#visitor')!.outerHTML,
      defs = s.querySelector('defs')!.outerHTML
    await api.seek(799 / 24)
    const v = current()
    return {
      hero,
      guest,
      defs,
      bus: v.querySelector('#arrival')!.outerHTML,
      paint: v.querySelector('defs')!.outerHTML,
    }
  })
  const title = (str: string, x: number, y: number, z: number) =>
    at(
      x,
      y,
      text(str, 1, 12, z, ink, 2.65) +
        text(str, 0, 7, z, pink, 2.28) +
        text(str, 0, 0, z, gold, 2.12) +
        text(str, 0, -3, z, milk, 1.42),
    )
  const design =
    R(0, 0, 640, 900, 'url(#twilight)') +
    E(328, 430, 293, '#fa6044') +
    E(328, 414, 271, '#ff9e3e') +
    many(12, (i) => R(0, 190 + 24 * i, 640, 2 + i * 0.82, '#271533')) +
    P('M0 562L642 493V900H0Z', '#14132c') +
    fade(
      0.48,
      many(140, (i) =>
        L(
          `M${(i * 47) % 681} ${(i * 173) % 917}l-9 21`,
          i % 2 ? mint : milk,
          1,
        ),
      ),
    ) +
    at(-133, 209, art.hero, 1.16) +
    at(-300, 225, art.guest, 1.085) +
    P('M0 626L640 567V900H0Z', '#12132a') +
    L('M0 625L640 566', gold, 6) +
    many(
      13,
      (i) =>
        R(i * 53, 671 - i * 7, 48, 131, '#262443') +
        many(6, (j) =>
          R(
            i * 53 + 6 + (j % 3) * 12,
            678 - i * 7 + Math.floor(j / 3) * 15,
            7,
            8,
            (i + j) % 2 ? pink : mint,
          ),
        ),
    ) +
    R(0, 763, 640, 129, 'url(#night)') +
    many(48, (i) =>
      R(
        (i * 139) % 640,
        797 + ((i * 61) % 96),
        12 + 3 * (i % 12),
        1 + (i % 3),
        i % 3 ? '#403558' : '#b25c56',
      ),
    ) +
    at(7, 521, art.bus, 0.635) +
    glow(320, 546, 151, gold) +
    at(320, 546, coin(0, 0), 2.32, 2.32, -9) +
    star(273, 501, 27, 'white') +
    star(383, 580, 17, mint) +
    G(
      '',
      title('EXACT', 113, 62, 9.08) + title('CHANGE', 71, 178, 9.21),
      'transform="rotate(-5 320 169)"',
    ) +
    R(219, 14, 204, 26, ink, 10) +
    text('A LAGOS SHORT', 242, 20, 1.39, mint, 1.52) +
    star(55, 130, 28, mint) +
    star(583, 226, 23, milk) +
    star(96, 93, 11, milk) +
    star(552, 79, 19, gold) +
    R(164, 839, 317, 38, ink, 12) +
    text('MADE WITH SVG AGENT', 183, 850, 1.64, milk, 1.5) +
    R(8, 8, 624, 884, 'none', 16, gold, 3)
  const source = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 900" width="1280" height="1800" stroke-linecap="round" stroke-linejoin="round"><defs>${grad('twilight', '#171637', '#484281') + grad('night', '#412a57', '#17152a')}</defs>${art.defs + art.paint + design}</svg>`
  const clean = await page.evaluate((source) => {
    const doc = new DOMParser().parseFromString(source, 'image/svg+xml')
    if (doc.querySelector('parsererror')) throw Error('Bad XML')
    for (const el of doc.querySelectorAll('[id]'))
      if (!el.closest('defs') || /^part-/.test(el.id)) el.removeAttribute('id')
    return new XMLSerializer().serializeToString(doc.documentElement)
  }, source)
  writeFileSync(join(dir, 'poster.svg'), clean)
  await page.goto(pathToFileURL(join(dir, 'poster.svg')).href)
  await page.screenshot({ path: join(dir, 'poster.png') })
} finally {
  await browser.close()
}
