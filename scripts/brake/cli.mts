import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'
import { Resvg } from '@resvg/resvg-js'
import { mixSound } from '../../src/film/audio'
import { toWav } from '../film-audio.mts'
import { defaults, soundtrack } from './cab.mts'
import { study, takes, review } from './scene'
import { defs } from './art'
import { inspectSvg } from '../../src/project/artwork'

function plate(rows: string[], cols: number, width: number, height: number) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * width}" height="${Math.ceil(rows.length / cols) * height}" stroke-linejoin="round" stroke-linecap="round">${defs}<rect width="100%" height="100%" fill="#171426"/>${rows.map((r, i) => `<g transform="translate(${(i % cols) * width} ${Math.floor(i / cols) * height})">${r}</g>`).join('')}</svg>`
}
function crop(s: ReturnType<typeof study>, take: string) {
  const asset = s.film.projects.cab!.asset
  if (asset.kind !== 'svg') throw Error('Missing cab drawing')
  const { byId } = inspectSvg(asset.source)
  return (f: number, portrait: boolean) => {
    const row = s.rows[f]!,
      prefix = take + f + '-'
    const art = (portrait ? [row.drawing] : [row.body, row.drawing, row.arm])
      .map((id) =>
        byId.get(id)!.toString().replace('opacity="0"', 'opacity="1"'),
      )
      .join('')
      .replace(/id="([^"]+)"/g, 'id="' + prefix + '$1"')
      .replace(/url\(#(?!brass\))([^)]+)\)/g, 'url(#' + prefix + '$1)')
    const view = portrait
      ? [row.hx - 203, row.hy - 214, 405, 379]
      : [246, 24, 832, 662]
    const w = portrait ? 400 : 660,
      h = portrait ? 370 : 520
    return `<svg x="10" y="10" width="${w}" height="${h}" viewBox="${view.join(' ')}"><rect x="-1000" y="-1000" width="4000" height="4000" fill="#f9b083"/>${art}</svg><text x="16" y="${h + 45}" font-size="23" fill="#fff1d2" font-family="sans-serif">${portrait ? row.view.toUpperCase() : take.toUpperCase()}   /   ${f}   ·   ${portrait ? row.mode : f === 61 ? 'impact' : 'recoil'}</text>`
  }
}
export function brakeCommand(mode: string, args: string[]) {
  const demo = mode === 'brake-demo',
    out = args[demo ? 0 : 1]
  if (!out || args.length !== (demo ? 1 : 2))
    throw Error('Use brake-demo OUT | brake-build PLAN OUT')
  const { plan } = review(
    demo ? defaults() : JSON.parse(readFileSync(args[0]!, 'utf8')),
  )
  const sound = soundtrack()
  mkdirSync(out)
  const save = (name: string, v: unknown) =>
    writeFileSync(
      join(out, name),
      typeof v === 'string' || Buffer.isBuffer(v)
        ? v
        : JSON.stringify(v, null, name.endsWith('.film.json') ? 0 : 2) + '\n',
      { flag: 'wx' },
    )
  save('plan.json', plan)
  const panels: string[] = []
  function proof(name: string, svg: string) {
    save(name + '.svg', svg)
    save(name + '.png', new Resvg(svg).render().asPng())
  }
  for (const take of takes) {
    const r = study(plan, take, sound)
    save(take + '.film.json', r.film)
    save(take + '.sheet.json', {
      revision: r.revision,
      exposures: r.sheet,
      frames: r.rows,
    })
    const draw = crop(r, take)
    panels.push(draw(61, false), draw(66, false))
    if (take === 'intended') {
      const mix = mixSound(r.film, sound.audio)
      if (mix.report.clipped) throw Error('Clipped audio')
      save('mix.wav', toWav(mix))
      proof(
        'turn-sheet',
        plate(
          [0, 29, 33, 34, 35, 36, 37, 39, 61, 64, 66, 94].map((f) =>
            draw(f, true),
          ),
          4,
          420,
          440,
        ),
      )
    }
  }
  proof(
    'contact',
    plate(
      [0, 2, 4, 1, 3, 5].map((i) => panels[i]!),
      3,
      680,
      590,
    ),
  )
  const other = plan.cadence === 1 ? 2 : 1
  save(
    'cadence-' + other + '.film.json',
    study({ ...plan, cadence: other }, 'intended', sound).film,
  )
  const here = (s: string) => fileURLToPath(new URL(s, import.meta.url))
  const script = buildSync({
    entryPoints: [here('view.ts')],
    write: false,
    bundle: true,
    platform: 'browser',
    minify: true,
  }).outputFiles[0]!.text
  save(
    'review.html',
    readFileSync(here('review.html'), 'utf8')
      .replace('BOOT_JSON', () =>
        JSON.stringify({ plan, sound }).replaceAll('<', '\\u003c'),
      )
      .replace('PLAYER_JS', () => script.replace(/<\/script/gi, '<\\/script')),
  )
  console.log(
    JSON.stringify({
      ok: true,
      frames: 120,
      contact: 61,
      cadence: plan.cadence,
      out,
    }),
  )
}
