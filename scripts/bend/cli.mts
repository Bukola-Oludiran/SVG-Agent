import { transfer } from './transfer.mts'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'
import { plan, sweep } from './scene'
import { presses } from './press.mts'
import { prove } from './proof.mts'
import { control, artwork } from '../performance/switch.mts'
const here = (s: string) => fileURLToPath(new URL(s, import.meta.url))
export function editor(p: unknown, plate: Buffer) {
  const script = buildSync({
    entryPoints: [here('view.ts')],
    bundle: true,
    minify: true,
    platform: 'browser',
    write: false,
  }).outputFiles[0]!.text
  return readFileSync(here('index.html'), 'utf8')
    .replace('PLATE_DATA', () => plate.toString('base64'))
    .replace('BOOT_JSON', () =>
      JSON.stringify(plan.parse(p)).replaceAll('<', '\\u003c'),
    )
    .replace('PLAYER_JS', () => script.replace(/<\/script/gi, '<\\/script'))
}
export async function bendCommand(mode: string, args: string[]) {
  const demo = mode === 'bend-demo',
    out = args[demo ? 0 : 1]
  if (!out || args.length !== (demo ? 1 : 2))
    throw Error('Use bend-demo OUT or bend-build PLAN OUT')
  const p = plan.parse(
    JSON.parse(
      readFileSync(
        demo ? here('../../examples/performance/phase-7/bend.json') : args[0]!,
        'utf8',
      ),
    ),
  )
  const { film, rows, rest } = sweep(p)
  const press = presses(p.press.stretch)
  mkdirSync(out)
  const save = (name: string, value: unknown) =>
    writeFileSync(
      join(out, name),
      typeof value === 'string'
        ? value
        : JSON.stringify(value, null, name.includes('.film.') ? 0 : 2),
      { flag: 'wx' },
    )
  save('plan.json', p)
  save('sweep.film.json', film)
  save('sweep.json', rows)
  save('rest.svg', rest)
  save('switch-rest.svg', artwork(control().projects.bridge!))
  for (const key of ['gap', 'wedge', 'bound'] as const)
    save(key + '.film.json', press[key])
  save('transfer.json', transfer(p))
  await prove(out, p.press.stretch)
  save('index.html', editor(p, readFileSync(join(out, 'before-after.png'))))
  console.log(JSON.stringify({ out, frames: rows.length, ok: true }))
}
