import { build } from 'esbuild'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { relightFilm } from '../../src/film/lighting'
import type { FilmProject } from '../../src/film/core'

export async function lightingPass(
  source: FilmProject,
  input: unknown,
  out: string,
) {
  const { film, plan, report } = relightFilm(source, input)
  const js = await build({
    entryPoints: [fileURLToPath(new URL('studio.ts', import.meta.url))],
    platform: 'browser',
    format: 'iife',
    target: 'es2022',
    bundle: true,
    minify: true,
    write: false,
  })
  const html = await readFile(new URL('studio.html', import.meta.url), 'utf8')
  const editor = html.replace(
    '<!--data-->',
    () =>
      '<script type="application/json" id="data">' +
      JSON.stringify({ source, plan }).replaceAll('<', '\\u003c') +
      '</script><script>' +
      js.outputFiles[0]!.text.replace(/<\/script/gi, '<\\/script') +
      '</script>',
  )
  await mkdir(out)
  for (const [name, value] of Object.entries({
    'film.project': film,
    lighting: plan,
    report,
  })) {
    await writeFile(join(out, name + '.json'), JSON.stringify(value, null, 2), {
      flag: 'wx',
    })
  }
  await writeFile(join(out, 'lighting.html'), editor, { flag: 'wx' })
  console.log(
    JSON.stringify({
      out,
      changed: report.changed,
      emissive: report.emissive,
      unsupported: report.unsupported,
    }),
  )
}
