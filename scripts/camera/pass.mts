import { build } from 'esbuild'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { FilmProject } from '../../src/film/core'
import {
  cameraSchema,
  cameraTargets,
  validateCamera,
  type CameraPlan,
  type SubjectFrame,
} from '../../src/film/camera'
import { directCamera } from '../../src/film/revisions'
import { measure } from '../camera-measure.mts'

export interface Pass {
  name: string
  source: FilmProject
  plan: CameraPlan
  frames: SubjectFrame[]
}

export async function saveDirector(out: string, passes: Pass[]) {
  const js = await build({
    entryPoints: [fileURLToPath(new URL('director.ts', import.meta.url))],
    bundle: true,
    format: 'iife',
    minify: true,
    write: false,
    platform: 'browser',
    target: 'es2022',
  })
  const template = await readFile(
    new URL('director.html', import.meta.url),
    'utf8',
  )
  const html = template.replace(
    '<!--data-->',
    () =>
      '<script type="application/json" id="data">' +
      JSON.stringify(passes).replaceAll('<', '\\u003c') +
      '</script><script>' +
      js.outputFiles[0]!.text.replace(/<\/script/gi, '<\\/script') +
      '</script>',
  )
  await writeFile(join(out, 'director.html'), html, { flag: 'wx' })
}

export async function cameraPass(
  film: FilmProject,
  input: unknown,
  out: string,
) {
  const plan = cameraSchema.parse(input)
  const shot = film.shots.find((s) => s.id === plan.shot)
  if (!shot) throw Error('Unknown shot ' + plan.shot)
  validateCamera(plan, shot)
  const frames = await measure(film, plan.shot, cameraTargets(plan))
  const result = directCamera(film, plan, frames)
  await mkdir(out)
  for (const [name, value] of Object.entries({
    'film.project': result.film,
    camera: plan,
    report: result.report,
  })) {
    await writeFile(join(out, name + '.json'), JSON.stringify(value, null, 2), {
      flag: 'wx',
    })
  }
  await saveDirector(out, [{ name: 'Camera plan', source: film, plan, frames }])
  const { issues, ...report } = result.report
  console.log(
    JSON.stringify({
      out,
      ...report,
      warnings: issues.length,
      first: issues[0],
    }),
  )
}
